from rest_framework import generics, permissions
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from config.permissions import IsRecruiter, IsRecruiterOwnerOrAdmin
from .models import Company
from .serializers import CompanySerializer


class CompanyListCreateView(generics.ListCreateAPIView):
    """List verified/approved companies publicly or create a company as a recruiter."""

    serializer_class = CompanySerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    search_fields = ["name", "industry", "location"]
    ordering_fields = ["name", "created_at"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated(), IsRecruiter()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and user.role == "admin":
            return Company.objects.all()
        if user.is_authenticated and user.role == "recruiter":
            return Company.objects.filter(approval_status=Company.ApprovalStatus.APPROVED) | Company.objects.filter(owner=user)
        return Company.objects.filter(approval_status=Company.ApprovalStatus.APPROVED)

    def perform_create(self, serializer):
        company = serializer.save(owner=self.request.user)
        recruiter_profile = getattr(self.request.user, "recruiter_profile", None)
        if recruiter_profile and recruiter_profile.company is None:
            recruiter_profile.company = company
            recruiter_profile.save(update_fields=["company", "updated_at"])


class CompanyDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve a company publicly or update/delete if owner or admin."""

    serializer_class = CompanySerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    queryset = Company.objects.all()

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsRecruiterOwnerOrAdmin()]
