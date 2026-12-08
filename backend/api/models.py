from django.contrib.auth.models import AbstractUser
from django.db import models

# Create your models here.

class User(AbstractUser):
    class Role(models.IntegerChoices):
        ADMIN = 1, 'Admin'
        STUDENT = 2, 'Student'
    # id (automated)
    name = models.CharField(max_length=255)
    student_number = models.IntegerField()
    role = models.IntegerField(choices=Role, default=Role.STUDENT)
    # Use user.enrolled_classes.all() for a student's enrolled classes,
    # and use user.tutored_classes.all() for a student's tutored classes.

class Class(models.Model):
    # id (automated)
    subject = models.CharField(max_length=255)
    time = models.DateTimeField()
    venue = models.CharField(max_length=255)
    attendees = models.ManyToManyField(User, blank=True, related_name='enrolled_classes')
    tutor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tutored_classes')

class Request(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    # sender_number: can be queried from user_id

    @property
    def sender_number(self):
        return self.user.student_number

    @property
    def sender_name(self):
        return self.user.name

    time = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True

class ClassJoinRequest(Request):
    # the class they want to enroll in
    requested_class = models.CharField(max_length=255)

class TutorRequest(Request):
    requested_class = models.ForeignKey(Class)
    # will be filled on the form
    qualifications = models.TextField()