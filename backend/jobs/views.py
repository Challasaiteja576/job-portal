from django.db.models import F, Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsApprovedRecruiter, IsJobSeeker, IsRecruiter, IsRecruiterOwnerOrAdmin
from jobseekers.models import JobSeekerProfile
from recruiters.models import RecruiterProfile
from .filters import JobFilter
from .models import Job, JobReport, SavedJob
from .serializers import (
    JobCreateUpdateSerializer,
    JobReportSerializer,
    JobSerializer,
    SavedJobSerializer,
)


class JobListCreateView(generics.ListCreateAPIView):
    """
    GET: Publicly browse, search, filter, and sort active job postings.
    POST: Approved recruiters create a new job posting.
    """

    filterset_class = JobFilter
    search_fields = ["title", "description", "company__name", "location"]
    ordering_fields = ["created_at", "salary_min", "salary_max", "views_count", "application_deadline"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated(), IsApprovedRecruiter()]
        return [permissions.AllowAny()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return JobCreateUpdateSerializer
        return JobSerializer

    def get_queryset(self):
        today = timezone.localdate()
        base_qs = Job.objects.select_related("company", "recruiter", "recruiter__user").filter(
            status=Job.Status.ACTIVE
        ).filter(Q(application_deadline__isnull=True) | Q(application_deadline__gte=today))
        return base_qs

    def perform_create(self, serializer):
        recruiter_profile = RecruiterProfile.objects.get(user=self.request.user)
        company = serializer.validated_data.get("company") or recruiter_profile.company
        if not company:
            raise ValidationError({"company": "Please create or select a company before posting a job."})
        if company.owner_id != self.request.user.id:
            raise ValidationError({"company": "You can only post jobs for your own company."})
        job = serializer.save(recruiter=recruiter_profile, company=company)
        self._created_job = job

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = JobSerializer(self._created_job, context={"request": request}).data
        return Response(output, status=status.HTTP_201_CREATED)


class JobDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve job details publicly or update/delete as the owning recruiter or admin."""

    queryset = Job.objects.select_related("company", "recruiter", "recruiter__user").all()

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsRecruiterOwnerOrAdmin()]

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return JobCreateUpdateSerializer
        return JobSerializer

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        # Increment view counter on public GET
        Job.objects.filter(pk=instance.pk).update(views_count=F("views_count") + 1)
        instance.refresh_from_db()
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        updated_job = serializer.save()
        return Response(JobSerializer(updated_job, context={"request": request}).data)


class RecruiterMyJobsView(generics.ListAPIView):
    """List all jobs (active, closed, expired, draft) owned by the authenticated recruiter."""

    serializer_class = JobSerializer
    permission_classes = [permissions.IsAuthenticated, IsRecruiter]
    filterset_fields = ["status", "employment_type", "experience_level"]
    search_fields = ["title", "location"]
    ordering_fields = ["created_at", "application_deadline", "views_count"]

    def get_queryset(self):
        return Job.objects.select_related("company", "recruiter", "recruiter__user").filter(
            recruiter__user=self.request.user
        )


class RecommendedJobsView(APIView):
    """Return top active job matches tailored to the job seeker's skills and location."""

    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def get(self, request):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        today = timezone.localdate()
        active_jobs = Job.objects.select_related("company", "recruiter", "recruiter__user").filter(
            status=Job.Status.ACTIVE
        ).filter(Q(application_deadline__isnull=True) | Q(application_deadline__gte=today))

        seeker_skills = {str(s).strip().lower() for s in (profile.skills or []) if str(s).strip()}
        seeker_location = (profile.location or "").strip().lower()

        scored = []
        for job in active_jobs[:50]:
            score = 0
            job_skills = {str(s).strip().lower() for s in (job.skills_required or [])}
            score += len(seeker_skills.intersection(job_skills)) * 3
            if seeker_location and seeker_location in job.location.lower():
                score += 2
            if job.is_remote:
                score += 1
            scored.append((score, job))

        scored.sort(key=lambda item: (item[0], item[1].created_at), reverse=True)
        top_jobs = [item[1] for item in scored[:6]]
        return Response(JobSerializer(top_jobs, many=True, context={"request": request}).data)


class SavedJobListCreateView(generics.ListCreateAPIView):
    """List saved jobs or bookmark a job for the authenticated job seeker."""

    serializer_class = SavedJobSerializer
    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def get_queryset(self):
        return SavedJob.objects.select_related("job", "job__company").filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class SavedJobDeleteView(generics.DestroyAPIView):
    """Remove a saved job by SavedJob ID or Job ID (?by_job=true)."""

    serializer_class = SavedJobSerializer
    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def get_queryset(self):
        return SavedJob.objects.filter(user=self.request.user)

    def delete(self, request, *args, **kwargs):
        pk = kwargs.get("pk")
        if request.query_params.get("by_job") == "true":
            deleted, _ = SavedJob.objects.filter(user=request.user, job_id=pk).delete()
            if not deleted:
                return Response({"detail": "Saved job not found."}, status=status.HTTP_404_NOT_FOUND)
            return Response(status=status.HTTP_204_NO_CONTENT)
        return super().delete(request, *args, **kwargs)


class JobReportCreateView(generics.CreateAPIView):
    """Allow authenticated users to report inappropriate or fraudulent jobs."""

    serializer_class = JobReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)
