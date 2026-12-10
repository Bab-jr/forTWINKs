from rest_framework import generics, status, views
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.db import transaction
from django.db.models import Count, Exists, OuterRef
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import NotFound
from .models import AuditLog, Class, ClassWaitlistEntry, CourseRequest, User, TutorRequest
from .serializers import (
    AuditLogSerializer,
    AdminCourseRequestSerializer,
    AdminTutorApplicationSerializer,
    ClassManagementSerializer,
    CourseRequestDecisionSerializer,
    CourseRequestSerializer,
    LoginSerializer,
    RegisterSerializer,
    StudentClassSerializer,
    TutorApplicationDecisionSerializer,
    UserManagementSerializer,
    UserSerializer,
    TutorApplicationSerializer
)

# Create your views here.

class IsSuperuser(BasePermission):
    def has_permission(self, request, view):
        assert isinstance(request.user, User)

        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)


class IsStudent(BasePermission):
    def has_permission(self, request, view):
        assert isinstance(request.user, User)

        return bool(
            request.user
            and request.user.is_authenticated
            and not request.user.is_superuser
            and request.user.role == User.Role.STUDENT
        )


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)

        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)
        # immediately log the user in after sign up
        return Response({
            'user': UserSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token)
        },
        status=status.HTTP_201_CREATED
        )

class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

class CurrentUserView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


class UserManagementListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = UserManagementSerializer

    def get_queryset(self):
        return User.objects.prefetch_related(
            'enrolled_classes',
            'class_waitlist_entries__class_instance',
            'tutored_classes',
        ).order_by('student_number')


class UserManagementDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = UserManagementSerializer
    queryset = User.objects.all()
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError('You cannot delete your own admin account.')
        instance.delete()


class UserManagementClassStatusView(views.APIView):
    permission_classes = [IsAuthenticated, IsSuperuser]

    def delete(self, request, pk, class_id):
        user = get_object_or_404(User, pk=pk)
        with transaction.atomic():
            class_instance = get_object_or_404(
                Class.objects.select_for_update(),
                pk=class_id,
            )
            if class_instance.tutor_id == user.pk:
                class_instance.tutor = None
                class_instance.save(update_fields=['tutor'])
            elif class_instance.attendees.filter(pk=user.pk).exists():
                class_instance.attendees.remove(user)
                promote_waitlisted_student(class_instance)
            else:
                raise ValidationError(
                    'This user is not the tutor or an enrolled student in this class.'
                )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminAuditLogListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related('actor').order_by('-timestamp', '-pk')


class ClassManagementListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = ClassManagementSerializer

    def get_queryset(self):
        return (
            Class.objects.select_related('tutor')
            .annotate(attendee_count=Count('attendees'))
            .order_by('time')
        )


class ClassManagementDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = ClassManagementSerializer
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return Class.objects.select_related('tutor').annotate(attendee_count=Count('attendees'))


class StudentClassListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsStudent]
    serializer_class = StudentClassSerializer

    def get_queryset(self):
        through_model = Class.attendees.through
        attendee_relation = through_model.objects.filter(
            class_id=OuterRef('pk'),
            user_id=self.request.user.pk,
        )
        return (
            Class.objects.select_related('tutor')
            .annotate(
                attendee_count=Count('attendees', distinct=True),
                is_attending=Exists(attendee_relation),
                is_waitlisted=Exists(
                    ClassWaitlistEntry.objects.filter(
                        class_instance_id=OuterRef('pk'),
                        user_id=self.request.user.pk,
                    )
                ),
                has_pending_tutor_application=Exists(
                    TutorRequest.objects.filter(
                        requested_class_id=OuterRef('pk'),
                        status=TutorRequest.Status.PENDING,
                    )
                ),
            )
            .order_by('time')
        )


class ClassAttendanceView(views.APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request, pk):
        with transaction.atomic():
            class_instance = get_object_or_404(
                Class.objects.select_for_update(),
                pk=pk,
            )
            if class_instance.attendees.filter(pk=request.user.pk).exists():
                enrollment_status = 'enrolled'
            elif class_instance.waitlist_entries.filter(user=request.user).exists():
                enrollment_status = 'waitlisted'
            elif class_instance.attendees.count() < class_instance.max_attendees:
                class_instance.attendees.add(request.user)
                enrollment_status = 'enrolled'
            else:
                ClassWaitlistEntry.objects.create(
                    class_instance=class_instance,
                    user=request.user,
                )
                enrollment_status = 'waitlisted'

        return Response({
            'is_attending': enrollment_status == 'enrolled',
            'enrollment_status': enrollment_status,
            'attendee_count': class_instance.attendees.count(),
            'max_attendees': class_instance.max_attendees,
        })


