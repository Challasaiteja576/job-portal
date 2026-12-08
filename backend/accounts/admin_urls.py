from django.urls import path
from .admin_views import (
    AdminDashboardStatsView,
    AdminJobListView,
    AdminJobModerationView,
    AdminJobReportListView,
    AdminJobReportUpdateView,
    AdminRecruiterDecisionView,
    AdminRecruiterListView,
    AdminUserListView,
    AdminUserToggleActiveView,
)

urlpatterns = [
    path("stats/", AdminDashboardStatsView.as_view(), name="admin-stats"),
    path("users/", AdminUserListView.as_view(), name="admin-users"),
    path("users/<int:pk>/toggle-active/", AdminUserToggleActiveView.as_view(), name="admin-user-toggle"),
    path("recruiters/", AdminRecruiterListView.as_view(), name="admin-recruiters"),
    path("recruiters/<int:pk>/decision/", AdminRecruiterDecisionView.as_view(), name="admin-recruiter-decision"),
    path("jobs/", AdminJobListView.as_view(), name="admin-jobs"),
    path("jobs/<int:pk>/moderate/", AdminJobModerationView.as_view(), name="admin-job-moderate"),
    path("reports/", AdminJobReportListView.as_view(), name="admin-reports"),
    path("reports/<int:pk>/", AdminJobReportUpdateView.as_view(), name="admin-report-update"),
]
