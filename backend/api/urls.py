from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from views import LoginView, RegisterView, CurrentUserView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='Register'),
    path('login/', LoginView.as_view(), name='Login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='Token Refresh'),
    path('me/', CurrentUserView.as_view(), name='Current User')
]