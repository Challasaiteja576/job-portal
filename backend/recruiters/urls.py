from django.urls import path
from .views import RecruiterAnalyticsView, RecruiterProfileView

urlpatterns = [
    path("profile/", RecruiterProfileView.as_view(), name="recruiter-profile"),
    path("analytics/", RecruiterAnalyticsView.as_view(), name="recruiter-analytics"),
]
