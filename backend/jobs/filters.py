import django_filters
from django.db.models import Q

from .models import Job


class JobFilter(django_filters.FilterSet):
    """Advanced filter set for job search by title, company, skills, location, salary, and type."""

    search = django_filters.CharFilter(method="filter_search")
    title = django_filters.CharFilter(field_name="title", lookup_expr="icontains")
    company = django_filters.CharFilter(field_name="company__name", lookup_expr="icontains")
    location = django_filters.CharFilter(field_name="location", lookup_expr="icontains")
    skills = django_filters.CharFilter(method="filter_skills")
    salary_min = django_filters.NumberFilter(field_name="salary_max", lookup_expr="gte")
    salary_max = django_filters.NumberFilter(field_name="salary_min", lookup_expr="lte")
    employment_type = django_filters.CharFilter(field_name="employment_type", lookup_expr="iexact")
    experience_level = django_filters.CharFilter(field_name="experience_level", lookup_expr="iexact")
    is_remote = django_filters.BooleanFilter(field_name="is_remote")

    class Meta:
        model = Job
        fields = [
            "employment_type",
            "experience_level",
            "is_remote",
            "status",
        ]

    def filter_search(self, queryset, name, value):
        term = value.strip()
        if not term:
            return queryset
        return queryset.filter(
            Q(title__icontains=term)
            | Q(description__icontains=term)
            | Q(company__name__icontains=term)
            | Q(location__icontains=term)
            | Q(skills_required__icontains=term)
        )

    def filter_skills(self, queryset, name, value):
        terms = [t.strip() for t in value.split(",") if t.strip()]
        if not terms:
            return queryset
        query = Q()
        for term in terms:
            query |= Q(skills_required__icontains=term) | Q(title__icontains=term)
        return queryset.filter(query)
