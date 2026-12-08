import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Building2,
  Download,
  Edit3,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../services/api";
import { applicationService, jobService, profileService } from "../services/portalService";

const EMPTY_JOB_FORM = {
  title: "",
  description: "",
  requirements: "",
  responsibilities: "",
  skillsText: "",
  location: "",
  is_remote: false,
  employment_type: "full_time",
  experience_level: "mid",
  salary_min: "",
  salary_max: "",
  vacancies: 1,
  status: "active",
  application_deadline: "",
};

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [recruiterProfile, setRecruiterProfile] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [myJobs, setMyJobs] = useState([]);
  const [applications, setApplications] = useState([]);

  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [jobForm, setJobForm] = useState(EMPTY_JOB_FORM);
  const [savingJob, setSavingJob] = useState(false);

  const [companyForm, setCompanyForm] = useState({
    name: "",
    industry: "",
    location: "",
    website: "",
    company_size: "11-50",
    description: "",
  });
  const [savingCompany, setSavingCompany] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, stats, jobsRes, appsRes] = await Promise.all([
        profileService.getRecruiterProfile(),
        profileService.getRecruiterAnalytics(),
        jobService.getMyJobs({ page_size: 50 }),
        applicationService.listApplications({ page_size: 50 }),
      ]);
      setRecruiterProfile(prof);
      if (prof.company_detail) {
        setCompanyForm({
          name: prof.company_detail.name || "",
          industry: prof.company_detail.industry || "",
          location: prof.company_detail.location || "",
          website: prof.company_detail.website || "",
          company_size: prof.company_detail.company_size || "11-50",
          description: prof.company_detail.description || "",
        });
      }
      setAnalytics(stats);
      setMyJobs(jobsRes.results || []);
      setApplications(appsRes.results || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load recruiter dashboard."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateJob = () => {
    setEditingJobId(null);
    setJobForm(EMPTY_JOB_FORM);
    setShowJobModal(true);
  };

  const openEditJob = (job) => {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title || "",
      description: job.description || "",
      requirements: job.requirements || "",
      responsibilities: job.responsibilities || "",
      skillsText: Array.isArray(job.skills_required) ? job.skills_required.join(", ") : "",
      location: job.location || "",
      is_remote: Boolean(job.is_remote),
      employment_type: job.employment_type || "full_time",
      experience_level: job.experience_level || "mid",
      salary_min: job.salary_min ?? "",
      salary_max: job.salary_max ?? "",
      vacancies: job.vacancies || 1,
      status: job.status || "active",
      application_deadline: job.application_deadline || "",
    });
    setShowJobModal(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    if (!jobForm.title.trim() || !jobForm.description.trim() || !jobForm.location.trim()) {
      showToast("Title, description, and location are required.", "error");
      return;
    }
    setSavingJob(true);
    try {
      const payload = {
        title: jobForm.title,
        description: jobForm.description,
        requirements: jobForm.requirements,
        responsibilities: jobForm.responsibilities,
        skills_required: jobForm.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        location: jobForm.location,
        is_remote: jobForm.is_remote,
        employment_type: jobForm.employment_type,
        experience_level: jobForm.experience_level,
        salary_min: jobForm.salary_min ? Number(jobForm.salary_min) : null,
        salary_max: jobForm.salary_max ? Number(jobForm.salary_max) : null,
        vacancies: Number(jobForm.vacancies) || 1,
        status: jobForm.status,
        application_deadline: jobForm.application_deadline || null,
      };
      if (editingJobId) {
        await jobService.updateJob(editingJobId, payload);
        showToast("Job posting updated!", "success");
      } else {
        await jobService.createJob(payload);
        showToast("Job vacancy published!", "success");
      }
      setShowJobModal(false);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJob = async (jobId) => {
    try {
      await jobService.deleteJob(jobId);
      showToast("Job posting deleted.", "info");
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleUpdateApplicationStatus = async (appId, newStatus) => {
    try {
      const updated = await applicationService.updateStatus(appId, { status: newStatus });
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      showToast(`Candidate marked as ${newStatus.replace(/_/g, " ")}.`, "success");
      const stats = await profileService.getRecruiterAnalytics();
      setAnalytics(stats);
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleDownloadResume = async (app) => {
    try {
      const res = await applicationService.downloadResumeBlob(app.id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", app.resume_original_name || `${app.applicant_name}_resume.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(extractErrorMessage(err, "Resume could not be downloaded."), "error");
    }
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    if (!recruiterProfile?.company) return;
    setSavingCompany(true);
    try {
      await profileService.updateCompany(recruiterProfile.company, companyForm);
      showToast("Company profile updated!", "success");
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setSavingCompany(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <LoadingSpinner label="Loading recruiter console..." />
      </div>
    );
  }

  const isApproved = recruiterProfile?.approval_status === "approved";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl bg-slate-900 p-6 sm:p-8 text-white">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              Recruiter Portal
            </span>
            <StatusBadge status={recruiterProfile?.approval_status} />
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">
            {recruiterProfile?.company_detail?.name || user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Manage job openings, evaluate applicants, and track hiring performance.
          </p>
        </div>
        <button
          type="button"
          disabled={!isApproved}
          onClick={openCreateJob}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Post New Job
        </button>
      </div>

      {!isApproved && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Account Verification {recruiterProfile?.approval_status}</p>
            <p className="mt-0.5">
              An administrator must approve your recruiter account before you can publish new job
              postings. {recruiterProfile?.rejection_reason}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "overview", label: "Analytics & Overview", icon: BarChart3 },
          { id: "jobs", label: `My Job Postings (${myJobs.length})`, icon: Briefcase },
          { id: "applicants", label: `Applicants (${applications.length})`, icon: Users },
          { id: "company", label: "Company Profile", icon: Building2 },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
              tab === id
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW & ANALYTICS */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Job Postings</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analytics?.total_jobs || 0}
              </p>
              <p className="mt-1 text-xs text-emerald-600">{analytics?.active_jobs || 0} active</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Applications</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analytics?.total_applications || 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">{analytics?.total_views || 0} job views</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Shortlisted</p>
              <p className="mt-2 text-2xl font-extrabold text-indigo-600">
                {analytics?.shortlisted_count || 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {analytics?.interview_count || 0} interviews scheduled
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Offers Extended</p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-600">
                {analytics?.offered_count || 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">{analytics?.rejected_count || 0} rejected</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4">Top Performing Jobs</h2>
              {analytics?.top_jobs?.length > 0 ? (
                <div className="space-y-3">
                  {analytics.top_jobs.map((j) => (
                    <div key={j.id} className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-800">{j.title}</p>
                        <p className="text-xs text-slate-500">{j.views_count} views</p>
                      </div>
                      <span className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                        {j.applications_count} applicants
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No job postings data yet.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4">Recent Applicants</h2>
              {applications.length > 0 ? (
                <div className="space-y-3">
                  {applications.slice(0, 5).map((app) => (
                    <div key={app.id} className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-800">{app.applicant_name}</p>
                        <p className="text-xs text-slate-500">{app.job_detail?.title}</p>
                      </div>
                      <StatusBadge status={app.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No applications received yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MANAGE JOBS TAB */}
      {tab === "jobs" && (
        <div>
          {myJobs.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Job Title</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Applicants</th>
                      <th className="px-5 py-3.5">Views</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myJobs.map((job) => (
                      <tr key={job.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{job.title}</p>
                          <p className="text-xs text-slate-500">{job.location}</p>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={job.status} />
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-700">
                          {job.applications_count}
                        </td>
                        <td className="px-5 py-4 text-slate-600">{job.views_count}</td>
                        <td className="px-5 py-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditJob(job)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No jobs posted yet"
              description="Publish your first vacancy to start receiving candidate applications."
            />
          )}
        </div>
      )}

      {/* APPLICANTS TAB */}
      {tab === "applicants" && (
        <div>
          {applications.length > 0 ? (
            <div className="space-y-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-bold text-slate-900">{app.applicant_name}</h3>
                      <StatusBadge status={app.status} />
                    </div>
                    <p className="text-sm text-slate-600">
                      Applied for <span className="font-semibold">{app.job_detail?.title}</span> &bull;{" "}
                      {app.applicant_email}
                    </p>
                    {app.cover_letter && (
                      <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 mt-2 max-w-2xl">
                        &ldquo;{app.cover_letter}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {app.resume_download_url && (
                      <button
                        type="button"
                        onClick={() => handleDownloadResume(app)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> Resume
                      </button>
                    )}
                    <select
                      value={app.status}
                      disabled={app.status === "withdrawn"}
                      onChange={(e) => handleUpdateApplicationStatus(app.id, e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
                    >
                      <option value="applied">Applied</option>
                      <option value="under_review">Under Review</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="interview_scheduled">Interview Scheduled</option>
                      <option value="offered">Offered</option>
                      <option value="rejected">Rejected</option>
                      {app.status === "withdrawn" && <option value="withdrawn">Withdrawn</option>}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No applicants yet"
              description="Candidates who apply to your active postings will appear here."
            />
          )}
        </div>
      )}

      {/* COMPANY PROFILE TAB */}
      {tab === "company" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-2xl">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Company Profile</h2>
          <form onSubmit={handleSaveCompany} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company Name</label>
              <input
                type="text"
                value={companyForm.name}
                onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Industry</label>
                <input
                  type="text"
                  value={companyForm.industry}
                  onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Location</label>
                <input
                  type="text"
                  value={companyForm.location}
                  onChange={(e) => setCompanyForm({ ...companyForm, location: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Website</label>
                <input
                  type="url"
                  value={companyForm.website}
                  onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Company Size</label>
                <select
                  value={companyForm.company_size}
                  onChange={(e) => setCompanyForm({ ...companyForm, company_size: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="1-10">1-10 employees</option>
                  <option value="11-50">11-50 employees</option>
                  <option value="51-200">51-200 employees</option>
                  <option value="201-1000">201-1000 employees</option>
                  <option value="1000+">1000+ employees</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Description</label>
              <textarea
                rows={4}
                value={companyForm.description}
                onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingCompany}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingCompany ? "Saving..." : "Update Company"}
            </button>
          </form>
        </div>
      )}

      {/* CREATE / EDIT JOB MODAL */}
      {showJobModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 sm:p-8 shadow-xl my-8">
            <h2 className="text-xl font-bold text-slate-900">
              {editingJobId ? "Edit Job Posting" : "Post a New Vacancy"}
            </h2>
            <form onSubmit={handleSaveJob} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Job Title</label>
                <input
                  type="text"
                  value={jobForm.title}
                  onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g. Senior Django Developer"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Location</label>
                  <input
                    type="text"
                    value={jobForm.location}
                    onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="San Francisco, CA / Remote"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Skills Required (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={jobForm.skillsText}
                    onChange={(e) => setJobForm({ ...jobForm, skillsText: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Python, Django, MySQL"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Type</label>
                  <select
                    value={jobForm.employment_type}
                    onChange={(e) => setJobForm({ ...jobForm, employment_type: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                    <option value="remote">Remote</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Experience</label>
                  <select
                    value={jobForm.experience_level}
                    onChange={(e) => setJobForm({ ...jobForm, experience_level: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="entry">Entry</option>
                    <option value="mid">Mid</option>
                    <option value="senior">Senior</option>
                    <option value="lead">Lead</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={jobForm.status}
                    onChange={(e) => setJobForm({ ...jobForm, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="closed">Closed</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Min Salary</label>
                  <input
                    type="number"
                    value={jobForm.salary_min}
                    onChange={(e) => setJobForm({ ...jobForm, salary_min: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Max Salary</label>
                  <input
                    type="number"
                    value={jobForm.salary_max}
                    onChange={(e) => setJobForm({ ...jobForm, salary_max: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Deadline</label>
                  <input
                    type="date"
                    value={jobForm.application_deadline}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, application_deadline: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={jobForm.description}
                  onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Requirements</label>
                <textarea
                  rows={2}
                  value={jobForm.requirements}
                  onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={jobForm.is_remote}
                  onChange={(e) => setJobForm({ ...jobForm, is_remote: e.target.checked })}
                />
                Remote-friendly position
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJobModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingJob}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingJob ? "Saving..." : editingJobId ? "Update Job" : "Publish Job"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
