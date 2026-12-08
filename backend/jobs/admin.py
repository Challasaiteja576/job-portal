from django.contrib import admin
from .models import Job, JobReport, SavedJob


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("title", "company", "employment_type", "experience_level", "status", "created_at")
    list_filter = ("status", "employment_type", "experience_level", "is_remote")
    search_fields = ("title", "company__name", "location")


@admin.register(SavedJob)
class SavedJobAdmin(admin.ModelAdmin):
    list_display = ("user", "job", "created_at")


@admin.register(JobReport)
class JobReportAdmin(admin.ModelAdmin):
    list_display = ("job", "reporter", "reason", "status", "created_at")
    list_filter = ("status",)
