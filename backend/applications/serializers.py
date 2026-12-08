from rest_framework import serializers

from config.validators import validate_resume_file
from jobs.models import Job
from jobseekers.serializers import JobSeekerProfileSerializer
from .models import JobApplication


class JobSummarySerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    company_logo = serializers.ImageField(source="company.logo", read_only=True)

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "company_name",
            "company_logo",
            "location",
            "employment_type",
            "experience_level",
            "salary_min",
            "salary_max",
            "salary_currency",
            "status",
        ]


class JobApplicationSerializer(serializers.ModelSerializer):
    job_detail = JobSummarySerializer(source="job", read_only=True)
    applicant_name = serializers.CharField(source="applicant.full_name", read_only=True)
    applicant_email = serializers.EmailField(source="applicant.email", read_only=True)
    applicant_phone = serializers.CharField(source="applicant.phone", read_only=True)
    applicant_profile = serializers.SerializerMethodField()
    resume_download_url = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "job",
            "job_detail",
            "applicant",
            "applicant_name",
            "applicant_email",
            "applicant_phone",
            "applicant_profile",
            "cover_letter",
            "resume",
            "resume_original_name",
            "resume_download_url",
            "status",
            "recruiter_notes",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "applicant",
            "resume_original_name",
            "status",
            "recruiter_notes",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]

    def get_applicant_profile(self, obj):
        request = self.context.get("request")
        if request and request.user.role in ("recruiter", "admin"):
            profile = getattr(obj.applicant, "job_seeker_profile", None)
            if profile:
                return JobSeekerProfileSerializer(profile, context=self.context).data
        return None

    def get_resume_download_url(self, obj):
        has_resume = bool(obj.resume) or bool(
            getattr(getattr(obj.applicant, "job_seeker_profile", None), "resume", None)
        )
        if not has_resume:
            return None
        request = self.context.get("request")
        path = f"/api/applications/{obj.id}/resume/"
        return request.build_absolute_uri(path) if request else path


class JobApplicationCreateSerializer(serializers.ModelSerializer):
    resume = serializers.FileField(required=False, allow_null=True, validators=[validate_resume_file])

    class Meta:
        model = JobApplication
        fields = ["id", "job", "cover_letter", "resume"]
        read_only_fields = ["id"]

    def validate_job(self, job):
        if not job.is_accepting_applications:
            raise serializers.ValidationError("This job is closed, expired, or no longer accepting applications.")
        return job

    def validate(self, attrs):
        user = self.context["request"].user
        job = attrs["job"]
        if JobApplication.objects.filter(job=job, applicant=user).exists():
            raise serializers.ValidationError({"job": "You have already applied for this job."})
        return attrs


class ApplicationStatusUpdateSerializer(serializers.ModelSerializer):
    status = serializers.ChoiceField(
        choices=[
            JobApplication.Status.APPLIED,
            JobApplication.Status.UNDER_REVIEW,
            JobApplication.Status.SHORTLISTED,
            JobApplication.Status.INTERVIEW_SCHEDULED,
            JobApplication.Status.OFFERED,
            JobApplication.Status.REJECTED,
        ]
    )

    class Meta:
        model = JobApplication
        fields = ["status", "recruiter_notes"]
