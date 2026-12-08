import uuid
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from companies.models import Company
from recruiters.models import RecruiterProfile


class Job(models.Model):
    """Job vacancy posted by an approved recruiter for a company."""

    class EmploymentType(models.TextChoices):
        FULL_TIME = "full_time", "Full-time"
        PART_TIME = "part_time", "Part-time"
        CONTRACT = "contract", "Contract"
        INTERNSHIP = "internship", "Internship"
        REMOTE = "remote", "Remote"

    class ExperienceLevel(models.TextChoices):
        ENTRY = "entry", "Entry Level"
        MID = "mid", "Mid Level"
        SENIOR = "senior", "Senior Level"
        LEAD = "lead", "Lead / Principal"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CLOSED = "closed", "Closed"
        EXPIRED = "expired", "Expired"
        DRAFT = "draft", "Draft"
        REMOVED = "removed", "Removed by Admin"

    recruiter = models.ForeignKey(
        RecruiterProfile,
        on_delete=models.CASCADE,
        related_name="jobs",
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="jobs",
    )
    title = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=230, unique=True, blank=True)
    description = models.TextField()
    requirements = models.TextField(blank=True, default="")
    responsibilities = models.TextField(blank=True, default="")
    skills_required = models.JSONField(default=list, blank=True)
    location = models.CharField(max_length=150, db_index=True)
    is_remote = models.BooleanField(default=False, db_index=True)
    employment_type = models.CharField(
        max_length=20,
        choices=EmploymentType.choices,
        default=EmploymentType.FULL_TIME,
        db_index=True,
    )
    experience_level = models.CharField(
        max_length=20,
        choices=ExperienceLevel.choices,
        default=ExperienceLevel.MID,
        db_index=True,
    )
    salary_min = models.PositiveIntegerField(null=True, blank=True, db_index=True)
    salary_max = models.PositiveIntegerField(null=True, blank=True, db_index=True)
    salary_currency = models.CharField(max_length=10, default="USD")
    vacancies = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    application_deadline = models.DateField(null=True, blank=True, db_index=True)
    views_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["employment_type", "experience_level"]),
        ]

    def clean(self):
        if self.salary_min is not None and self.salary_max is not None:
            if self.salary_min > self.salary_max:
                raise ValidationError("Minimum salary cannot exceed maximum salary.")

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title) or "job"
            self.slug = f"{base}-{uuid.uuid4().hex[:6]}"
        super().save(*args, **kwargs)

    @property
    def is_expired(self):
        if self.status == self.Status.EXPIRED:
            return True
        if self.application_deadline and self.application_deadline < timezone.localdate():
            return True
        return False

    @property
    def is_accepting_applications(self):
        return self.status == self.Status.ACTIVE and not self.is_expired

    def __str__(self):
        return f"{self.title} at {self.company.name}"


class SavedJob(models.Model):
    """Job seeker's saved/wishlisted job entry."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_jobs",
    )
    job = models.ForeignKey(
        Job,
        on_delete=models.CASCADE,
        related_name="saved_by",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "job"], name="unique_saved_job_per_user"),
        ]

    def __str__(self):
        return f"{self.user.email} saved {self.job.title}"


class JobReport(models.Model):
    """User-submitted moderation report for suspicious or inappropriate job postings."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending Review"
        REVIEWED = "reviewed", "Reviewed"
        RESOLVED = "resolved", "Resolved"
        DISMISSED = "dismissed", "Dismissed"

    job = models.ForeignKey(
        Job,
        on_delete=models.CASCADE,
        related_name="reports",
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="job_reports",
    )
    reason = models.CharField(max_length=150)
    details = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    admin_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["job", "reporter"], name="unique_report_per_user_job"),
        ]

    def __str__(self):
        return f"Report on {self.job.title} ({self.status})"
