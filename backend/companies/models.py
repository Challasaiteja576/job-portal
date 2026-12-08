import uuid
from django.conf import settings
from django.db import models
from django.utils.text import slugify

from config.validators import company_logo_upload_path, validate_image_file


class Company(models.Model):
    """Organization profile managed by recruiters and verified by administrators."""

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "Pending Approval"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    class CompanySize(models.TextChoices):
        STARTUP = "1-10", "1-10 employees"
        SMALL = "11-50", "11-50 employees"
        MEDIUM = "51-200", "51-200 employees"
        LARGE = "201-1000", "201-1000 employees"
        ENTERPRISE = "1000+", "1000+ employees"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="owned_companies",
    )
    name = models.CharField(max_length=200, db_index=True)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    industry = models.CharField(max_length=120, db_index=True)
    website = models.URLField(max_length=300, blank=True, default="")
    location = models.CharField(max_length=150, db_index=True)
    company_size = models.CharField(
        max_length=20,
        choices=CompanySize.choices,
        default=CompanySize.SMALL,
    )
    founded_year = models.PositiveIntegerField(null=True, blank=True)
    description = models.TextField(blank=True, default="")
    logo = models.ImageField(
        upload_to=company_logo_upload_path,
        validators=[validate_image_file],
        null=True,
        blank=True,
    )
    approval_status = models.CharField(
        max_length=20,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_index=True,
    )
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Companies"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["approval_status", "is_verified"]),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name) or "company"
            self.slug = f"{base}-{uuid.uuid4().hex[:6]}"
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name
