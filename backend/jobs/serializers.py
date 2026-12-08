from rest_framework import serializers

from companies.serializers import CompanySerializer
from .models import Job, JobReport, SavedJob


class JobSerializer(serializers.ModelSerializer):
    """Full job representation including company details and user-specific flags."""

    company_detail = CompanySerializer(source="company", read_only=True)
    recruiter_name = serializers.CharField(source="recruiter.user.full_name", read_only=True)
    applications_count = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    is_accepting_applications = serializers.BooleanField(read_only=True)

    class Meta:
        model = Job
        fields = [
            "id",
            "recruiter",
            "recruiter_name",
            "company",
            "company_detail",
            "title",
            "slug",
            "description",
            "requirements",
            "responsibilities",
            "skills_required",
            "location",
            "is_remote",
            "employment_type",
            "experience_level",
            "salary_min",
            "salary_max",
            "salary_currency",
            "vacancies",
            "status",
            "application_deadline",
            "views_count",
            "applications_count",
            "is_saved",
            "has_applied",
            "is_accepting_applications",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "recruiter", "slug", "views_count", "created_at", "updated_at"]

    def get_applications_count(self, obj):
        return obj.applications.count()

    def get_is_saved(self, obj):
        request = self.context.get("request")
        if request and request.user.is_authenticated and request.user.role == "job_seeker":
            return SavedJob.objects.filter(user=request.user, job=obj).exists()
        return False

    def get_has_applied(self, obj):
        request = self.context.get("request")
        if request and request.user.is_authenticated and request.user.role == "job_seeker":
            return obj.applications.filter(applicant=request.user).exclude(status="withdrawn").exists()
        return False


class JobCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer for recruiters creating or updating job vacancies."""

    class Meta:
        model = Job
        fields = [
            "id",
            "company",
            "title",
            "description",
            "requirements",
            "responsibilities",
            "skills_required",
            "location",
            "is_remote",
            "employment_type",
            "experience_level",
            "salary_min",
            "salary_max",
            "salary_currency",
            "vacancies",
            "status",
            "application_deadline",
        ]
        read_only_fields = ["id"]
        extra_kwargs = {"company": {"required": False}}

    def validate_skills_required(self, value):
        if isinstance(value, str):
            return [s.strip() for s in value.split(",") if s.strip()]
        if isinstance(value, list):
            return [str(s).strip() for s in value if str(s).strip()]
        raise serializers.ValidationError("skills_required must be a list of strings.")

    def validate_status(self, value):
        if value == Job.Status.REMOVED:
            raise serializers.ValidationError("Only administrators can mark a job as removed.")
        return value

    def validate(self, attrs):
        salary_min = attrs.get("salary_min", getattr(self.instance, "salary_min", None))
        salary_max = attrs.get("salary_max", getattr(self.instance, "salary_max", None))
        if salary_min is not None and salary_max is not None and salary_min > salary_max:
            raise serializers.ValidationError(
                {"salary_min": "Minimum salary cannot exceed maximum salary."}
            )
        return attrs


class SavedJobSerializer(serializers.ModelSerializer):
    job_detail = JobSerializer(source="job", read_only=True)

    class Meta:
        model = SavedJob
        fields = ["id", "job", "job_detail", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        user = self.context["request"].user
        job = attrs["job"]
        if SavedJob.objects.filter(user=user, job=job).exists():
            raise serializers.ValidationError({"job": "This job is already in your saved list."})
        return attrs


class JobReportSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True)
    reporter_email = serializers.EmailField(source="reporter.email", read_only=True)

    class Meta:
        model = JobReport
        fields = [
            "id",
            "job",
            "job_title",
            "reporter",
            "reporter_email",
            "reason",
            "details",
            "status",
            "admin_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "reporter", "status", "admin_notes", "created_at", "updated_at"]

    def validate(self, attrs):
        user = self.context["request"].user
        job = attrs["job"]
        if JobReport.objects.filter(reporter=user, job=job).exists():
            raise serializers.ValidationError({"job": "You have already reported this job."})
        return attrs
