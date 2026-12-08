from rest_framework import serializers

from config.validators import validate_resume_file
from .models import JobSeekerProfile


class JobSeekerProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", required=False)
    phone = serializers.CharField(source="user.phone", required=False, allow_blank=True)
    profile_completion = serializers.IntegerField(read_only=True)
    resume_url = serializers.SerializerMethodField()

    class Meta:
        model = JobSeekerProfile
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "headline",
            "bio",
            "location",
            "skills",
            "experience_years",
            "education",
            "portfolio_url",
            "linkedin_url",
            "expected_salary",
            "availability_status",
            "resume",
            "resume_url",
            "resume_original_name",
            "resume_uploaded_at",
            "profile_completion",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "resume",
            "resume_original_name",
            "resume_uploaded_at",
            "created_at",
            "updated_at",
        ]

    def get_resume_url(self, obj):
        if not obj.resume:
            return None
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(obj.resume.url)
        return obj.resume.url

    def validate_skills(self, value):
        if isinstance(value, str):
            return [s.strip() for s in value.split(",") if s.strip()]
        if isinstance(value, list):
            return [str(s).strip() for s in value if str(s).strip()]
        raise serializers.ValidationError("Skills must be a list of strings.")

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


class ResumeUploadSerializer(serializers.Serializer):
    resume = serializers.FileField(validators=[validate_resume_file])
