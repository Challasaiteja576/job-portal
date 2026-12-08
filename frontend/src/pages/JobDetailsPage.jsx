import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  Flag,
  MapPin,
  Send,
  Users,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../services/api";
import { applicationService, jobService } from "../services/portalService";

export default function JobDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [coverLetter, setCoverLetter] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [applying, setApplying] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const data = await jobService.getJob(id);
      setJob(data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Job not found."), "error");
      navigate("/jobs");
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setApplying(true);
    try {
      const fd = new FormData();
      fd.append("job", job.id);
      fd.append("cover_letter", coverLetter);
      if (resumeFile) {
        fd.append("resume", resumeFile);
      }
      await applicationService.apply(fd);
      showToast("Application submitted successfully!", "success");
      setJob((prev) => ({ ...prev, has_applied: true }));
      setCoverLetter("");
      setResumeFile(null);
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setApplying(false);
    }
  };

  const handleToggleSave = async () => {
    if (!isAuthenticated || user.role !== "job_seeker") {
      showToast("Sign in as a job seeker to save jobs.", "info");
      return;
    }
    try {
      if (job.is_saved) {
        await jobService.unsaveJobByJobId(job.id);
        showToast("Removed from saved jobs.", "info");
      } else {
        await jobService.saveJob(job.id);
        showToast("Saved to your wishlist!", "success");
      }
      setJob((prev) => ({ ...prev, is_saved: !prev.is_saved }));
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) {
      showToast("Please provide a reason for reporting.", "error");
      return;
    }
    setReporting(true);
    try {
      await jobService.reportJob({
        job: job.id,
        reason: reportReason,
        details: reportDetails,
      });
      showToast("Thank you. Our moderation team has received your report.", "success");
      setShowReportModal(false);
      setReportReason("");
      setReportDetails("");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setReporting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingSpinner label="Loading job details..." />
      </div>
    );
  }

  if (!job) return null;

  const company = job.company_detail || {};

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Jobs
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 font-extrabold text-xl border border-indigo-100">
              {(company.name || "C").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900">{job.title}</h1>
                <StatusBadge status={job.status} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {company.name}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {job.location} {job.is_remote ? "(Remote)" : ""}
                </span>
                {job.application_deadline && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    Apply by {job.application_deadline}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(!user || user.role === "job_seeker") && (
              <button
                type="button"
                onClick={handleToggleSave}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  job.is_saved
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Bookmark className={`h-4 w-4 ${job.is_saved ? "fill-current" : ""}`} />
                {job.is_saved ? "Saved" : "Save Job"}
              </button>
            )}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                title="Report inappropriate job"
              >
                <Flag className="h-4 w-4" />
                Report
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 border-y border-slate-100 py-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Employment Type</p>
            <p className="font-semibold text-slate-900 capitalize inline-flex items-center gap-1 mt-0.5">
              <Briefcase className="h-3.5 w-3.5 text-indigo-500" />
              {job.employment_type?.replace("_", " ")}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Experience</p>
            <p className="font-semibold text-slate-900 capitalize mt-0.5">
              {job.experience_level}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Compensation</p>
            <p className="font-semibold text-emerald-700 inline-flex items-center gap-1 mt-0.5">
              <DollarSign className="h-3.5 w-3.5" />
              {job.salary_min || job.salary_max
                ? `${job.salary_currency} ${(job.salary_min || 0).toLocaleString()} - ${(job.salary_max || 0).toLocaleString()}`
                : "Competitive"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Openings</p>
            <p className="font-semibold text-slate-900 inline-flex items-center gap-1 mt-0.5">
              <Users className="h-3.5 w-3.5 text-indigo-500" />
              {job.vacancies} {job.vacancies === 1 ? "Vacancy" : "Vacancies"}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Job Description</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                {job.description}
              </p>
            </div>
            {job.responsibilities && (
              <div>
                <h2 className="text-lg font-bold text-slate-900">Responsibilities</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                  {job.responsibilities}
                </p>
              </div>
            )}
            {job.requirements && (
              <div>
                <h2 className="text-lg font-bold text-slate-900">Requirements</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                  {job.requirements}
                </p>
              </div>
            )}
            {Array.isArray(job.skills_required) && job.skills_required.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-slate-900">Required Skills</h2>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {job.skills_required.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Application Sidebar */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-base font-bold text-slate-900">Apply for this Role</h3>

              {!job.is_accepting_applications ? (
                <p className="mt-3 text-sm text-rose-600 font-medium">
                  This vacancy is closed or past its deadline and is no longer accepting applications.
                </p>
              ) : !isAuthenticated ? (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-slate-600">
                    Sign in with a Job Seeker account to submit your application.
                  </p>
                  <Link
                    to="/login"
                    className="block w-full rounded-xl bg-indigo-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Sign In to Apply
                  </Link>
                </div>
              ) : user.role !== "job_seeker" ? (
                <p className="mt-3 text-sm text-slate-600">
                  Recruiter and Administrator accounts cannot apply to job listings.
                </p>
              ) : job.has_applied ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  You have already applied to this position.
                </div>
              ) : (
                <form onSubmit={handleApply} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Cover Letter / Pitch
                    </label>
                    <textarea
                      rows={4}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Highlight why you're a strong fit..."
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Resume (Optional — uses your profile resume if omitted)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                      className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={applying}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    {applying ? "Submitting..." : "Submit Application"}
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">About {company.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {company.industry} &bull; {company.company_size}
              </p>
              {company.description && (
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{company.description}</p>
              )}
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Visit Company Website &rarr;
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Report Job Posting</h3>
            <p className="mt-1 text-xs text-slate-500">
              Let our admin team know if this posting violates platform guidelines.
            </p>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Reason</label>
                <input
                  type="text"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g. Misleading salary, spam, scam"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Details</label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Additional context..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reporting}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {reporting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
