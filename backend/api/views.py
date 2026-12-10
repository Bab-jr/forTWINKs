from rest_framework import generics, status, views
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.db.models import Count, Exists, OuterRef
from django.shortcuts import get_object_or_404
from .models import Class, User, TutorRequest
from .serializers import (
    ClassManagementSerializer,
    LoginSerializer,
    RegisterSerializer,
    StudentClassSerializer,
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
    queryset = User.objects.order_by('student_number')


class UserManagementDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsSuperuser]
    serializer_class = UserManagementSerializer
    queryset = User.objects.all()
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError('You cannot delete your own admin account.')
        instance.delete()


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
            )
            .order_by('time')
        )


class ClassAttendanceView(views.APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request, pk):
        class_instance = get_object_or_404(Class, pk=pk)
        class_instance.attendees.add(request.user)
        return Response({
            'is_attending': True,
            'attendee_count': class_instance.attendees.count(),
        })

class TutorApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = TutorApplicationSerializer
    permission_classes = [IsAuthenticated, IsStudent]

    def get_queryset(self):
        user = self.request.user

        assert isinstance(user, User)

        if user.role == User.Role.ADMIN:
            return TutorRequest.objects.all()
        return TutorRequest.objects.filter(user=user)

    def perform_create(self, serializer):
        # override user so that its actually the user being requested
        # not a spoofed value
        serializer.save(user=self.request.user)
