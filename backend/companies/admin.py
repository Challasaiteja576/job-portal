from django.contrib import admin
from .models import Company


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ("name", "industry", "location", "approval_status", "is_verified", "created_at")
    list_filter = ("approval_status", "is_verified", "company_size")
    search_fields = ("name", "industry", "location")
