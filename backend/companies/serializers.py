from rest_framework import serializers
from .models import Company


class CompanySerializer(serializers.ModelSerializer):
    owner_email = serializers.EmailField(source="owner.email", read_only=True)
    active_jobs_count = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = [
            "id",
            "owner",
            "owner_email",
            "name",
            "slug",
            "industry",
            "website",
            "location",
            "company_size",
            "founded_year",
            "description",
            "logo",
            "approval_status",
            "is_verified",
            "active_jobs_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "owner",
            "slug",
            "approval_status",
            "is_verified",
            "created_at",
            "updated_at",
        ]

    def get_active_jobs_count(self, obj):
        return obj.jobs.filter(status="active").count()
