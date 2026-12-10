from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Class, User, TutorRequest
from typing import Any

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'name', 'student_number', 'email', 'role', 'is_superuser']

class UserManagementSerializer(serializers.ModelSerializer):
    is_current_user = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'name', 'student_number', 'email', 'is_superuser', 'is_current_user']
        read_only_fields = ['id', 'is_superuser', 'is_current_user']

    def get_is_current_user(self, user):
        request = self.context.get('request')
        return request is not None and user.pk == request.user.pk

class ClassManagementSerializer(serializers.ModelSerializer):
    day = serializers.ListField(
        child=serializers.ChoiceField(choices=Class.Weekday.choices),
        allow_empty=False,
    )
    tutor_name = serializers.SerializerMethodField()
    attendee_count = serializers.SerializerMethodField()

    class Meta:
        model = Class
        fields = ['id', 'subject', 'day', 'time', 'venue', 'tutor_name', 'attendee_count']
        read_only_fields = ['id', 'tutor_name', 'attendee_count']

    def get_tutor_name(self, class_instance):
        return class_instance.tutor.name if class_instance.tutor_id else None

    def get_attendee_count(self, class_instance):
        attendee_count = getattr(class_instance, 'attendee_count', None)
        if attendee_count is None:
            return class_instance.attendees.count()
        return attendee_count

class StudentClassSerializer(ClassManagementSerializer):
    is_attending = serializers.BooleanField(read_only=True)

    class Meta(ClassManagementSerializer.Meta):
        fields = ClassManagementSerializer.Meta.fields + ['is_attending']

class LoginSerializer(TokenObtainPairSerializer):
    role = serializers.ChoiceField(choices=[('student', 'Student'), ('admin', 'Admin')])

    def validate(self, attrs):
        data: dict[str, Any] = super().validate(attrs)
        requested_admin = attrs['role'] == 'admin'

        assert isinstance(self.user, User)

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

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError('Passwords do not match.')
        return attrs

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


# fields: user_id, class_id, qualifications, time sent (automatic), status (automatic) 
class TutorApplicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = TutorRequest
        fields = ['id', 'user', 'time', 'status', 'requested_class', 'qualifications']
        read_only_fields = ["user", "time", "status"]

    def validate(self, attrs):
        # automatically reject if:
        # 1.) there is already a tutor in the class
        # 2.) the user is an attendee in that class
        # 3.) the user already requested as tutor in that class

        requested_class = attrs['class']

        if requested_class.attendees.filter(id=attrs['user'].id).exists():
            raise serializers.ValidationError('Attempt to apply as tutor as an attendee!')
        elif requested_class.tutor is not None:
            raise serializers.ValidationError('Attempt to apply as a tutor in a class with one!')
        elif TutorRequest.objects.filter(user=attrs['user']).exists():
            raise serializers.ValidationError('Attempt to apply as a tutor more than once!')

        return attrs
