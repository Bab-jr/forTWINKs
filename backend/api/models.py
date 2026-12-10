from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator
from django.db import models


def tutor_qualification_upload_to(_instance, filename):
    return f'tutor_qualifications/{filename}'


# User data
class User(AbstractUser):
    class Role(models.IntegerChoices):
        ADMIN = 1, 'Admin'
        STUDENT = 2, 'Student'
    # id (automated)
    name = models.CharField(max_length=50)
    student_number = models.CharField( max_length=9, unique=True,)
    role = models.IntegerField(choices=Role, default=Role.STUDENT)
    email = models.EmailField(unique=True, max_length=60)
    tutor_qualifications = models.FileField(
        upload_to=tutor_qualification_upload_to,
        blank=True,
    )
    # Use user.enrolled_classes.all() for a student's enrolled classes,
    # and use user.tutored_classes.all() for a student's tutored classes.

    USERNAME_FIELD = "student_number"
    REQUIRED_FIELDS = ["username", "name", "email"]

# Data of classes; links attendees and the tutor of the class
class Class(models.Model):
    class Weekday(models.TextChoices):
        MONDAY = 'Monday', 'Monday'
        TUESDAY = 'Tuesday', 'Tuesday'
        WEDNESDAY = 'Wednesday', 'Wednesday'
        THURSDAY = 'Thursday', 'Thursday'
        FRIDAY = 'Friday', 'Friday'
        SATURDAY = 'Saturday', 'Saturday'
        SUNDAY = 'Sunday', 'Sunday'

    # id (automated)
    subject = models.CharField(max_length=30)
    day = models.JSONField(default=list)
    time = models.TimeField()
    venue = models.CharField(max_length=50)
    max_attendees = models.PositiveIntegerField(default=30, validators=[MinValueValidator(1)])
    attendees = models.ManyToManyField(User, blank=True, related_name='enrolled_classes')
    tutor = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='tutored_classes',
    )


class ClassWaitlistEntry(models.Model):
    class_instance = models.ForeignKey(Class, on_delete=models.CASCADE, related_name='waitlist_entries')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='class_waitlist_entries')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['class_instance', 'user'],
                name='unique_class_waitlist_entry',
            ),
        ]
        ordering = ['created_at', 'pk']


# Base class for a pool of ongoing requests
class Request(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    time = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)

    class Meta:
        abstract = True
    # sender_number: can be queried from user_id

    @property
    def sender_number(self):
        return self.user.student_number

    @property
    def sender_name(self):
        return self.user.name

class ClassJoinRequest(Request):
    # the class they want to enroll in
    requested_class = models.ForeignKey(Class, on_delete=models.CASCADE)

# Requests if the user be that class' tutor
class TutorRequest(Request):
    requested_class = models.ForeignKey(Class, on_delete=models.CASCADE)
    denied_at = models.DateTimeField(null=True, blank=True)
    # will be filled on the form
    qualifications = models.TextField()


class CourseRequest(Request):
    subject = models.CharField(max_length=30)
    reason = models.TextField()


class AuditLog(models.Model):
    class Action(models.TextChoices):
        CREATE = 'create', 'Created'
        UPDATE = 'update', 'Updated'
        DELETE = 'delete', 'Deleted'
        ADD = 'add', 'Added'
        REMOVE = 'remove', 'Removed'

    actor = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='audit_logs',
    )
    actor_name = models.CharField(max_length=50, default='Unauthenticated')
    action = models.CharField(max_length=10, choices=Action.choices)
    model_name = models.CharField(max_length=100)
    object_id = models.CharField(max_length=64)
    object_label = models.CharField(max_length=50, blank=True)
    details = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp', '-pk']
