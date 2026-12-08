from datetime import timedelta
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from django.test import TestCase
from django.utils import timezone

from accounts.models import User
from applications.models import JobApplication
from companies.models import Company
from config.validators import validate_resume_file
from jobs.models import Job, SavedJob
from jobseekers.models import JobSeekerProfile
from notifications.models import Notification
from recruiters.models import RecruiterProfile


class CoreModelsTestCase(TestCase):
    def setUp(self):
        self.seeker_user = User.objects.create_user(
            email="seeker@example.com",
            password="StrongPassword123!",
            full_name="Alice Seeker",
            role=User.Role.JOB_SEEKER,
        )
        self.recruiter_user = User.objects.create_user(
            email="recruiter@example.com",
            password="StrongPassword123!",
            full_name="Bob Recruiter",
            role=User.Role.RECRUITER,
        )
        self.company = Company.objects.create(
            owner=self.recruiter_user,
            name="Acme Tech",
            industry="Software",
            location="San Francisco, CA",
            approval_status=Company.ApprovalStatus.APPROVED,
            is_verified=True,
        )
        self.recruiter_profile = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company=self.company,
            designation="Talent Lead",
            approval_status=RecruiterProfile.ApprovalStatus.APPROVED,
        )
        self.seeker_profile = JobSeekerProfile.objects.create(
            user=self.seeker_user,
            headline="Full-Stack Python Developer",
            skills=["Python", "Django", "React"],
            location="Remote",
        )
        self.job = Job.objects.create(
            recruiter=self.recruiter_profile,
            company=self.company,
            title="Senior Django Developer",
            description="Build scalable REST APIs.",
            location="Remote",
            is_remote=True,
            employment_type=Job.EmploymentType.FULL_TIME,
            experience_level=Job.ExperienceLevel.SENIOR,
            salary_min=120000,
            salary_max=150000,
            application_deadline=timezone.localdate() + timedelta(days=14),
        )

    def test_profile_completion_calculation(self):
        self.assertGreater(self.seeker_profile.profile_completion, 0)
        self.assertLessEqual(self.seeker_profile.profile_completion, 100)

    def test_job_accepting_applications_active_vs_expired(self):
        self.assertTrue(self.job.is_accepting_applications)
        self.job.application_deadline = timezone.localdate() - timedelta(days=1)
        self.assertFalse(self.job.is_accepting_applications)

    def test_unique_job_application_constraint(self):
        JobApplication.objects.create(job=self.job, applicant=self.seeker_user)
        with self.assertRaises(IntegrityError):
            JobApplication.objects.create(job=self.job, applicant=self.seeker_user)

    def test_unique_saved_job_constraint(self):
        SavedJob.objects.create(user=self.seeker_user, job=self.job)
        with self.assertRaises(IntegrityError):
            SavedJob.objects.create(user=self.seeker_user, job=self.job)

    def test_notification_creation(self):
        notif = Notification.objects.create(
            recipient=self.seeker_user,
            title="Application Received",
            message="Your application was submitted.",
            notification_type=Notification.NotificationType.APPLICATION_STATUS,
        )
        self.assertFalse(notif.is_read)

    def test_resume_validator_rejects_invalid_extension_and_signature(self):
        bad_ext = SimpleUploadedFile("malware.exe", b"MZ...", content_type="application/octet-stream")
        with self.assertRaises(ValidationError):
            validate_resume_file(bad_ext)

        fake_pdf = SimpleUploadedFile("fake.pdf", b"not-a-pdf", content_type="application/pdf")
        with self.assertRaises(ValidationError):
            validate_resume_file(fake_pdf)

        valid_pdf = SimpleUploadedFile("resume.pdf", b"%PDF-1.4\n1 0 obj\n", content_type="application/pdf")
        validate_resume_file(valid_pdf)
