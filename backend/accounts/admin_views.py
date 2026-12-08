from django.db.models import Count
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from applications.models import JobApplication
from companies.models import Company
from config.permissions import IsPortalAdmin
from jobs.models import Job, JobReport
from jobs.serializers import JobReportSerializer, JobSerializer
from notifications.models import Notification
from recruiters.models import RecruiterProfile
from recruiters.serializers import RecruiterProfileSerializer
from .models import User
from .serializers import UserSerializer


class AdminDashboardStatsView(APIView):
    """Platform-wide KPI statistics for the Administrator dashboard."""

    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]

    def get(self, request):
        total_users = User.objects.count()
        total_recruiters = User.objects.filter(role=User.Role.RECRUITER).count()
        total_job_seekers = User.objects.filter(role=User.Role.JOB_SEEKER).count()
        total_jobs = Job.objects.count()
        active_jobs = Job.objects.filter(status=Job.Status.ACTIVE).count()
        total_applications = JobApplication.objects.count()
        pending_recruiters = RecruiterProfile.objects.filter(
            approval_status=RecruiterProfile.ApprovalStatus.PENDING
        ).count()
        pending_reports = JobReport.objects.filter(status=JobReport.Status.PENDING).count()
        total_companies = Company.objects.count()

        applications_by_status = dict(
            JobApplication.objects.values("status")
            .annotate(count=Count("id"))
            .values_list("status", "count")
        )

        return Response(
            {
                "total_users": total_users,
                "total_recruiters": total_recruiters,
                "total_job_seekers": total_job_seekers,
                "total_companies": total_companies,
                "total_jobs": total_jobs,
                "active_jobs": active_jobs,
                "total_applications": total_applications,
                "pending_recruiters": pending_recruiters,
                "pending_reports": pending_reports,
                "applications_by_status": applications_by_status,
            }
        )


class AdminUserListView(generics.ListAPIView):
    """List and search all platform users for admin management."""

    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]
    filterset_fields = ["role", "is_active", "is_verified"]
    search_fields = ["email", "full_name"]
    queryset = User.objects.all()


class AdminUserToggleActiveView(APIView):
    """Activate or suspend a user account."""

    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]

    def patch(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        if user.id == request.user.id:
            return Response(
                {"detail": "You cannot deactivate your own administrator account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.is_active = not user.is_active
        user.save(update_fields=["is_active", "updated_at"])
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class AdminRecruiterListView(generics.ListAPIView):
    """List all recruiter accounts with company and approval status."""

    serializer_class = RecruiterProfileSerializer
    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]
    filterset_fields = ["approval_status"]
    search_fields = ["user__email", "user__full_name", "company__name"]
    queryset = RecruiterProfile.objects.select_related("user", "company").all()


class AdminRecruiterDecisionView(APIView):
    """Approve or reject a recruiter account and associated company."""

    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]

    def patch(self, request, pk):
        try:
            profile = RecruiterProfile.objects.select_related("user", "company").get(pk=pk)
        except RecruiterProfile.DoesNotExist:
            return Response({"detail": "Recruiter profile not found."}, status=status.HTTP_404_NOT_FOUND)

        decision = request.data.get("decision")
        reason = request.data.get("reason", "").strip()

        if decision not in ("approved", "rejected"):
            return Response(
                {"detail": "Decision must be 'approved' or 'rejected'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.approval_status = decision
        profile.rejection_reason = reason if decision == "rejected" else ""
        profile.approved_at = timezone.now() if decision == "approved" else None
        profile.approved_by = request.user if decision == "approved" else None
        profile.save()

        if profile.company:
            profile.company.approval_status = decision
            profile.company.is_verified = decision == "approved"
            profile.company.save(update_fields=["approval_status", "is_verified", "updated_at"])

        profile.user.is_verified = decision == "approved"
        profile.user.save(update_fields=["is_verified", "updated_at"])

        Notification.objects.create(
            recipient=profile.user,
            title=f"Recruiter Account {decision.title()}",
            message=(
                "Your recruiter account has been approved. You can now post jobs."
                if decision == "approved"
                else f"Your recruiter account was rejected. {reason}".strip()
            ),
            notification_type=Notification.NotificationType.ACCOUNT_STATUS,
            related_object_id=profile.id,
        )

        return Response(RecruiterProfileSerializer(profile).data, status=status.HTTP_200_OK)


class AdminJobListView(generics.ListAPIView):
    """List all jobs across all statuses for admin monitoring and moderation."""

    serializer_class = JobSerializer
    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]
    filterset_fields = ["status", "employment_type", "experience_level"]
    search_fields = ["title", "company__name", "location"]
    queryset = Job.objects.select_related("company", "recruiter", "recruiter__user").all()


class AdminJobModerationView(APIView):
    """Remove an inappropriate job posting or restore it to active status."""

    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]

    def patch(self, request, pk):
        try:
            job = Job.objects.select_related("recruiter__user").get(pk=pk)
        except Job.DoesNotExist:
            return Response({"detail": "Job not found."}, status=status.HTTP_404_NOT_FOUND)

        action = request.data.get("action")
        if action not in ("remove", "restore"):
            return Response(
                {"detail": "Action must be 'remove' or 'restore'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        job.status = Job.Status.REMOVED if action == "remove" else Job.Status.ACTIVE
        job.save(update_fields=["status", "updated_at"])

        Notification.objects.create(
            recipient=job.recruiter.user,
            title=f"Job Posting {'Removed' if action == 'remove' else 'Restored'}",
            message=f"Your job posting '{job.title}' was {action}d by platform moderation.",
            notification_type=Notification.NotificationType.SYSTEM,
            related_object_id=job.id,
        )

        return Response(JobSerializer(job, context={"request": request}).data, status=status.HTTP_200_OK)


class AdminJobReportListView(generics.ListAPIView):
    """List reported jobs for administrative review."""

    serializer_class = JobReportSerializer
    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]
    filterset_fields = ["status"]
    queryset = JobReport.objects.select_related("job", "reporter").all()


class AdminJobReportUpdateView(APIView):
    """Update report status and optionally remove the reported job."""

    permission_classes = [permissions.IsAuthenticated, IsPortalAdmin]

    def patch(self, request, pk):
        try:
            report = JobReport.objects.select_related("job", "job__recruiter__user").get(pk=pk)
        except JobReport.DoesNotExist:
            return Response({"detail": "Report not found."}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get("status", report.status)
        if new_status not in dict(JobReport.Status.choices):
            return Response({"detail": "Invalid report status."}, status=status.HTTP_400_BAD_REQUEST)

        report.status = new_status
        if "admin_notes" in request.data:
            report.admin_notes = request.data["admin_notes"]
        report.save()

        if request.data.get("remove_job") is True:
            report.job.status = Job.Status.REMOVED
            report.job.save(update_fields=["status", "updated_at"])

        return Response(JobReportSerializer(report).data, status=status.HTTP_200_OK)
