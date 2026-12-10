from datetime import date
from pathlib import Path

from django.contrib.auth.password_validation import validate_password
from django.urls import reverse
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import AuditLog, Class, CourseRequest, User, TutorRequest


def validate_up_email(value):
    if not value.casefold().endswith('@up.edu.ph'):
        raise serializers.ValidationError('Email address must end in @up.edu.ph.')
    return value

class UserSerializer(serializers.ModelSerializer):
    has_tutor_qualifications = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'name',
            'student_number',
            'email',
            'role',
            'is_superuser',
            'has_tutor_qualifications',
        ]

    def get_has_tutor_qualifications(self, user):
        return bool(user.tutor_qualifications)

class UserManagementSerializer(serializers.ModelSerializer):
    is_current_user = serializers.SerializerMethodField()
    class_statuses = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'name',
            'student_number',
            'email',
            'is_superuser',
            'is_current_user',
            'class_statuses',
        ]
        read_only_fields = ['id', 'is_superuser', 'is_current_user', 'class_statuses']

    def get_is_current_user(self, user):
        request = self.context.get('request')
        return request is not None and user.pk == request.user.pk

    def get_class_statuses(self, user):
        statuses = [
            {'class_id': class_instance.pk, 'subject': class_instance.subject, 'status': 'enrolled'}
            for class_instance in user.enrolled_classes.all()
        ]
        statuses.extend(
            {
                'class_id': entry.class_instance_id,
                'subject': entry.class_instance.subject,
                'status': 'waitlisted',
            }
            for entry in user.class_waitlist_entries.all()
        )
        statuses.extend(
            {'class_id': class_instance.pk, 'subject': class_instance.subject, 'status': 'tutor'}
            for class_instance in user.tutored_classes.all()
        )
        return sorted(statuses, key=lambda item: (item['subject'].casefold(), item['class_id']))

    def validate_email(self, value):
        if self.instance and value.casefold() == self.instance.email.casefold():
            return value
        return validate_up_email(value)

class ClassManagementSerializer(serializers.ModelSerializer):
    day = serializers.ListField(
        child=serializers.ChoiceField(choices=Class.Weekday.choices),
        allow_empty=False,
    )
    max_attendees = serializers.IntegerField(min_value=1, default=30)
    tutor_name = serializers.SerializerMethodField()
    attendee_count = serializers.SerializerMethodField()

    class Meta:
        model = Class
        fields = [
            'id',
            'subject',
            'day',
            'time',
            'venue',
            'max_attendees',
            'tutor_name',
            'attendee_count',
        ]
        read_only_fields = ['id', 'tutor_name', 'attendee_count']

    def validate_max_attendees(self, value):
        if self.instance and value < self.instance.attendees.count():
            raise serializers.ValidationError(
                'Maximum attendees cannot be lower than the current enrollment.'
            )
        return value

    def get_tutor_name(self, class_instance):
        return class_instance.tutor.name if class_instance.tutor_id else None

    def get_attendee_count(self, class_instance):
        attendee_count = getattr(class_instance, 'attendee_count', None)
        if attendee_count is None:
            return class_instance.attendees.count()
        return attendee_count

class StudentClassSerializer(ClassManagementSerializer):
    is_attending = serializers.BooleanField(read_only=True)
    enrollment_status = serializers.SerializerMethodField()
    has_pending_tutor_application = serializers.BooleanField(read_only=True)

    class Meta(ClassManagementSerializer.Meta):
        fields = ClassManagementSerializer.Meta.fields + [
            'is_attending',
            'enrollment_status',
            'has_pending_tutor_application',
        ]

    def get_enrollment_status(self, class_instance):
        if class_instance.is_attending:
            return 'enrolled'
        if class_instance.is_waitlisted:
            return 'waitlisted'
        return None

class LoginSerializer(TokenObtainPairSerializer):
    role = serializers.ChoiceField(choices=[('student', 'Student'), ('admin', 'Admin')])

    def validate(self, attributes):
        data = super().validate(attributes)
        requested_admin = attributes['role'] == 'admin'
        if requested_admin != self.user.is_superuser:
            raise AuthenticationFailed('Invalid credentials or selected role.')

        data['user'] = UserSerializer(self.user).data
        return data

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ['name', 'student_number', 'email', 'password', 'password_confirm']

    def validate_email(self, value):
        return validate_up_email(value)

    def validate(self, attributes):
        if attributes['password'] != attributes['password_confirm']:
            raise serializers.ValidationError('Passwords do not match.')
        return attributes

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        return User.objects.create_user(
            username=validated_data['student_number'],
            email=validated_data['email'],
            password=validated_data['password'],
            name=validated_data['name'],
            student_number=validated_data['student_number'],
            role=User.Role.STUDENT
        )


