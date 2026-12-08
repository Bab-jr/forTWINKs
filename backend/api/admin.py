from django.contrib import admin
from .models import User, Class, ClassJoinRequest, TutorRequest

admin.site.site_header = "forTWINKs Admin"
admin.site.register([ User, Class, ClassJoinRequest, TutorRequest ])

# Register your models here.
