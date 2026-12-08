from django.contrib import admin
from .models import RecruiterProfile


@admin.register(RecruiterProfile)
class RecruiterProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "company", "designation", "approval_status", "created_at")
    list_filter = ("approval_status",)
    search_fields = ("user__email", "user__full_name", "company__name")
