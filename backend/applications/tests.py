from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from applications.models import JobApplication
from companies.models import Company
from jobs.models import Job
from jobseekers.models import JobSeekerProfile
from notifications.models import Notification
from recruiters.models import RecruiterProfile


class RecruitmentWorkflowAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email="admin@portal.test",
            password="AdminPassword123!",
            full_name="Portal Admin",
        )
        self.recruiter_user = User.objects.create_user(
            email="recruiter@techcorp.test",
            password="RecruiterPassword123!",
            full_name="Rachel Recruiter",
            role=User.Role.RECRUITER,
        )
        self.company = Company.objects.create(
            owner=self.recruiter_user,
            name="TechCorp",
            industry="Software",
            location="Seattle, WA",
            approval_status=Company.ApprovalStatus.PENDING,
        )
        self.recruiter_profile = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company=self.company,
            designation="Lead Recruiter",
            approval_status=RecruiterProfile.ApprovalStatus.PENDING,
        )
        self.seeker_user = User.objects.create_user(
            email="seeker@dev.test",
            password="SeekerPassword123!",
            full_name="Sam Seeker",
            role=User.Role.JOB_SEEKER,
        )
        self.seeker_profile = JobSeekerProfile.objects.create(
            user=self.seeker_user,
            headline="Python Engineer",
            skills=["Python", "Django", "React"],
            location="Seattle, WA",
            resume=SimpleUploadedFile("sam_resume.pdf", b"%PDF-1.4\n%%EOF", content_type="application/pdf"),
            resume_original_name="sam_resume.pdf",
        )

    def _auth_as(self, user, password):
        resp = self.client.post(
            reverse("auth-login"),
            {"email": user.email, "password": password},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")

    def test_unapproved_recruiter_cannot_post_job_until_admin_approves(self):
        self._auth_as(self.recruiter_user, "RecruiterPassword123!")
        job_payload = {
            "title": "Backend Engineer",
            "description": "Build Django APIs.",
            "location": "Seattle, WA",
            "employment_type": "full_time",
            "experience_level": "mid",
            "skills_required": ["Python", "Django"],
            "salary_min": 100000,
            "salary_max": 130000,
        }
        blocked_resp = self.client.post(reverse("job-list-create"), job_payload, format="json")
        self.assertEqual(blocked_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Admin approves recruiter
        self._auth_as(self.admin, "AdminPassword123!")
        approve_resp = self.client.patch(
            reverse("admin-recruiter-decision", kwargs={"pk": self.recruiter_profile.id}),
            {"decision": "approved"},
            format="json",
        )
        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_resp.data["approval_status"], "approved")

        # Now recruiter can post job
        self._auth_as(self.recruiter_user, "RecruiterPassword123!")
        ok_resp = self.client.post(reverse("job-list-create"), job_payload, format="json")
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ok_resp.data["title"], "Backend Engineer")

    def test_full_application_status_notification_and_business_rules(self):
        # Approve recruiter & create active + expired job
        self.recruiter_profile.approval_status = RecruiterProfile.ApprovalStatus.APPROVED
        self.recruiter_profile.save()
        active_job = Job.objects.create(
            recruiter=self.recruiter_profile,
            company=self.company,
            title="Full Stack Developer",
            description="React + Django role",
            location="Remote",
            is_remote=True,
            skills_required=["React", "Django"],
            salary_min=110000,
            salary_max=140000,
            application_deadline=timezone.localdate() + timedelta(days=10),
        )
        expired_job = Job.objects.create(
            recruiter=self.recruiter_profile,
            company=self.company,
            title="Expired Role",
            description="Old role",
            location="Remote",
            status=Job.Status.EXPIRED,
        )

        # Seeker cannot post jobs
        self._auth_as(self.seeker_user, "SeekerPassword123!")
        seeker_post = self.client.post(
            reverse("job-list-create"),
            {"title": "Fake", "description": "x", "location": "Remote"},
            format="json",
        )
        self.assertEqual(seeker_post.status_code, status.HTTP_403_FORBIDDEN)

        # Seeker cannot apply to expired job
        expired_apply = self.client.post(
            reverse("application-list-create"),
            {"job": expired_job.id, "cover_letter": "Please"},
            format="json",
        )
        self.assertEqual(expired_apply.status_code, status.HTTP_400_BAD_REQUEST)

        # Seeker applies to active job
        apply_resp = self.client.post(
            reverse("application-list-create"),
            {"job": active_job.id, "cover_letter": "Strong fit!"},
            format="json",
        )
        self.assertEqual(apply_resp.status_code, status.HTTP_201_CREATED)
        app_id = apply_resp.data["id"]

        # Duplicate application rejected
        dup_resp = self.client.post(
            reverse("application-list-create"),
            {"job": active_job.id, "cover_letter": "Again"},
            format="json",
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Recruiter cannot apply to jobs
        self._auth_as(self.recruiter_user, "RecruiterPassword123!")
        rec_apply = self.client.post(
            reverse("application-list-create"),
            {"job": active_job.id},
            format="json",
        )
        self.assertEqual(rec_apply.status_code, status.HTTP_403_FORBIDDEN)

        # Recruiter shortlists applicant -> creates notification for seeker
        status_resp = self.client.patch(
            reverse("application-status-update", kwargs={"pk": app_id}),
            {"status": "shortlisted", "recruiter_notes": "Great portfolio"},
            format="json",
        )
        self.assertEqual(status_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(status_resp.data["status"], "shortlisted")

        # Recruiter analytics reflects application
        analytics_resp = self.client.get(reverse("recruiter-analytics"))
        self.assertEqual(analytics_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(analytics_resp.data["shortlisted_count"], 1)

        # Seeker checks notifications and marks as read
        self._auth_as(self.seeker_user, "SeekerPassword123!")
        notif_list = self.client.get(reverse("notification-list"))
        self.assertEqual(notif_list.status_code, status.HTTP_200_OK)
        self.assertEqual(notif_list.data["unread_count"], 1)
        notif_id = notif_list.data["results"][0]["id"]
        mark_resp = self.client.patch(reverse("notification-mark-read", kwargs={"pk": notif_id}))
        self.assertEqual(mark_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(mark_resp.data["is_read"])

        # Seeker saves & deletes saved job
        save_resp = self.client.post(reverse("saved-job-list-create"), {"job": active_job.id}, format="json")
        self.assertEqual(save_resp.status_code, status.HTTP_201_CREATED)
        del_resp = self.client.delete(reverse("saved-job-delete", kwargs={"pk": save_resp.data["id"]}))
        self.assertEqual(del_resp.status_code, status.HTTP_204_NO_CONTENT)

        # Seeker withdraws application
        withdraw_resp = self.client.patch(reverse("application-withdraw", kwargs={"pk": app_id}))
        self.assertEqual(withdraw_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(withdraw_resp.data["status"], JobApplication.Status.WITHDRAWN)

    def test_admin_stats_moderation_and_openapi_schema(self):
        self.recruiter_profile.approval_status = RecruiterProfile.ApprovalStatus.APPROVED
        self.recruiter_profile.save()
        job = Job.objects.create(
            recruiter=self.recruiter_profile,
            company=self.company,
            title="Suspicious Job",
            description="Test moderation",
            location="Remote",
        )

        # Seeker reports job
        self._auth_as(self.seeker_user, "SeekerPassword123!")
        rep_resp = self.client.post(
            reverse("job-report-create"),
            {"job": job.id, "reason": "Spam", "details": "Looks fake"},
            format="json",
        )
        self.assertEqual(rep_resp.status_code, status.HTTP_201_CREATED)

        # Non-admin blocked from admin stats
        forbidden_stats = self.client.get(reverse("admin-stats"))
        self.assertEqual(forbidden_stats.status_code, status.HTTP_403_FORBIDDEN)

        # Admin views stats & removes reported job
        self._auth_as(self.admin, "AdminPassword123!")
        stats_resp = self.client.get(reverse("admin-stats"))
        self.assertEqual(stats_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(stats_resp.data["pending_reports"], 1)

        mod_resp = self.client.patch(
            reverse("admin-job-moderate", kwargs={"pk": job.id}),
            {"action": "remove"},
            format="json",
        )
        self.assertEqual(mod_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(mod_resp.data["status"], Job.Status.REMOVED)

        # OpenAPI schema endpoint works
        schema_resp = self.client.get(reverse("schema"))
        self.assertEqual(schema_resp.status_code, status.HTTP_200_OK)
