from contextvars import ContextVar


_audit_actor = ContextVar('audit_actor', default=None)


def get_audit_actor():
    return _audit_actor.get()


def set_audit_actor(actor):
    return _audit_actor.set(actor)


def reset_audit_actor(token):
    _audit_actor.reset(token)


class AuditActorMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = set_audit_actor(None)
        try:
            return self.get_response(request)
        finally:
            reset_audit_actor(token)
