from django.urls import path
from .views import (
    ApplicationResumeDownloadView,
    ApplicationStatusUpdateView,
    JobApplicationDetailView,
    JobApplicationListCreateView,
    WithdrawApplicationView,
)

urlpatterns = [
    path("", JobApplicationListCreateView.as_view(), name="application-list-create"),
    path("<int:pk>/", JobApplicationDetailView.as_view(), name="application-detail"),
    path("<int:pk>/status/", ApplicationStatusUpdateView.as_view(), name="application-status-update"),
    path("<int:pk>/withdraw/", WithdrawApplicationView.as_view(), name="application-withdraw"),
    path("<int:pk>/resume/", ApplicationResumeDownloadView.as_view(), name="application-resume-download"),
]
