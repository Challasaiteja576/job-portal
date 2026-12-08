from django.conf import settings
from django.db import models

from config.validators import resume_upload_path, validate_resume_file


class JobSeekerProfile(models.Model):
    """Extended profile and resume metadata for job seekers (1:1 with User)."""

    class Availability(models.TextChoices):
        IMMEDIATE = "immediate", "Immediate"
        TWO_WEEKS = "two_weeks", "2 Weeks Notice"
        ONE_MONTH = "one_month", "1 Month Notice"
        NOT_LOOKING = "not_looking", "Not Actively Looking"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="job_seeker_profile",
    )
    headline = models.CharField(max_length=200, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    location = models.CharField(max_length=150, blank=True, default="", db_index=True)
    skills = models.JSONField(default=list, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    education = models.CharField(max_length=255, blank=True, default="")
    portfolio_url = models.URLField(max_length=300, blank=True, default="")
    linkedin_url = models.URLField(max_length=300, blank=True, default="")
    expected_salary = models.PositiveIntegerField(null=True, blank=True)
    availability_status = models.CharField(
        max_length=20,
        choices=Availability.choices,
        default=Availability.IMMEDIATE,
    )
    resume = models.FileField(
        upload_to=resume_upload_path,
        validators=[validate_resume_file],
        null=True,
        blank=True,
    )
    resume_original_name = models.CharField(max_length=255, blank=True, default="")
    resume_uploaded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    @property
    def profile_completion(self):
        """Calculate completion percentage across key profile fields."""
        checks = [
            bool(self.user.full_name),
            bool(self.user.phone),
            bool(self.headline),
            bool(self.bio),
            bool(self.location),
            bool(self.skills),
            bool(self.education),
            bool(self.resume),
            bool(self.portfolio_url or self.linkedin_url),
            self.expected_salary is not None,
        ]
        completed = sum(1 for item in checks if item)
        return int((completed / len(checks)) * 100)

    def __str__(self):
        return f"JobSeekerProfile<{self.user.email}>"
