from django.urls import path
from .views import JobSeekerProfileView, ResumeDownloadView, ResumeUploadView

urlpatterns = [
    path("", JobSeekerProfileView.as_view(), name="jobseeker-profile"),
    path("resume/", ResumeUploadView.as_view(), name="jobseeker-resume-upload"),
    path("resume/download/", ResumeDownloadView.as_view(), name="jobseeker-resume-download"),
]
