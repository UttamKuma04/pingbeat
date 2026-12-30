from django.urls import path
from rest_framework_simplejwt.views import TokenBlacklistView
from . import views

urlpatterns = [
    path('robot-check/', views.robot_check, name='robot_check'),
    path('register/', views.register, name='register'),
    path('confirm-email/', views.confirm_email, name='confirm_email'),
    path('forgot-password/', views.forgot_password, name='forgot_password'),
    path('reset-password/', views.reset_password, name='reset_password'),
    path('login/', views.EmailTokenObtainPairView.as_view(), name='login'),
    path('google-login/', views.google_login, name='google_login'),
    path('google-signup/', views.google_signup, name='google_signup'),
    path('token/refresh/', views.ConfirmedTokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', TokenBlacklistView.as_view(), name='logout'),
    path('me/', views.me, name='me'),
]
