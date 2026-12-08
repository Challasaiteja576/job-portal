import mimetypes
from django.http import FileResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from config.permissions import IsJobSeeker
from .models import JobSeekerProfile
from .serializers import JobSeekerProfileSerializer, ResumeUploadSerializer


class JobSeekerProfileView(generics.RetrieveUpdateAPIView):
    """Retrieve or update the authenticated job seeker's profile."""

    serializer_class = JobSeekerProfileSerializer
    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def get_object(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        return profile


class ResumeUploadView(APIView):
    """Upload or replace the authenticated job seeker's PDF/DOCX resume."""

    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = ResumeUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        uploaded_file = serializer.validated_data["resume"]

        if profile.resume:
            profile.resume.delete(save=False)

        profile.resume = uploaded_file
        profile.resume_original_name = uploaded_file.name
        profile.resume_uploaded_at = timezone.now()
        profile.save()

        return Response(
            JobSeekerProfileSerializer(profile, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        if profile.resume:
            profile.resume.delete(save=False)
        profile.resume = None
        profile.resume_original_name = ""
        profile.resume_uploaded_at = None
        profile.save()
        return Response({"detail": "Resume removed successfully."}, status=status.HTTP_200_OK)


class ResumeDownloadView(APIView):
    """Securely download the authenticated job seeker's uploaded resume."""

    permission_classes = [permissions.IsAuthenticated, IsJobSeeker]

    def get(self, request):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        if not profile.resume:
            return Response({"detail": "No resume uploaded."}, status=status.HTTP_404_NOT_FOUND)
        content_type, _ = mimetypes.guess_type(profile.resume.name)
        response = FileResponse(
            profile.resume.open("rb"),
            as_attachment=True,
            filename=profile.resume_original_name or "resume.pdf",
            content_type=content_type or "application/octet-stream",
        )
        response["X-Content-Type-Options"] = "nosniff"
        return response
