from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from companies.models import Company
from jobseekers.models import JobSeekerProfile
from recruiters.models import RecruiterProfile
from .models import ContactMessage, User


class UserSerializer(serializers.ModelSerializer):
    """Public/authenticated representation of a User with role metadata."""

    recruiter_approval_status = serializers.SerializerMethodField()
    profile_completion = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "phone",
            "role",
            "is_active",
            "is_verified",
            "recruiter_approval_status",
            "profile_completion",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "role", "is_active", "is_verified", "created_at", "updated_at"]

    def get_recruiter_approval_status(self, obj):
        if obj.role != User.Role.RECRUITER:
            return None
        profile = getattr(obj, "recruiter_profile", None)
        return profile.approval_status if profile else None

    def get_profile_completion(self, obj):
        if obj.role != User.Role.JOB_SEEKER:
            return None
        profile = getattr(obj, "job_seeker_profile", None)
        return profile.profile_completion if profile else 0


class RegisterSerializer(serializers.ModelSerializer):
    """Registers a Job Seeker or Recruiter and creates their initial profile."""

    password = serializers.CharField(write_only=True, min_length=8, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True)
    role = serializers.ChoiceField(choices=[User.Role.JOB_SEEKER, User.Role.RECRUITER])
    company_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    company_industry = serializers.CharField(max_length=120, required=False, allow_blank=True)
    company_location = serializers.CharField(max_length=150, required=False, allow_blank=True)
    designation = serializers.CharField(max_length=120, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            "email",
            "full_name",
            "phone",
            "role",
            "password",
            "confirm_password",
            "company_name",
            "company_industry",
            "company_location",
            "designation",
        ]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        if attrs["role"] == User.Role.RECRUITER and not attrs.get("company_name", "").strip():
            raise serializers.ValidationError(
                {"company_name": "Company name is required when registering as a recruiter."}
            )
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        company_name = validated_data.pop("company_name", "").strip()
        company_industry = validated_data.pop("company_industry", "").strip() or "Technology"
        company_location = validated_data.pop("company_location", "").strip() or "Remote"
        designation = validated_data.pop("designation", "").strip() or "Recruiter"
        password = validated_data.pop("password")

        user = User.objects.create_user(password=password, **validated_data)

        if user.role == User.Role.JOB_SEEKER:
            JobSeekerProfile.objects.create(user=user)
        elif user.role == User.Role.RECRUITER:
            company = Company.objects.create(
                owner=user,
                name=company_name,
                industry=company_industry,
                location=company_location,
                approval_status=Company.ApprovalStatus.PENDING,
            )
            RecruiterProfile.objects.create(
                user=user,
                company=company,
                designation=designation,
                approval_status=RecruiterProfile.ApprovalStatus.PENDING,
            )
        return user


class LoginSerializer(serializers.Serializer):
    """Authenticates user via email and password and issues JWT tokens."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get("email", "").strip().lower()
        password = attrs.get("password", "")
        user = authenticate(email=email, password=password)

        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account has been deactivated. Contact support.")

        refresh = RefreshToken.for_user(user)
        return {
            "user": UserSerializer(user).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }


class LogoutSerializer(serializers.Serializer):
    """Blacklists the provided refresh token on logout."""

    refresh = serializers.CharField()

    def validate(self, attrs):
        self.token = attrs["refresh"]
        return attrs

    def save(self, **kwargs):
        try:
            token = RefreshToken(self.token)
            token.blacklist()
        except Exception as exc:
            raise serializers.ValidationError({"refresh": "Invalid or expired refresh token."}) from exc


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8, validators=[validate_password])

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["id", "name", "email", "subject", "message", "is_resolved", "created_at"]
        read_only_fields = ["id", "is_resolved", "created_at"]
