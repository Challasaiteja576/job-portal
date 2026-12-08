import zipfile
from io import BytesIO
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User


class AuthAndProfileTests(APITestCase):
    def _make_valid_docx(self):
        buf = BytesIO()
        with zipfile.ZipFile(buf, "w") as zf:
            zf.writestr("word/document.xml", "<w:document></w:document>")
        return SimpleUploadedFile(
            "cv.docx",
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )

    def test_job_seeker_registration_login_refresh_and_logout(self):
        register_url = reverse("auth-register")
        resp = self.client.post(
            register_url,
            {
                "email": "alice@example.com",
                "full_name": "Alice Developer",
                "phone": "+15551234567",
                "role": "job_seeker",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)

        # Login
        login_resp = self.client.post(
            reverse("auth-login"),
            {"email": "alice@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        access = login_resp.data["access"]
        refresh = login_resp.data["refresh"]

        # Refresh
        refresh_resp = self.client.post(reverse("auth-refresh"), {"refresh": refresh}, format="json")
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        new_refresh = refresh_resp.data["refresh"]

        # Logout blacklists token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout_resp = self.client.post(reverse("auth-logout"), {"refresh": new_refresh}, format="json")
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Reusing blacklisted refresh token fails
        retry_refresh = self.client.post(reverse("auth-refresh"), {"refresh": new_refresh}, format="json")
        self.assertEqual(retry_refresh.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_recruiter_registration_requires_company_and_starts_pending(self):
        resp = self.client.post(
            reverse("auth-register"),
            {
                "email": "bob@company.com",
                "full_name": "Bob Recruiter",
                "role": "recruiter",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "company_name": "CloudScale Inc",
                "company_industry": "Cloud Computing",
                "company_location": "Austin, TX",
                "designation": "Hiring Manager",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["user"]["recruiter_approval_status"], "pending")

        # Recruiter cannot access job seeker profile endpoint
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        seeker_prof = self.client.get(reverse("jobseeker-profile"))
        self.assertEqual(seeker_prof.status_code, status.HTTP_403_FORBIDDEN)

    def test_job_seeker_profile_and_resume_upload_validation(self):
        user = User.objects.create_user(
            email="seeker2@example.com",
            password="StrongPassword123!",
            full_name="Jane Doe",
            role=User.Role.JOB_SEEKER,
        )
        login_resp = self.client.post(
            reverse("auth-login"),
            {"email": user.email, "password": "StrongPassword123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")

        # Update profile
        upd_resp = self.client.put(
            reverse("jobseeker-profile"),
            {
                "headline": "Backend Engineer",
                "location": "New York, NY",
                "skills": ["Python", "Django", "MySQL"],
                "experience_years": 4,
                "expected_salary": 135000,
            },
            format="json",
        )
        self.assertEqual(upd_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(upd_resp.data["skills"], ["Python", "Django", "MySQL"])

        # Reject invalid resume
        bad_file = SimpleUploadedFile("script.txt", b"hello", content_type="text/plain")
        bad_resp = self.client.post(reverse("jobseeker-resume-upload"), {"resume": bad_file}, format="multipart")
        self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Accept valid DOCX resume
        valid_docx = self._make_valid_docx()
        good_resp = self.client.post(reverse("jobseeker-resume-upload"), {"resume": valid_docx}, format="multipart")
        self.assertEqual(good_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(good_resp.data["resume_original_name"], "cv.docx")

        # Secure download works
        dl_resp = self.client.get(reverse("jobseeker-resume-download"))
        self.assertEqual(dl_resp.status_code, status.HTTP_200_OK)
