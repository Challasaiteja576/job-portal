from rest_framework.pagination import PageNumberPagination


class StandardResultsSetPagination(PageNumberPagination):
    """Consistent pagination allowing clients to configure page size safely."""

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100
