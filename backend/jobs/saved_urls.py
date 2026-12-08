from django.urls import path
from .views import SavedJobDeleteView, SavedJobListCreateView

urlpatterns = [
    path("", SavedJobListCreateView.as_view(), name="saved-job-list-create"),
    path("<int:pk>/", SavedJobDeleteView.as_view(), name="saved-job-delete"),
]
