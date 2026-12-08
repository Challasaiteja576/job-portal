from rest_framework.permissions import BasePermission


class IsJobSeeker(BasePermission):
    """Allow access only to authenticated users with the job_seeker role."""

    message = "Only job seekers can perform this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "job_seeker"
        )


class IsRecruiter(BasePermission):
    """Allow access only to authenticated users with the recruiter role."""

    message = "Only recruiters can perform this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "recruiter"
        )


class IsApprovedRecruiter(BasePermission):
    """Allow access only to recruiters whose account has been approved by an admin."""

    message = "Your recruiter account must be approved by an administrator before performing this action."

    def has_permission(self, request, view):
        if not (
            request.user
            and request.user.is_authenticated
            and request.user.role == "recruiter"
        ):
            return False
        profile = getattr(request.user, "recruiter_profile", None)
        return bool(profile and profile.approval_status == "approved")


class IsPortalAdmin(BasePermission):
    """Allow access only to platform administrators."""

    message = "Administrator privileges are required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "admin" or request.user.is_superuser)
        )


class IsRecruiterOwnerOrAdmin(BasePermission):
    """Object-level permission for job or company owned by the recruiter or admin."""

    message = "You do not have permission to modify this resource."

    def has_object_permission(self, request, view, obj):
        if request.user.role == "admin" or request.user.is_superuser:
            return True
        if hasattr(obj, "recruiter"):
            return obj.recruiter.user_id == request.user.id
        if hasattr(obj, "owner"):
            return obj.owner_id == request.user.id
        return False
