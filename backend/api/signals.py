from django.db.models.signals import m2m_changed, post_delete, post_save, pre_delete, pre_save
from django.dispatch import receiver

from .audit_context import get_audit_actor
from .models import AuditLog, Class, User


SENSITIVE_FIELDS = {'password', 'tutor_qualifications'}


def _is_audited_model(sender):
    return sender._meta.app_label == 'api' and sender is not AuditLog


def _actor_snapshot():
    actor = get_audit_actor()
    if actor is None or not actor.is_authenticated:
        return None, 'Unauthenticated'
    return actor, f'{actor.name} ({actor.student_number})'


def _object_label(instance):
    name = getattr(instance, 'name', '')
    student_number = getattr(instance, 'student_number', '')
    if name and student_number:
        return f'{name} ({student_number})'
    subject = getattr(instance, 'subject', '')
    if subject:
        return str(subject)
    return f'{instance._meta.verbose_name} #{instance.pk}'


def _write_log(action, model_name, object_id, object_label, details, using):
    actor, actor_name = _actor_snapshot()
    AuditLog.objects.using(using).create(
        actor=actor,
        actor_name=actor_name,
        action=action,
        model_name=model_name,
        object_id=str(object_id),
        object_label=object_label,
        details=details,
    )


@receiver(pre_save)
def remember_previous_values(sender, instance, using, raw=False, **kwargs):
    if not _is_audited_model(sender) or raw or instance.pk is None:
        return
    previous = sender._base_manager.using(using).filter(pk=instance.pk).first()
    instance._audit_previous_values = (
        {
            field.attname: getattr(previous, field.attname)
            for field in sender._meta.concrete_fields
            if field.name not in SENSITIVE_FIELDS and not field.primary_key
        }
        if previous is not None
        else None
    )


@receiver(post_save)
def record_model_save(sender, instance, created, using, raw=False, **kwargs):
    if not _is_audited_model(sender) or raw:
        return
    fields = [
        field
        for field in sender._meta.concrete_fields
        if field.name not in SENSITIVE_FIELDS and not field.primary_key
    ]
    if created:
        action = AuditLog.Action.CREATE
        changed_fields = [field.name for field in fields]
    else:
        previous_values = getattr(instance, '_audit_previous_values', None)
        if previous_values is None:
            return
        changed_fields = [
            field.name
            for field in fields
            if previous_values[field.attname] != getattr(instance, field.attname)
        ]
        if not changed_fields:
            return
        action = AuditLog.Action.UPDATE
    _write_log(
        action,
        sender._meta.label,
        instance.pk,
        _object_label(instance),
        {'changed_fields': changed_fields},
        using,
    )


@receiver(pre_delete)
def record_model_delete(sender, instance, using, **kwargs):
    if not _is_audited_model(sender):
        return
    _write_log(
        AuditLog.Action.DELETE,
        sender._meta.label,
        instance.pk,
        _object_label(instance),
        {},
        using,
    )


@receiver(m2m_changed, sender=Class.attendees.through)
def record_attendee_changes(sender, instance, action, reverse, pk_set, using, **kwargs):
    if action == 'pre_clear':
        if reverse:
            instance._audit_cleared_class_ids = list(
                instance.enrolled_classes.using(using).values_list('pk', flat=True)
            )
        else:
            instance._audit_cleared_user_ids = list(
                instance.attendees.using(using).values_list('pk', flat=True)
            )
        return
    if action not in {'post_add', 'post_remove', 'post_clear'}:
        return

    if reverse:
        user = instance
        class_ids = (
            pk_set
            if pk_set is not None
            else getattr(instance, '_audit_cleared_class_ids', [])
        )
        classes = Class.objects.using(using).filter(pk__in=class_ids)
        for class_instance in classes:
            _write_log(
                AuditLog.Action.ADD if action == 'post_add' else AuditLog.Action.REMOVE,
                'api.Class.attendees',
                class_instance.pk,
                f'{class_instance.subject}: {user.name}',
                {'student_number': user.student_number},
                using,
            )
        if action == 'post_clear':
            instance._audit_cleared_class_ids = []
        return

    class_instance = instance
    user_ids = (
        pk_set
        if pk_set is not None
        else getattr(instance, '_audit_cleared_user_ids', [])
    )
    users = User.objects.using(using).filter(pk__in=user_ids)
    for user in users:
        _write_log(
            AuditLog.Action.ADD if action == 'post_add' else AuditLog.Action.REMOVE,
            'api.Class.attendees',
            class_instance.pk,
            f'{class_instance.subject}: {user.name}',
            {'student_number': user.student_number},
            using,
        )
    if action == 'post_clear':
        instance._audit_cleared_user_ids = []
