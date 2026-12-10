from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CurrentUserView,
    AdminTutorApplicationCredentialView,
    AdminTutorApplicationDecisionView,
    AdminTutorApplicationListView,
    AdminAuditLogListView,
    AdminCourseRequestDecisionView,
    AdminCourseRequestListView,
    ClassManagementDetailView,
    ClassManagementListCreateView,
    ClassAttendanceView,
    ClassWithdrawalView,
    CourseRequestListCreateView,
    LoginView,
    RegisterView,
    StudentClassListView,
    TutorApplicationListCreateView,
    UserManagementDetailView,
    UserManagementListView,
    UserManagementClassStatusView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('me/', CurrentUserView.as_view(), name='current-user'),
    path('tutor-applications/', TutorApplicationListCreateView.as_view(), name='tutor-application-list-create'),
    path('course-requests/', CourseRequestListCreateView.as_view(), name='course-request-list-create'),
    path(
        'admin/course-requests/',
        AdminCourseRequestListView.as_view(),
        name='admin-course-request-list',
    ),
    path(
        'admin/course-requests/<int:pk>/decision/',
        AdminCourseRequestDecisionView.as_view(),
        name='admin-course-request-decision',
    ),
    path(
        'admin/tutor-applications/',
        AdminTutorApplicationListView.as_view(),
        name='admin-tutor-application-list',
    ),
    path(
        'admin/tutor-applications/<int:pk>/decision/',
        AdminTutorApplicationDecisionView.as_view(),
        name='admin-tutor-application-decision',
    ),
    path(
        'admin/tutor-applications/<int:pk>/credential/',
        AdminTutorApplicationCredentialView.as_view(),
        name='admin-tutor-application-credential',
    ),
    path('users/', UserManagementListView.as_view(), name='user-management-list'),
    path(
        'users/<int:pk>/class-status/<int:class_id>/',
        UserManagementClassStatusView.as_view(),
        name='user-management-class-status',
    ),
    path('users/<int:pk>/', UserManagementDetailView.as_view(), name='user-management-detail'),
    path(
        'admin/audit-logs/',
        AdminAuditLogListView.as_view(),
        name='admin-audit-log-list',
    ),
    path('classes/', ClassManagementListCreateView.as_view(), name='class-management-list'),
    path('classes/<int:pk>/', ClassManagementDetailView.as_view(), name='class-management-detail'),
    path('student/classes/', StudentClassListView.as_view(), name='student-class-list'),
    path(
        'student/classes/<int:pk>/attend/',
        ClassAttendanceView.as_view(),
        name='class-attendance',
    ),
    path(
        'student/classes/<int:pk>/withdraw/',
        ClassWithdrawalView.as_view(),
        name='class-withdrawal',
    ),
]