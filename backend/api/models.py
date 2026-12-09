from django.contrib.auth.models import AbstractUser
from django.db import models

# User data
class User(AbstractUser):
    class Role(models.IntegerChoices):
        ADMIN = 1, 'Admin'
        STUDENT = 2, 'Student'
    # id (automated)
    name = models.CharField(max_length=255)
    student_number = models.CharField( max_length=9, unique=True,)
    role = models.IntegerField(choices=Role, default=Role.STUDENT)
    email = models.EmailField(unique=True)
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
    subject = models.CharField(max_length=255)
    day = models.JSONField(default=list)
    time = models.TimeField()
    venue = models.CharField(max_length=255)
    attendees = models.ManyToManyField(User, blank=True, related_name='enrolled_classes')
    tutor = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='tutored_classes',
    )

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
    # will be filled on the form
    qualifications = models.TextField()