class ClassWithdrawalView(views.APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def delete(self, request, pk):
        with transaction.atomic():
            class_instance = get_object_or_404(
                Class.objects.select_for_update(),
                pk=pk,
            )
            is_attending = class_instance.attendees.filter(pk=request.user.pk).exists()
            waitlist_entry = class_instance.waitlist_entries.filter(user=request.user).first()

            if not is_attending and waitlist_entry is None:
                raise ValidationError('You are not enrolled or waitlisted in this class.')

            if is_attending:
                class_instance.attendees.remove(request.user)
                promote_waitlisted_student(class_instance)
            else:
                waitlist_entry.delete()

        return Response({
            'enrollment_status': None,
            'is_attending': False,
            'attendee_count': class_instance.attendees.count(),
            'max_attendees': class_instance.max_attendees,
        })


def promote_waitlisted_student(class_instance):
    next_entry = class_instance.waitlist_entries.select_for_update().first()
    if next_entry and class_instance.attendees.count() < class_instance.max_attendees:
        class_instance.attendees.add(next_entry.user)
        next_entry.delete()


class TutorApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = TutorApplicationSerializer
    permission_classes = [IsAuthenticated, IsStudent]

    def get_queryset(self):
        return TutorRequest.objects.filter(user=self.request.user).select_related(
            'user',
            'requested_class',
        ).order_by('-time', '-pk')

    def perform_create(self, serializer):
        requested_class = serializer.validated_data['requested_class']
        with transaction.atomic():
            locked_class = get_object_or_404(
                Class.objects.select_for_update(),
                pk=requested_class.pk,
            )
            if locked_class.tutor_id:
                raise ValidationError('This class already has a tutor.')
            if locked_class.attendees.filter(pk=self.request.user.pk).exists():
                raise ValidationError('You cannot apply to tutor a class you are enrolled in.')
            if TutorRequest.objects.filter(
                requested_class=locked_class,
                status=TutorRequest.Status.PENDING,
            ).exists():
                raise ValidationError(
                    'Another tutor application for this class is pending admin review.'
                )
            serializer.save(user=self.request.user)


class CourseRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = CourseRequestSerializer
    permission_classes = [IsAuthenticated, IsStudent]

    def get_queryset(self):
        return CourseRequest.objects.filter(user=self.request.user).order_by('-time', '-pk')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class AdminCourseRequestListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = AdminCourseRequestSerializer
    queryset = CourseRequest.objects.select_related('user').order_by('-time', '-pk')


class AdminCourseRequestDecisionView(views.APIView):
    permission_classes = [IsAuthenticated, IsSuperuser]

    def post(self, request, pk):
        decision_serializer = CourseRequestDecisionSerializer(data=request.data)
        decision_serializer.is_valid(raise_exception=True)
        decision = decision_serializer.validated_data['decision']

        with transaction.atomic():
            course_request = get_object_or_404(
                CourseRequest.objects.select_for_update().select_related('user'),
                pk=pk,
            )
            if course_request.status != CourseRequest.Status.PENDING:
                raise ValidationError('This course request has already been reviewed.')

            created_class = None
            if decision == 'accept':
                created_class = Class.objects.create(
                    **decision_serializer.validated_data['class_data']
                )
                course_request.status = CourseRequest.Status.APPROVED
            else:
                course_request.status = CourseRequest.Status.REJECTED

            course_request.save(update_fields=['status'])

        response_data = {
            'course_request': AdminCourseRequestSerializer(course_request).data,
        }
        if created_class:
            response_data['class'] = ClassManagementSerializer(created_class).data
        return Response(response_data)


class AdminTutorApplicationListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = AdminTutorApplicationSerializer
    queryset = TutorRequest.objects.select_related(
        'user',
        'requested_class',
    ).order_by('-time')


class AdminTutorApplicationDecisionView(views.APIView):
    permission_classes = [IsAuthenticated, IsSuperuser]

    def post(self, request, pk):
        decision_serializer = TutorApplicationDecisionSerializer(data=request.data)
        decision_serializer.is_valid(raise_exception=True)
        decision = decision_serializer.validated_data['decision']

        with transaction.atomic():
            tutor_request = get_object_or_404(
                TutorRequest.objects.select_for_update().select_related('user'),
                pk=pk,
            )
            class_instance = get_object_or_404(
                Class.objects.select_for_update(),
                pk=tutor_request.requested_class_id,
            )
            if tutor_request.status != TutorRequest.Status.PENDING:
                raise ValidationError('This application has already been reviewed.')

            if decision == 'accept':
                if not tutor_request.user.tutor_qualifications:
                    raise ValidationError('This applicant has not provided a qualifications PDF.')
                if class_instance.attendees.filter(pk=tutor_request.user_id).exists():
                    raise ValidationError(
                        'This applicant is enrolled in the class and cannot be assigned as its tutor.'
                    )
                if class_instance.tutor_id not in (None, tutor_request.user_id):
                    raise ValidationError('This class already has an assigned tutor.')
                class_instance.tutor = tutor_request.user
                class_instance.save(update_fields=['tutor'])
                tutor_request.status = TutorRequest.Status.APPROVED
                tutor_request.denied_at = None
            else:
                tutor_request.status = TutorRequest.Status.REJECTED
                tutor_request.denied_at = timezone.now()

            tutor_request.save(update_fields=['status', 'denied_at'])

        return Response(
            AdminTutorApplicationSerializer(
                tutor_request,
                context={'request': request},
            ).data
        )


class AdminTutorApplicationCredentialView(views.APIView):
    permission_classes = [IsAuthenticated, IsSuperuser]

    def get(self, request, pk):
        tutor_request = get_object_or_404(
            TutorRequest.objects.select_related('user', 'requested_class'),
            pk=pk,
        )
        qualifications = tutor_request.user.tutor_qualifications
        if not qualifications:
            raise NotFound('No qualifications PDF is available for this application.')

        class_slug = slugify(tutor_request.requested_class.subject) or (
            f'class-{tutor_request.requested_class_id}'
        )
        return FileResponse(
            qualifications.open('rb'),
            as_attachment=True,
            filename=f'{tutor_request.user.student_number}-{class_slug}.pdf',
            content_type='application/pdf',
        )
