from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from models import User

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'name', 'student_number', 'role']

class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attributes):
        # authenticates user credentials and generates access and refresh tokens
        data = super().validate(attributes)

        # then we put the user data onto the table
        data['user'] = UserSerializer(self.user).data
        return data

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ['name', 'student_number', 'password', 'password_confirm']

    def validate(self, attributes):
        if attributes['password'] != attributes['password_confirm']:
            raise serializers.ValidationError('Passwords do not match.')
        return attributes

    def create_user(self, validated_data):
        del validated_data['password_confirm']
        return User.objects.create_user(
            username=validated_data['username'],
            password=validated_data['password'],
            name=validated_data['name'],
            student_number=validated_data['student_number'],
            role=User.Role.STUDENT
        )