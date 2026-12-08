from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app notification delivered to users on status and account events."""

    class NotificationType(models.TextChoices):
        APPLICATION_STATUS = "application_status", "Application Status"
        NEW_APPLICATION = "new_application", "New Application"
        ACCOUNT_STATUS = "account_status", "Account Status"
        SYSTEM = "system", "System"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
        default=NotificationType.SYSTEM,
        db_index=True,
    )
    related_object_id = models.PositiveBigIntegerField(null=True, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read"]),
        ]

    def __str__(self):
        return f"Notification<{self.recipient.email}: {self.title}>"
