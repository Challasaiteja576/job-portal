import { useCallback, useEffect, useState } from "react";
import { Filter, Search, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import JobCard from "../components/JobCard";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDebounce } from "../hooks/useDebounce";
import { extractErrorMessage } from "../services/api";
import { jobService } from "../services/portalService";

export default function JobsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    search: searchParams.get("search") || "",
    location: searchParams.get("location") || "",
    skills: searchParams.get("skills") || "",
    employment_type: searchParams.get("employment_type") || "",
    experience_level: searchParams.get("experience_level") || "",
    salary_min: searchParams.get("salary_min") || "",
    ordering: searchParams.get("ordering") || "-created_at",
    page: Number(searchParams.get("page") || 1),
  });

  const debouncedSearch = useDebounce(filters.search, 350);
  const debouncedLocation = useDebounce(filters.location, 350);
  const debouncedSkills = useDebounce(filters.skills, 350);

  const [jobsData, setJobsData] = useState({ results: [], count: 0 });
  const [loading, setLoading] = useState(true);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: filters.page, ordering: filters.ordering };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (debouncedLocation.trim()) params.location = debouncedLocation.trim();
      if (debouncedSkills.trim()) params.skills = debouncedSkills.trim();
      if (filters.employment_type) params.employment_type = filters.employment_type;
      if (filters.experience_level) params.experience_level = filters.experience_level;
      if (filters.salary_min) params.salary_min = filters.salary_min;

      const data = await jobService.listJobs(params);
      setJobsData(data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load jobs."), "error");
    } finally {
      setLoading(false);
    }
  }, [
    filters.page,
    filters.ordering,
    filters.employment_type,
    filters.experience_level,
    filters.salary_min,
    debouncedSearch,
    debouncedLocation,
    debouncedSkills,
    showToast,
  ]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1,
    }));
  };

  const resetFilters = () => {
    setSearchParams({});
    setFilters({
      search: "",
      location: "",
      skills: "",
      employment_type: "",
      experience_level: "",
      salary_min: "",
      ordering: "-created_at",
      page: 1,
    });
  };

  const handleToggleSave = async (job) => {
    if (!user || user.role !== "job_seeker") {
      showToast("Sign in as a job seeker to save jobs.", "info");
      return;
    }
    try {
      if (job.is_saved) {
        await jobService.unsaveJobByJobId(job.id);
        showToast("Removed from saved jobs.", "info");
      } else {
        await jobService.saveJob(job.id);
        showToast("Job saved to your wishlist!", "success");
      }
      setJobsData((prev) => ({
        ...prev,
        results: prev.results.map((item) =>
          item.id === job.id ? { ...item, is_saved: !item.is_saved } : item
        ),
      }));
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Browse Open Roles</h1>
        <p className="mt-1 text-sm text-slate-600">
          Search by title, company, skills, location, compensation, and experience level.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Sidebar Filters */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm h-fit space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <Filter className="h-4 w-4 text-indigo-600" />
              Filters
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Reset
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Keyword / Company
            </label>
            <div className="relative mt-1.5">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => updateFilter("search", e.target.value)}
                placeholder="Title or company..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Skills
            </label>
            <input
              type="text"
              value={filters.skills}
              onChange={(e) => updateFilter("skills", e.target.value)}
              placeholder="e.g. Python, React, SQL"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Location
            </label>
            <input
              type="text"
              value={filters.location}
              onChange={(e) => updateFilter("location", e.target.value)}
              placeholder="City or Remote"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Employment Type
            </label>
            <select
              value={filters.employment_type}
              onChange={(e) => updateFilter("employment_type", e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="remote">Remote</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Experience Level
            </label>
            <select
              value={filters.experience_level}
              onChange={(e) => updateFilter("experience_level", e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Levels</option>
              <option value="entry">Entry Level</option>
              <option value="mid">Mid Level</option>
              <option value="senior">Senior Level</option>
              <option value="lead">Lead / Principal</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Minimum Salary (USD)
            </label>
            <input
              type="number"
              min="0"
              step="5000"
              value={filters.salary_min}
              onChange={(e) => updateFilter("salary_min", e.target.value)}
              placeholder="e.g. 90000"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </aside>

        {/* Results */}
        <section className="lg:col-span-3 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
            <p className="text-sm text-slate-600">
              Showing <span className="font-bold text-slate-900">{jobsData.count || 0}</span> active
              positions
            </p>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-400" />
              <select
                value={filters.ordering}
                onChange={(e) => updateFilter("ordering", e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-700 focus:outline-none"
              >
                <option value="-created_at">Newest First</option>
                <option value="-salary_max">Highest Salary</option>
                <option value="salary_min">Lowest Salary</option>
                <option value="-views_count">Most Viewed</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Searching open roles..." />
          ) : jobsData.results?.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {jobsData.results.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onToggleSave={handleToggleSave}
                    showSaveButton={!user || user.role === "job_seeker"}
                  />
                ))}
              </div>
              <Pagination
                page={filters.page}
                totalCount={jobsData.count}
                onPageChange={(p) => updateFilter("page", p)}
              />
            </>
          ) : (
            <EmptyState
              title="No matching jobs found"
              description="Try clearing a filter or broadening your keyword or location search."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Clear All Filters
                </button>
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
