from rest_framework import serializers

from companies.serializers import CompanySerializer
from .models import RecruiterProfile


class RecruiterProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", required=False)
    phone = serializers.CharField(source="user.phone", required=False, allow_blank=True)
    company_detail = CompanySerializer(source="company", read_only=True)

    class Meta:
        model = RecruiterProfile
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "company",
            "company_detail",
            "designation",
            "department",
            "bio",
            "approval_status",
            "rejection_reason",
            "approved_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "approval_status",
            "rejection_reason",
            "approved_at",
            "created_at",
            "updated_at",
        ]

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        if user_data:
            user = instance.user
            if "full_name" in user_data:
                user.full_name = user_data["full_name"]
            if "phone" in user_data:
                user.phone = user_data["phone"]
            user.save(update_fields=["full_name", "phone", "updated_at"])
        return super().update(instance, validated_data)
