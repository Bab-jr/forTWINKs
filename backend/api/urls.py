from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CurrentUserView,
    ClassManagementDetailView,
    ClassManagementListCreateView,
    ClassAttendanceView,
    LoginView,
    RegisterView,
    StudentClassListView,
    UserManagementDetailView,
    UserManagementListView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('me/', CurrentUserView.as_view(), name='current-user'),
    path('users/', UserManagementListView.as_view(), name='user-management-list'),
    path('users/<int:pk>/', UserManagementDetailView.as_view(), name='user-management-detail'),
    path('classes/', ClassManagementListCreateView.as_view(), name='class-management-list'),
    path('classes/<int:pk>/', ClassManagementDetailView.as_view(), name='class-management-detail'),
    path('student/classes/', StudentClassListView.as_view(), name='student-class-list'),
    path(
        'student/classes/<int:pk>/attend/',
        ClassAttendanceView.as_view(),
        name='class-attendance',
    ),
]
