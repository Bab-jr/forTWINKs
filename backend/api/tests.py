from rest_framework import status
from rest_framework.test import APITestCase

from .models import Class, User


class RegistrationAndLoginTests(APITestCase):
    def test_registration_creates_student_and_login_authenticates_from_database(self):
        registration = self.client.post(
            "/api/auth/register/",
            {
                "name": "Test Student",
                "student_number": "123456789",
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

        update = self.client.patch(
            f"/api/auth/users/{self.student.pk}/",
            {
                "name": "Updated Student",
                "student_number": "123456788",
                "email": "updated@example.com",
            },
            format="json",
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.student.refresh_from_db()
        self.assertEqual(self.student.name, "Updated Student")
        self.assertEqual(self.student.student_number, "123456788")
        self.assertEqual(self.student.email, "updated@example.com")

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

        class_instance.attendees.add(self.student)
        class_list = self.client.get("/api/auth/classes/")
        self.assertEqual(class_list.status_code, status.HTTP_200_OK)
        self.assertEqual(class_list.data[0]["attendee_count"], 1)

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
        )
        self.client.force_authenticate(user=self.student)

    def test_student_can_view_and_join_class_only_once(self):
        class_list = self.client.get("/api/auth/student/classes/")
        self.assertEqual(class_list.status_code, status.HTTP_200_OK)
        self.assertFalse(class_list.data[0]["is_attending"])
        self.assertEqual(class_list.data[0]["attendee_count"], 0)

        attend_url = f"/api/auth/student/classes/{self.class_instance.pk}/attend/"
        first_application = self.client.post(attend_url)
        second_application = self.client.post(attend_url)
        self.assertEqual(first_application.status_code, status.HTTP_200_OK)
        self.assertEqual(second_application.status_code, status.HTTP_200_OK)
        self.assertEqual(first_application.data["attendee_count"], 1)
        self.assertEqual(second_application.data["attendee_count"], 1)
        self.assertEqual(self.class_instance.attendees.count(), 1)

        class_list = self.client.get("/api/auth/student/classes/")
        self.assertTrue(class_list.data[0]["is_attending"])
        self.assertEqual(class_list.data[0]["attendee_count"], 1)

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
        self.assertEqual(class_list.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(attend.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.class_instance.attendees.count(), 0)
