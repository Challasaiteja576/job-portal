from django.db.models import Count, Q, Sum
from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from applications.models import JobApplication
from config.permissions import IsRecruiter
from jobs.models import Job
from .models import RecruiterProfile
from .serializers import RecruiterProfileSerializer


class RecruiterProfileView(generics.RetrieveUpdateAPIView):
    """Retrieve or update the authenticated recruiter's profile."""

    serializer_class = RecruiterProfileSerializer
    permission_classes = [permissions.IsAuthenticated, IsRecruiter]

    def get_object(self):
        profile, _ = RecruiterProfile.objects.get_or_create(user=self.request.user)
        return profile


class RecruiterAnalyticsView(APIView):
    """Return recruitment metrics, funnel breakdown, and top-performing jobs for the recruiter."""

    permission_classes = [permissions.IsAuthenticated, IsRecruiter]

    def get(self, request):
        profile, _ = RecruiterProfile.objects.get_or_create(user=request.user)
        jobs_qs = Job.objects.filter(recruiter=profile)
        apps_qs = JobApplication.objects.filter(job__recruiter=profile)

        job_counts = jobs_qs.aggregate(
            total_jobs=Count("id"),
            active_jobs=Count("id", filter=Q(status=Job.Status.ACTIVE)),
            closed_jobs=Count("id", filter=Q(status=Job.Status.CLOSED)),
            expired_jobs=Count("id", filter=Q(status=Job.Status.EXPIRED)),
            total_views=Sum("views_count"),
        )

        status_breakdown = dict(
            apps_qs.values("status").annotate(count=Count("id")).values_list("status", "count")
        )

        top_jobs = list(
            jobs_qs.annotate(applications_count=Count("applications"))
            .order_by("-applications_count", "-created_at")[:5]
            .values("id", "title", "status", "views_count", "applications_count", "created_at")
        )

        return Response(
            {
                "approval_status": profile.approval_status,
                "total_jobs": job_counts["total_jobs"] or 0,
                "active_jobs": job_counts["active_jobs"] or 0,
                "closed_jobs": job_counts["closed_jobs"] or 0,
                "expired_jobs": job_counts["expired_jobs"] or 0,
                "total_views": job_counts["total_views"] or 0,
                "total_applications": apps_qs.count(),
                "shortlisted_count": status_breakdown.get(JobApplication.Status.SHORTLISTED, 0),
                "interview_count": status_breakdown.get(JobApplication.Status.INTERVIEW_SCHEDULED, 0),
                "offered_count": status_breakdown.get(JobApplication.Status.OFFERED, 0),
                "rejected_count": status_breakdown.get(JobApplication.Status.REJECTED, 0),
                "status_breakdown": status_breakdown,
                "top_jobs": top_jobs,
            }
        )
