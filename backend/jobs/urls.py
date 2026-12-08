from django.urls import path
from .views import (
    JobDetailView,
    JobListCreateView,
    JobReportCreateView,
    RecommendedJobsView,
    RecruiterMyJobsView,
)

urlpatterns = [
    path("", JobListCreateView.as_view(), name="job-list-create"),
    path("my-jobs/", RecruiterMyJobsView.as_view(), name="recruiter-my-jobs"),
    path("recommended/", RecommendedJobsView.as_view(), name="job-recommended"),
    path("report/", JobReportCreateView.as_view(), name="job-report-create"),
    path("<int:pk>/", JobDetailView.as_view(), name="job-detail"),
]