class TutorApplicationSerializer(serializers.ModelSerializer):
    qualification_file = serializers.FileField(write_only=True, required=False)
    has_qualifications = serializers.SerializerMethodField()
    reapply_on = serializers.SerializerMethodField()
    can_reapply = serializers.SerializerMethodField()

    class Meta:
        model = TutorRequest
        fields = [
            'id',
            'user',
            'time',
            'status',
            'requested_class',
            'qualification_file',
            'has_qualifications',
            'reapply_on',
            'can_reapply',
        ]
        read_only_fields = [
            'user',
            'time',
            'status',
            'has_qualifications',
            'reapply_on',
            'can_reapply',
        ]

    def get_has_qualifications(self, tutor_request):
        return bool(tutor_request.user.tutor_qualifications)

    def get_reapply_date(self, tutor_request):
        if tutor_request.status != TutorRequest.Status.REJECTED:
            return None
        denied_at = tutor_request.denied_at or tutor_request.time
        return date(denied_at.year + 1, 8, 1)

    def get_reapply_on(self, tutor_request):
        reapply_date = self.get_reapply_date(tutor_request)
        return reapply_date.isoformat() if reapply_date else None

    def get_can_reapply(self, tutor_request):
        reapply_date = self.get_reapply_date(tutor_request)
        return reapply_date is not None and timezone.localdate() >= reapply_date

    def validate_qualification_file(self, upload):
        if Path(upload.name).suffix.lower() != '.pdf':
            raise serializers.ValidationError('Upload a PDF file.')
        if upload.read(5) != b'%PDF-':
            raise serializers.ValidationError('The uploaded file is not a valid PDF.')
        upload.seek(0)
        return upload

    def validate(self, attributes):
        user = self.context['request'].user
        student_year = user.student_number[:4]
        if len(student_year) != 4 or not student_year.isdecimal():
            raise serializers.ValidationError(
                {'student_number': 'Your student number must begin with a four-digit enrollment year.'}
            )

        today = timezone.localdate()
        cohort_year = int(student_year)
        before_august_first = (today.month, today.day) < (8, 1)
        if cohort_year == today.year or (
            cohort_year == today.year + 1 and before_august_first
        ):
            raise serializers.ValidationError(
                'First years cannot apply to be a tutor'
            )

        if not user.tutor_qualifications and not attributes.get('qualification_file'):
            raise serializers.ValidationError(
                {'qualification_file': 'Upload your qualifications PDF to apply.'}
            )
        if user.tutor_qualifications and attributes.get('qualification_file'):
            raise serializers.ValidationError(
                {'qualification_file': 'Your saved qualifications will be reused.'}
            )

        requested_class = attributes['requested_class']
        if requested_class.tutor_id:
            raise serializers.ValidationError('This class already has a tutor.')
        if requested_class.attendees.filter(pk=user.pk).exists():
            raise serializers.ValidationError(
                'You cannot apply to tutor a class you are enrolled in.'
            )

        previous_request = TutorRequest.objects.filter(
            user=user,
            requested_class=requested_class,
        ).order_by('-time', '-pk').first()
        if previous_request:
            if previous_request.status == TutorRequest.Status.PENDING:
                raise serializers.ValidationError(
                    'You already have a pending application for this class.'
                )
            if previous_request.status == TutorRequest.Status.APPROVED:
                raise serializers.ValidationError(
                    'Your application for this class has already been approved.'
                )
            denied_at = previous_request.denied_at or previous_request.time
            retry_date = date(denied_at.year + 1, 8, 1)
            if today < retry_date:
                raise serializers.ValidationError(
                    f'You may reapply for this class on or after August 1, {retry_date.year}.'
                )

        if TutorRequest.objects.filter(
            requested_class=requested_class,
            status=TutorRequest.Status.PENDING,
        ).exclude(user=user).exists():
            raise serializers.ValidationError(
                'Another tutor application for this class is pending admin review.'
            )

        return attributes

    def create(self, validated_data):
        user = validated_data.pop('user')
        qualification_file = validated_data.pop('qualification_file', None)
        if qualification_file:
            requested_class = validated_data['requested_class']
            class_slug = slugify(requested_class.subject) or f'class-{requested_class.pk}'
            filename = f'{user.student_number}-{class_slug}.pdf'
            user.tutor_qualifications.save(filename, qualification_file, save=False)
            user.save(update_fields=['tutor_qualifications'])

        return TutorRequest.objects.create(
            user=user,
            qualifications='',
            **validated_data,
        )


class CourseRequestSerializer(serializers.ModelSerializer):
    subject = serializers.CharField(max_length=255, trim_whitespace=True)
    reason = serializers.CharField(trim_whitespace=True)

    class Meta:
        model = CourseRequest
        fields = ['id', 'subject', 'reason', 'time', 'status']
        read_only_fields = ['id', 'time', 'status']


class AdminTutorApplicationSerializer(serializers.ModelSerializer):
    applicant_name = serializers.CharField(source='user.name', read_only=True)
    student_number = serializers.CharField(source='user.student_number', read_only=True)
    class_subject = serializers.CharField(source='requested_class.subject', read_only=True)
    credential_url = serializers.SerializerMethodField()

    class Meta:
        model = TutorRequest
        fields = [
            'id',
            'applicant_name',
            'student_number',
            'class_subject',
            'time',
            'status',
            'credential_url',
        ]
        read_only_fields = fields

    def get_credential_url(self, tutor_request):
        if not tutor_request.user.tutor_qualifications:
            return None
        return reverse(
            'admin-tutor-application-credential',
            kwargs={'pk': tutor_request.pk},
        )


class TutorApplicationDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=['accept', 'deny'])


class AdminCourseRequestSerializer(serializers.ModelSerializer):
    applicant_name = serializers.CharField(source='user.name', read_only=True)
    student_number = serializers.CharField(source='user.student_number', read_only=True)

    class Meta:
        model = CourseRequest
        fields = [
            'id',
            'applicant_name',
            'student_number',
            'subject',
            'reason',
            'time',
            'status',
        ]
        read_only_fields = fields


class CourseRequestDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=['accept', 'deny'])
    class_data = ClassManagementSerializer(required=False, write_only=True)

    def validate(self, attributes):
        if attributes['decision'] == 'accept' and 'class_data' not in attributes:
            raise serializers.ValidationError(
                {'class_data': 'Provide the details for the requested class.'}
            )
        return attributes


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = [
            'id',
            'timestamp',
            'actor_name',
            'action',
            'model_name',
            'object_id',
            'object_label',
            'details',
        ]
        read_only_fields = fields
