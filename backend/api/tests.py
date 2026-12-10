from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .audit_context import reset_audit_actor, set_audit_actor
from .models import AuditLog, Class, ClassWaitlistEntry, CourseRequest, TutorRequest, User


class RegistrationAndLoginTests(APITestCase):
    def test_registration_creates_student_and_login_authenticates_from_database(self):
        registration = self.client.post(
            "/api/auth/register/",
            {
                "name": "Test Student",
                "student_number": "123456789",
                "email": "student@up.edu.ph",
                "password": "Test-password-42!",
                "password_confirm": "Test-password-42!",
            },
            format="json",
        )

        self.assertEqual(registration.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(student_number="123456789")
        self.assertEqual(user.name, "Test Student")
        self.assertEqual(user.role, User.Role.STUDENT)
        self.assertTrue(user.check_password("Test-password-42!"))
        self.assertNotEqual(user.password, "Test-password-42!")

        invalid_login = self.client.post(
            "/api/auth/login/",
            {"student_number": "123456789", "password": "wrong-password", "role": "student"},
            format="json",
        )
        self.assertEqual(invalid_login.status_code, status.HTTP_401_UNAUTHORIZED)

        login = self.client.post(
            "/api/auth/login/",
            {"student_number": "123456789", "password": "Test-password-42!", "role": "student"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn("access", login.data)
        self.assertIn("refresh", login.data)
        self.assertEqual(login.data["user"]["student_number"], "123456789")
        self.assertFalse(login.data["user"]["is_superuser"])

        wrong_role_login = self.client.post(
            "/api/auth/login/",
            {"student_number": "123456789", "password": "Test-password-42!", "role": "admin"},
            format="json",
        )
        self.assertEqual(wrong_role_login.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        current_user = self.client.get("/api/auth/me/")
        self.assertEqual(current_user.status_code, status.HTTP_200_OK)
        self.assertEqual(current_user.data["name"], "Test Student")

    def test_registration_rejects_non_up_email(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "name": "Test Student",
                "student_number": "123456789",
                "email": "student@example.com",
                "password": "Test-password-42!",
                "password_confirm": "Test-password-42!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_only_superusers_can_log_in_with_admin_role(self):
        User.objects.create_superuser(
            username="admin123",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )

        admin_login = self.client.post(
            "/api/auth/login/",
            {"student_number": "999999999", "password": "Admin-password-42!", "role": "admin"},
            format="json",
        )
        self.assertEqual(admin_login.status_code, status.HTTP_200_OK)
        self.assertTrue(admin_login.data["user"]["is_superuser"])

        student_role_login = self.client.post(
            "/api/auth/login/",
            {"student_number": "999999999", "password": "Admin-password-42!", "role": "student"},
            format="json",
        )
        self.assertEqual(student_role_login.status_code, status.HTTP_401_UNAUTHORIZED)


class UserManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="admin123",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )
        self.student = User.objects.create_user(
            username="123456789",
            student_number="123456789",
            name="Test Student",
            email="student@example.com",
            password="Student-password-42!",
        )
        self.client.force_authenticate(user=self.admin)

    def test_admin_can_list_edit_and_delete_accounts(self):
        response = self.client.get("/api/auth/users/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        admin_row = next(row for row in response.data if row["is_superuser"])
        student_row = next(row for row in response.data if not row["is_superuser"])
        self.assertTrue(admin_row["is_current_user"])
        self.assertFalse(student_row["is_current_user"])
        self.assertEqual(student_row["class_statuses"], [])

        class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday"],
            time="10:30:00",
            venue="Room 12",
        )
        class_instance.attendees.add(self.student)
        ClassWaitlistEntry.objects.create(class_instance=class_instance, user=self.admin)
        statuses = self.client.get("/api/auth/users/").data
        student_row = next(row for row in statuses if row["id"] == self.student.pk)
        admin_row = next(row for row in statuses if row["id"] == self.admin.pk)
        self.assertEqual(
            student_row["class_statuses"],
            [{"class_id": class_instance.pk, "subject": "Algebra", "status": "enrolled"}],
        )
        self.assertEqual(
            admin_row["class_statuses"],
            [{"class_id": class_instance.pk, "subject": "Algebra", "status": "waitlisted"}],
        )

        update = self.client.patch(
            f"/api/auth/users/{self.student.pk}/",
            {
                "name": "Updated Student",
                "student_number": "123456788",
                "email": "updated@up.edu.ph",
            },
            format="json",
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.student.refresh_from_db()
        self.assertEqual(self.student.name, "Updated Student")
        self.assertEqual(self.student.student_number, "123456788")
        self.assertEqual(self.student.email, "updated@up.edu.ph")

        delete = self.client.delete(f"/api/auth/users/{self.student.pk}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(User.objects.filter(pk=self.student.pk).exists())

    def test_user_management_requires_superuser_and_prevents_self_deletion(self):
        self.client.force_authenticate(user=self.student)
        response = self.client.get("/api/auth/users/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        delete_self = self.client.delete(f"/api/auth/users/{self.admin.pk}/")
        self.assertEqual(delete_self.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())

    def test_existing_non_up_email_can_remain_unchanged(self):
        response = self.client.patch(
            f"/api/auth/users/{self.student.pk}/",
            {"name": "Renamed Student", "email": self.student.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "student@example.com")

    def test_admin_can_remove_enrolled_students_and_tutors_from_class_status(self):
        class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday"],
            time="10:30:00",
            venue="Room 12",
            max_attendees=1,
        )
        class_instance.attendees.add(self.student)
        tutor = User.objects.create_user(
            username="222222222",
            student_number="222222222",
            name="Class Tutor",
            email="tutor@example.com",
            password="Tutor-password-42!",
        )
        class_instance.tutor = tutor
        class_instance.save(update_fields=["tutor"])
        waitlisted_student = User.objects.create_user(
            username="333333333",
            student_number="333333333",
            name="Waitlisted Student",
            email="waitlisted@example.com",
            password="Student-password-42!",
        )
        ClassWaitlistEntry.objects.create(
            class_instance=class_instance,
            user=waitlisted_student,
        )

        statuses = self.client.get("/api/auth/users/").data
        student_row = next(row for row in statuses if row["id"] == self.student.pk)
        tutor_row = next(row for row in statuses if row["id"] == tutor.pk)
        self.assertEqual(student_row["class_statuses"][0]["status"], "enrolled")
        self.assertEqual(tutor_row["class_statuses"][0]["status"], "tutor")

        remove_student = self.client.delete(
            f"/api/auth/users/{self.student.pk}/class-status/{class_instance.pk}/"
        )
        remove_tutor = self.client.delete(
            f"/api/auth/users/{tutor.pk}/class-status/{class_instance.pk}/"
        )

        self.assertEqual(remove_student.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(remove_tutor.status_code, status.HTTP_204_NO_CONTENT)
        self.assertIn(waitlisted_student, class_instance.attendees.all())
        class_instance.refresh_from_db()
        self.assertIsNone(class_instance.tutor_id)

    def test_audit_log_records_actor_and_model_changes(self):
        token = set_audit_actor(self.admin)
        try:
            class_instance = Class.objects.create(
                subject="Audit Test",
                day=["Monday"],
                time="10:30:00",
                venue="Room 12",
            )
        finally:
            reset_audit_actor(token)

        log_entry = AuditLog.objects.get(
            model_name="api.Class",
            object_id=str(class_instance.pk),
            action=AuditLog.Action.CREATE,
        )
        self.assertEqual(log_entry.actor_id, self.admin.pk)
        self.assertEqual(log_entry.actor_name, "Portal Admin (999999999)")
        self.assertIn("subject", log_entry.details["changed_fields"])

        response = self.client.get("/api/auth/admin/audit-logs/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(any(row["id"] == log_entry.pk for row in response.data))

        login = self.client.post(
            "/api/auth/login/",
            {
                "student_number": self.admin.student_number,
                "password": "Admin-password-42!",
                "role": "admin",
            },
            format="json",
        )
        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        created_class = self.client.post(
            "/api/auth/classes/",
            {
                "subject": "JWT Audit Test",
                "day": ["Tuesday"],
                "time": "11:30:00",
                "venue": "Room 13",
            },
            format="json",
        )
        self.assertEqual(created_class.status_code, status.HTTP_201_CREATED)
        authenticated_log = AuditLog.objects.get(
            model_name="api.Class",
            object_id=str(created_class.data["id"]),
            action=AuditLog.Action.CREATE,
        )
        self.assertEqual(authenticated_log.actor_id, self.admin.pk)


class ClassManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="admin123",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )
        self.student = User.objects.create_user(
            username="123456789",
            student_number="123456789",
            name="Test Student",
            email="student@example.com",
            password="Student-password-42!",
        )
        self.client.force_authenticate(user=self.admin)

    def test_admin_can_create_class_without_tutor_and_list_attendee_count(self):
        response = self.client.post(
            "/api/auth/classes/",
            {
                "subject": "Algebra",
                "day": ["Monday", "Wednesday"],
                "time": "10:30:00",
                "venue": "Room 12",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        class_instance = Class.objects.get(subject="Algebra")
        self.assertIsNone(class_instance.tutor)
        self.assertEqual(class_instance.day, ["Monday", "Wednesday"])
        self.assertEqual(str(class_instance.time), "10:30:00")
        self.assertEqual(response.data["tutor_name"], None)
        self.assertEqual(response.data["attendee_count"], 0)
        self.assertEqual(response.data["day"], ["Monday", "Wednesday"])
        self.assertEqual(class_instance.max_attendees, 30)

        class_instance.attendees.add(self.student)
        class_list = self.client.get("/api/auth/classes/")
        self.assertEqual(class_list.status_code, status.HTTP_200_OK)
        self.assertEqual(class_list.data[0]["attendee_count"], 1)
        self.assertEqual(class_list.data[0]["max_attendees"], 30)

    def test_admin_can_set_class_capacity_and_capacity_must_be_positive(self):
        create = self.client.post(
            "/api/auth/classes/",
            {
                "subject": "Chemistry",
                "day": ["Friday"],
                "time": "10:30:00",
                "venue": "Room 8",
                "max_attendees": 12,
            },
            format="json",
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create.data["max_attendees"], 12)

        invalid = self.client.post(
            "/api/auth/classes/",
            {
                "subject": "Physics",
                "day": ["Friday"],
                "time": "11:30:00",
                "venue": "Room 9",
                "max_attendees": 0,
            },
            format="json",
        )
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Class.objects.filter(subject="Physics").exists())

    def test_class_management_requires_superuser(self):
        class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday"],
            time="10:30:00",
            venue="Room 12",
        )
        self.client.force_authenticate(user=self.student)
        list_response = self.client.get("/api/auth/classes/")
        update_response = self.client.patch(
            f"/api/auth/classes/{class_instance.pk}/",
            {"subject": "Unauthorized"},
            format="json",
        )
        delete_response = self.client.delete(f"/api/auth/classes/{class_instance.pk}/")
        self.assertEqual(list_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(update_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(delete_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Class.objects.filter(pk=class_instance.pk).exists())

    def test_class_requires_at_least_one_valid_day(self):
        response = self.client.post(
            "/api/auth/classes/",
            {
                "subject": "Algebra",
                "day": ["Funday"],
                "time": "10:30:00",
                "venue": "Room 12",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Class.objects.filter(subject="Algebra").exists())

    def test_admin_can_edit_and_delete_class(self):
        class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday"],
            time="10:30:00",
            venue="Room 12",
        )

        update = self.client.patch(
            f"/api/auth/classes/{class_instance.pk}/",
            {
                "subject": "Geometry",
                "day": ["Tuesday", "Thursday"],
                "time": "11:45:00",
                "venue": "Room 24",
            },
            format="json",
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        class_instance.refresh_from_db()
        self.assertEqual(class_instance.subject, "Geometry")
        self.assertEqual(class_instance.day, ["Tuesday", "Thursday"])
        self.assertEqual(str(class_instance.time), "11:45:00")
        self.assertEqual(class_instance.venue, "Room 24")

        delete = self.client.delete(f"/api/auth/classes/{class_instance.pk}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Class.objects.filter(pk=class_instance.pk).exists())


class StudentClassAccessTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="123456789",
            student_number="123456789",
            name="Test Student",
            email="student@example.com",
            password="Student-password-42!",
        )
        self.class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday", "Wednesday"],
            time="10:30:00",
            venue="Room 12",
            max_attendees=1,
        )
        self.client.force_authenticate(user=self.student)

    def test_student_can_view_and_join_class_only_once(self):
        class_list = self.client.get("/api/auth/student/classes/")
        self.assertEqual(class_list.status_code, status.HTTP_200_OK)
        self.assertFalse(class_list.data[0]["is_attending"])
        self.assertEqual(class_list.data[0]["attendee_count"], 0)
        self.assertFalse(class_list.data[0]["has_pending_tutor_application"])

        attend_url = f"/api/auth/student/classes/{self.class_instance.pk}/attend/"
        first_application = self.client.post(attend_url)
        second_application = self.client.post(attend_url)
        self.assertEqual(first_application.status_code, status.HTTP_200_OK)
        self.assertEqual(second_application.status_code, status.HTTP_200_OK)
        self.assertEqual(first_application.data["enrollment_status"], "enrolled")
        self.assertEqual(second_application.data["enrollment_status"], "enrolled")
        self.assertEqual(first_application.data["attendee_count"], 1)
        self.assertEqual(second_application.data["attendee_count"], 1)
        self.assertEqual(self.class_instance.attendees.count(), 1)

        class_list = self.client.get("/api/auth/student/classes/")
        self.assertTrue(class_list.data[0]["is_attending"])
        self.assertEqual(class_list.data[0]["enrollment_status"], "enrolled")
        self.assertEqual(class_list.data[0]["attendee_count"], 1)

    def test_student_class_list_shows_pending_tutor_application(self):
        another_student = User.objects.create_user(
            username="222222222",
            student_number="222222222",
            name="Tutor Applicant",
            email="tutor-applicant@example.com",
            password="Student-password-42!",
        )
        TutorRequest.objects.create(
            user=another_student,
            requested_class=self.class_instance,
            qualifications="",
        )

        class_list = self.client.get("/api/auth/student/classes/")

        self.assertEqual(class_list.status_code, status.HTTP_200_OK)
        self.assertTrue(class_list.data[0]["has_pending_tutor_application"])

    def test_full_class_waitlists_students_and_withdrawal_promotes_oldest(self):
        first_waitlisted = User.objects.create_user(
            username="222222222",
            student_number="222222222",
            name="First Waitlisted",
            email="first@example.com",
            password="Student-password-42!",
        )
        second_waitlisted = User.objects.create_user(
            username="333333333",
            student_number="333333333",
            name="Second Waitlisted",
            email="second@example.com",
            password="Student-password-42!",
        )
        attend_url = f"/api/auth/student/classes/{self.class_instance.pk}/attend/"

        self.client.post(attend_url)
        self.client.force_authenticate(user=first_waitlisted)
        first_response = self.client.post(attend_url)
        self.client.force_authenticate(user=second_waitlisted)
        second_response = self.client.post(attend_url)

        self.assertEqual(first_response.data["enrollment_status"], "waitlisted")
        self.assertEqual(second_response.data["enrollment_status"], "waitlisted")
        self.assertEqual(self.class_instance.attendees.count(), 1)
        self.assertEqual(self.class_instance.waitlist_entries.count(), 2)

        self.client.force_authenticate(user=first_waitlisted)
        waitlisted_classes = self.client.get("/api/auth/student/classes/")
        self.assertEqual(waitlisted_classes.data[0]["enrollment_status"], "waitlisted")

        self.client.force_authenticate(user=self.student)
        withdrawal = self.client.delete(
            f"/api/auth/student/classes/{self.class_instance.pk}/withdraw/"
        )
        self.assertEqual(withdrawal.status_code, status.HTTP_200_OK)
        self.assertIn(first_waitlisted, self.class_instance.attendees.all())
        self.assertFalse(
            ClassWaitlistEntry.objects.filter(
                class_instance=self.class_instance,
                user=first_waitlisted,
            ).exists()
        )
        self.assertTrue(
            ClassWaitlistEntry.objects.filter(
                class_instance=self.class_instance,
                user=second_waitlisted,
            ).exists()
        )

        self.client.force_authenticate(user=first_waitlisted)
        promoted_classes = self.client.get("/api/auth/student/classes/")
        self.assertEqual(promoted_classes.data[0]["enrollment_status"], "enrolled")

    def test_waitlisted_student_can_withdraw_without_changing_enrollment(self):
        self.class_instance.attendees.add(self.student)
        waitlisted = User.objects.create_user(
            username="222222222",
            student_number="222222222",
            name="Waitlisted Student",
            email="waitlisted@example.com",
            password="Student-password-42!",
        )
        ClassWaitlistEntry.objects.create(class_instance=self.class_instance, user=waitlisted)
        self.client.force_authenticate(user=waitlisted)

        withdrawal = self.client.delete(
            f"/api/auth/student/classes/{self.class_instance.pk}/withdraw/"
        )
        self.assertEqual(withdrawal.status_code, status.HTTP_200_OK)
        self.assertEqual(self.class_instance.attendees.count(), 1)
        self.assertFalse(
            ClassWaitlistEntry.objects.filter(
                class_instance=self.class_instance,
                user=waitlisted,
            ).exists()
        )

    def test_admin_cannot_use_student_class_endpoints(self):
        admin = User.objects.create_superuser(
            username="admin123",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )
        self.client.force_authenticate(user=admin)

        class_list = self.client.get("/api/auth/student/classes/")
        attend = self.client.post(
            f"/api/auth/student/classes/{self.class_instance.pk}/attend/"
        )
        withdraw = self.client.delete(
            f"/api/auth/student/classes/{self.class_instance.pk}/withdraw/"
        )
        self.assertEqual(class_list.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(attend.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(withdraw.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.class_instance.attendees.count(), 0)


class TutorApplicationFlowTests(APITestCase):
    def setUp(self):
        self.media_directory = TemporaryDirectory()
        self.addCleanup(self.media_directory.cleanup)
        media_override = override_settings(MEDIA_ROOT=self.media_directory.name)
        media_override.enable()
        self.addCleanup(media_override.disable)

        self.student = User.objects.create_user(
            username="202412345",
            student_number="202412345",
            name="Tutor Applicant",
            email="applicant@example.com",
            password="Student-password-42!",
        )
        self.admin = User.objects.create_superuser(
            username="999999999",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )
        self.class_instance = Class.objects.create(
            subject="Algebra",
            day=["Monday"],
            time="10:30:00",
            venue="Room 12",
        )
        self.client.force_authenticate(user=self.student)

    def qualification_pdf(self):
        return SimpleUploadedFile(
            "qualifications.pdf",
            b"%PDF-1.4\nApplicant qualifications\n",
            content_type="application/pdf",
        )

    def submit_application(self, class_instance=None, include_file=True):
        payload = {
            "requested_class": str((class_instance or self.class_instance).pk),
        }
        if include_file:
            payload["qualification_file"] = self.qualification_pdf()
        return self.client.post(
            "/api/auth/tutor-applications/",
            payload,
            format="multipart",
        )

    def test_first_year_rule_blocks_current_and_next_cohorts_before_august(self):
        self.student.student_number = "202612345"
        self.student.save(update_fields=["student_number"])
        with patch("api.serializers.timezone.localdate", return_value=date(2026, 12, 10)):
            current_year = self.submit_application()
        self.assertEqual(current_year.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            current_year.data["non_field_errors"][0],
            "First years cannot apply to be a tutor",
        )

        self.student.student_number = "202712345"
        self.student.save(update_fields=["student_number"])
        with patch("api.serializers.timezone.localdate", return_value=date(2026, 7, 31)):
            next_year_before_august = self.submit_application()
        self.assertEqual(next_year_before_august.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            next_year_before_august.data["non_field_errors"][0],
            "First years cannot apply to be a tutor",
        )

        with patch("api.serializers.timezone.localdate", return_value=date(2026, 8, 1)):
            next_year_from_august = self.submit_application()
        self.assertEqual(next_year_from_august.status_code, status.HTTP_201_CREATED)

    def test_qualifications_are_saved_once_and_reused_for_other_classes(self):
        first_application = self.submit_application()
        self.assertEqual(first_application.status_code, status.HTTP_201_CREATED)
        self.student.refresh_from_db()
        saved_path = self.student.tutor_qualifications.name
        self.assertEqual(Path(saved_path).name, "202412345-algebra.pdf")
        self.assertTrue(Path(self.student.tutor_qualifications.path).is_file())
        self.assertTrue(first_application.data["has_qualifications"])

        second_class = Class.objects.create(
            subject="Chemistry",
            day=["Tuesday"],
            time="11:30:00",
            venue="Room 14",
        )
        second_application = self.submit_application(second_class, include_file=False)
        self.assertEqual(second_application.status_code, status.HTTP_201_CREATED)
        self.student.refresh_from_db()
        self.assertEqual(self.student.tutor_qualifications.name, saved_path)
        self.assertEqual(TutorRequest.objects.count(), 2)

    def test_missing_or_invalid_pdf_is_rejected(self):
        missing_file = self.submit_application(include_file=False)
        self.assertEqual(missing_file.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("qualification_file", missing_file.data)

        invalid_file = SimpleUploadedFile(
            "qualifications.pdf",
            b"not a PDF",
            content_type="application/pdf",
        )
        invalid_response = self.client.post(
            "/api/auth/tutor-applications/",
            {
                "requested_class": str(self.class_instance.pk),
                "qualification_file": invalid_file,
            },
            format="multipart",
        )
        self.assertEqual(invalid_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("qualification_file", invalid_response.data)
        self.assertFalse(self.student.tutor_qualifications)

    def test_admin_can_view_credentials_and_accept_application(self):
        application = self.submit_application()
        self.assertEqual(application.status_code, status.HTTP_201_CREATED)
        application_id = application.data["id"]

        self.assertEqual(
            self.client.get("/api/auth/admin/tutor-applications/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                f"/api/auth/admin/tutor-applications/{application_id}/credential/"
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.admin)
        listing = self.client.get("/api/auth/admin/tutor-applications/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        self.assertEqual(listing.data[0]["student_number"], self.student.student_number)
        self.assertEqual(listing.data[0]["applicant_name"], self.student.name)
        self.assertEqual(listing.data[0]["class_subject"], self.class_instance.subject)
        self.assertEqual(listing.data[0]["status"], TutorRequest.Status.PENDING)

        credential = self.client.get(
            f"/api/auth/admin/tutor-applications/{application_id}/credential/"
        )
        self.assertEqual(credential.status_code, status.HTTP_200_OK)
        self.assertEqual(credential["Content-Type"], "application/pdf")
        self.assertIn("202412345-algebra.pdf", credential["Content-Disposition"])
        self.assertIn(b"%PDF-1.4", b"".join(credential.streaming_content))

        decision = self.client.post(
            f"/api/auth/admin/tutor-applications/{application_id}/decision/",
            {"decision": "accept"},
            format="json",
        )
        self.assertEqual(decision.status_code, status.HTTP_200_OK)
        self.assertEqual(decision.data["status"], TutorRequest.Status.APPROVED)
        self.class_instance.refresh_from_db()
        self.assertEqual(self.class_instance.tutor_id, self.student.pk)

    def test_denial_blocks_same_class_until_august_first_of_following_year(self):
        application = self.submit_application()
        self.client.force_authenticate(user=self.admin)
        denied = self.client.post(
            f"/api/auth/admin/tutor-applications/{application.data['id']}/decision/",
            {"decision": "deny"},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_200_OK)
        self.assertEqual(denied.data["status"], TutorRequest.Status.REJECTED)

        tutor_request = TutorRequest.objects.get(pk=application.data["id"])
        retry_year = tutor_request.denied_at.year + 1
        self.client.force_authenticate(user=self.student)
        with patch(
            "api.serializers.timezone.localdate",
            return_value=date(retry_year, 7, 31),
        ):
            too_early = self.submit_application(include_file=False)
        self.assertEqual(too_early.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("August 1", too_early.data["non_field_errors"][0])

        with patch(
            "api.serializers.timezone.localdate",
            return_value=date(retry_year, 8, 1),
        ):
            eligible = self.submit_application(include_file=False)
        self.assertEqual(eligible.status_code, status.HTTP_201_CREATED)

    def test_only_one_tutor_application_can_be_pending_for_a_class(self):
        first_application = self.submit_application()
        self.assertEqual(first_application.status_code, status.HTTP_201_CREATED)

        other_student = User.objects.create_user(
            username="202312346",
            student_number="202312346",
            name="Second Applicant",
            email="second-applicant@example.com",
            password="Student-password-42!",
        )
        self.client.force_authenticate(user=other_student)
        second_application = self.submit_application()
        self.assertEqual(second_application.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(
            "Another tutor application",
            second_application.data["non_field_errors"][0],
        )
        self.assertEqual(TutorRequest.objects.filter(
            requested_class=self.class_instance,
            status=TutorRequest.Status.PENDING,
        ).count(), 1)


class CourseRequestFlowTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="202412345",
            student_number="202412345",
            name="Course Requester",
            email="requester@example.com",
            password="Student-password-42!",
        )
        self.admin = User.objects.create_superuser(
            username="999999999",
            student_number="999999999",
            name="Portal Admin",
            email="admin@example.com",
            password="Admin-password-42!",
        )
        self.client.force_authenticate(user=self.student)

    def create_course_request(self, subject="Biology"):
        return self.client.post(
            "/api/auth/course-requests/",
            {"subject": subject, "reason": "Students need help with this subject."},
            format="json",
        )

    def test_admin_acceptance_creates_prefilled_class_and_approves_request(self):
        request = self.create_course_request()
        self.assertEqual(request.status_code, status.HTTP_201_CREATED)
        request_id = request.data["id"]

        self.assertEqual(
            self.client.get("/api/auth/admin/course-requests/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(user=self.admin)
        listing = self.client.get("/api/auth/admin/course-requests/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        self.assertEqual(listing.data[0]["student_number"], self.student.student_number)
        self.assertEqual(listing.data[0]["applicant_name"], self.student.name)
        self.assertEqual(listing.data[0]["reason"], "Students need help with this subject.")

        accepted = self.client.post(
            f"/api/auth/admin/course-requests/{request_id}/decision/",
            {
                "decision": "accept",
                "class_data": {
                    "subject": "Biology",
                    "day": ["Monday", "Wednesday"],
                    "time": "10:30:00",
                    "venue": "Room 12",
                    "max_attendees": 18,
                },
            },
            format="json",
        )
        self.assertEqual(accepted.status_code, status.HTTP_200_OK)
        self.assertEqual(accepted.data["course_request"]["status"], CourseRequest.Status.APPROVED)
        self.assertEqual(accepted.data["class"]["subject"], "Biology")
        self.assertEqual(accepted.data["class"]["max_attendees"], 18)
        self.assertTrue(Class.objects.filter(subject="Biology").exists())

    def test_admin_can_deny_request_and_accept_requires_class_details(self):
        request = self.create_course_request("Chemistry")
        self.assertEqual(request.status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(user=self.admin)

        missing_class = self.client.post(
            f"/api/auth/admin/course-requests/{request.data['id']}/decision/",
            {"decision": "accept"},
            format="json",
        )
        self.assertEqual(missing_class.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            CourseRequest.objects.get(pk=request.data["id"]).status,
            CourseRequest.Status.PENDING,
        )

        denied = self.client.post(
            f"/api/auth/admin/course-requests/{request.data['id']}/decision/",
            {"decision": "deny"},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_200_OK)
        self.assertEqual(denied.data["course_request"]["status"], CourseRequest.Status.REJECTED)
        self.assertFalse(Class.objects.filter(subject="Chemistry").exists())
