import mimetypes
from django.core.files.base import ContentFile
from django.http import FileResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsJobSeeker, IsRecruiter
from notifications.models import Notification
from .models import JobApplication
from .serializers import (
    ApplicationStatusUpdateSerializer,
    JobApplicationCreateSerializer,
    JobApplicationSerializer,
)


class JobApplicationListCreateView(generics.ListCreateAPIView):
    """
    GET: List applications scoped strictly to the user's role (seeker's own, recruiter's jobs, or all for admin).
    POST: Job seekers submit a new application to an active job.
    """

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filterset_fields = ["status", "job"]
    search_fields = ["job__title", "applicant__full_name", "applicant__email"]
    ordering_fields = ["created_at", "updated_at", "status"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated(), IsJobSeeker()]
        return [permissions.IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return JobApplicationCreateSerializer
        return JobApplicationSerializer

    def get_queryset(self):
        user = self.request.user
        base = JobApplication.objects.select_related(
            "job", "job__company", "job__recruiter", "applicant"
        )
        if user.role == "job_seeker":
            return base.filter(applicant=user)
        if user.role == "recruiter":
            return base.filter(job__recruiter__user=user)
        if user.role == "admin" or user.is_superuser:
            return base
        return base.none()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        job = serializer.validated_data["job"]
        cover_letter = serializer.validated_data.get("cover_letter", "")
        uploaded_resume = serializer.validated_data.get("resume")

        application = JobApplication(
            job=job,
            applicant=request.user,
            cover_letter=cover_letter,
        )

        if uploaded_resume:
            application.resume = uploaded_resume
            application.resume_original_name = uploaded_resume.name
        else:
            seeker_profile = getattr(request.user, "job_seeker_profile", None)
            if seeker_profile and seeker_profile.resume:
                seeker_profile.resume.open("rb")
                content = seeker_profile.resume.read()
                seeker_profile.resume.close()
                filename = seeker_profile.resume_original_name or "resume.pdf"
                application.resume.save(filename, ContentFile(content), save=False)
                application.resume_original_name = filename

        application.save()

        # Notify the recruiter about the new applicant
        Notification.objects.create(
            recipient=job.recruiter.user,
            title="New Job Application",
            message=f"{request.user.full_name} applied for '{job.title}'.",
            notification_type=Notification.NotificationType.NEW_APPLICATION,
            related_object_id=application.id,
        )

        output = JobApplicationSerializer(application, context={"request": request}).data
        return Response(output, status=status.HTTP_201_CREATED)


class JobApplicationDetailView(generics.RetrieveAPIView):
    """Retrieve a single application if the user is the applicant, owning recruiter, or admin."""

    serializer_class = JobApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base = JobApplication.objects.select_related("job", "job__company", "job__recruiter", "applicant")
        if user.role == "job_seeker":
            return base.filter(applicant=user)
        if user.role == "recruiter":
            return base.filter(job__recruiter__user=user)
        if user.role == "admin" or user.is_superuser:
            return base
        return base.none()


class ApplicationStatusUpdateView(APIView):
    """Allow the owning recruiter (or admin) to update application status and notify the applicant."""

    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            application = JobApplication.objects.select_related(
                "job", "job__recruiter", "applicant"
            ).get(pk=pk)
        except JobApplication.DoesNotExist:
            return Response({"detail": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        is_admin = request.user.role == "admin" or request.user.is_superuser
        is_owning_recruiter = (
            request.user.role == "recruiter" and application.job.recruiter.user_id == request.user.id
        )
        if not (is_admin or is_owning_recruiter):
            raise PermissionDenied("Only the owning recruiter or an administrator can update application status.")

        if application.status == JobApplication.Status.WITHDRAWN:
            return Response(
                {"detail": "Cannot update a withdrawn application."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ApplicationStatusUpdateSerializer(application, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save(reviewed_at=timezone.now())

        status_label = updated.get_status_display()
        Notification.objects.create(
            recipient=updated.applicant,
            title="Application Status Updated",
            message=f"Your application for '{updated.job.title}' is now '{status_label}'.",
            notification_type=Notification.NotificationType.APPLICATION_STATUS,
            related_object_id=updated.id,
        )

        return Response(
            JobApplicationSerializer(updated, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class WithdrawApplicationView(APIView):
    """Allow a job seeker to withdraw their own pending/active application."""

    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def patch(self, request, pk):
        try:
            application = JobApplication.objects.select_related("job", "job__recruiter").get(
                pk=pk, applicant=request.user
            )
        except JobApplication.DoesNotExist:
            return Response({"detail": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        if application.status == JobApplication.Status.WITHDRAWN:
            return Response({"detail": "Application is already withdrawn."}, status=status.HTTP_400_BAD_REQUEST)

        application.status = JobApplication.Status.WITHDRAWN
        application.save(update_fields=["status", "updated_at"])

        Notification.objects.create(
            recipient=application.job.recruiter.user,
            title="Application Withdrawn",
            message=f"{request.user.full_name} withdrew their application for '{application.job.title}'.",
            notification_type=Notification.NotificationType.APPLICATION_STATUS,
            related_object_id=application.id,
        )

        return Response(
            JobApplicationSerializer(application, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class ApplicationResumeDownloadView(APIView):
    """Securely download an applicant's resume for the applicant, owning recruiter, or admin."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        try:
            application = JobApplication.objects.select_related(
                "job__recruiter", "applicant", "applicant__job_seeker_profile"
            ).get(pk=pk)
        except JobApplication.DoesNotExist:
            return Response({"detail": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        is_applicant = application.applicant_id == request.user.id
        is_owning_recruiter = (
            request.user.role == "recruiter" and application.job.recruiter.user_id == request.user.id
        )
        is_admin = request.user.role == "admin" or request.user.is_superuser
        if not (is_applicant or is_owning_recruiter or is_admin):
            raise PermissionDenied("You do not have permission to access this resume.")

        resume_file = application.resume
        filename = application.resume_original_name
        if not resume_file:
            profile = getattr(application.applicant, "job_seeker_profile", None)
            if profile and profile.resume:
                resume_file = profile.resume
                filename = profile.resume_original_name

        if not resume_file:
            return Response({"detail": "No resume attached to this application."}, status=status.HTTP_404_NOT_FOUND)

        content_type, _ = mimetypes.guess_type(resume_file.name)
        response = FileResponse(
            resume_file.open("rb"),
            as_attachment=True,
            filename=filename or "applicant_resume.pdf",
            content_type=content_type or "application/octet-stream",
        )
        response["X-Content-Type-Options"] = "nosniff"
        return response
