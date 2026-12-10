from rest_framework_simplejwt.authentication import JWTAuthentication

from .audit_context import set_audit_actor


class AuditJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        authentication = super().authenticate(request)
        if authentication:
            set_audit_actor(authentication[0])
        return authentication
