from django.conf import settings
from django.db import models

from config.validators import application_resume_upload_path, validate_resume_file
from jobs.models import Job


class JobApplication(models.Model):
    """Tracks a job seeker's application to a specific job vacancy."""

    class Status(models.TextChoices):
        APPLIED = "applied", "Applied"
        UNDER_REVIEW = "under_review", "Under Review"
        SHORTLISTED = "shortlisted", "Shortlisted"
        INTERVIEW_SCHEDULED = "interview_scheduled", "Interview Scheduled"
        OFFERED = "offered", "Offered"
        REJECTED = "rejected", "Rejected"
        WITHDRAWN = "withdrawn", "Withdrawn"

    job = models.ForeignKey(
        Job,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    applicant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    cover_letter = models.TextField(blank=True, default="")
    resume = models.FileField(
        upload_to=application_resume_upload_path,
        validators=[validate_resume_file],
        null=True,
        blank=True,
    )
    resume_original_name = models.CharField(max_length=255, blank=True, default="")
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.APPLIED,
        db_index=True,
    )
    recruiter_notes = models.TextField(blank=True, default="")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["job", "applicant"], name="unique_application_per_job"),
        ]
        indexes = [
            models.Index(fields=["applicant", "status"]),
            models.Index(fields=["job", "status"]),
        ]

    def __str__(self):
        return f"{self.applicant.email} -> {self.job.title} ({self.status})"
