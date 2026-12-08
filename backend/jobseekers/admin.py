from django.contrib import admin
from .models import JobSeekerProfile


@admin.register(JobSeekerProfile)
class JobSeekerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "headline", "location", "experience_years", "availability_status")
    search_fields = ("user__email", "user__full_name", "headline", "location")
