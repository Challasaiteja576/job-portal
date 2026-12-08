import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Flag,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../services/api";
import { adminService } from "../services/portalService";

export default function AdminDashboard() {
  const { showToast } = useToast();

  const [tab, setTab] = useState("recruiters");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [recruiters, setRecruiters] = useState([]);
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [reports, setReports] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, recRes, usersRes, jobsRes, repRes] = await Promise.all([
        adminService.getStats(),
        adminService.listRecruiters({ page_size: 50 }),
        adminService.listUsers({ page_size: 50 }),
        adminService.listJobs({ page_size: 50 }),
        adminService.listReports({ page_size: 50 }),
      ]);
      setStats(statsRes);
      setRecruiters(recRes.results || []);
      setUsers(usersRes.results || []);
      setJobs(jobsRes.results || []);
      setReports(repRes.results || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load admin console."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRecruiterDecision = async (recId, decision) => {
    try {
      await adminService.decideRecruiter(recId, decision);
      showToast(`Recruiter ${decision}.`, "success");
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleToggleUser = async (userId) => {
    try {
      const updated = await adminService.toggleUserActive(userId);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      showToast(`User ${updated.is_active ? "activated" : "suspended"}.`, "info");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleModerateJob = async (jobId, action) => {
    try {
      await adminService.moderateJob(jobId, action);
      showToast(`Job ${action}d.`, "success");
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleResolveReport = async (reportId, statusValue, removeJob = false) => {
    try {
      await adminService.updateReport(reportId, {
        status: statusValue,
        remove_job: removeJob,
      });
      showToast("Report updated.", "success");
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <LoadingSpinner label="Loading administrator console..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 to-indigo-950 p-6 sm:p-8 text-white">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
          <ShieldCheck className="h-4 w-4" /> Platform Administration
        </span>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">Admin Control Center</h1>
        <p className="mt-1 text-sm text-slate-300">
          Monitor platform activity, verify recruiter companies, and moderate job postings.
        </p>
      </div>

      {/* Platform KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Users</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats?.total_users || 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Job Seekers</p>
          <p className="mt-2 text-2xl font-extrabold text-indigo-600">
            {stats?.total_job_seekers || 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Recruiters</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {stats?.total_recruiters || 0}
          </p>
          <p className="text-xs text-amber-600">{stats?.pending_recruiters || 0} pending</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Job Postings</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats?.total_jobs || 0}</p>
          <p className="text-xs text-emerald-600">{stats?.active_jobs || 0} active</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Applications</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {stats?.total_applications || 0}
          </p>
          <p className="text-xs text-rose-600">{stats?.pending_reports || 0} open reports</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "recruiters", label: `Recruiter Approvals (${recruiters.length})`, icon: UserCheck },
          { id: "users", label: `All Users (${users.length})`, icon: Users },
          { id: "jobs", label: `Job Moderation (${jobs.length})`, icon: Briefcase },
          { id: "reports", label: `Reported Jobs (${reports.length})`, icon: Flag },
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

      {/* RECRUITERS */}
      {tab === "recruiters" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {recruiters.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Recruiter</th>
                    <th className="px-5 py-3.5">Company</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recruiters.map((rec) => (
                    <tr key={rec.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{rec.full_name}</p>
                        <p className="text-xs text-slate-500">{rec.email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">{rec.company_detail?.name || "—"}</p>
                        <p className="text-xs text-slate-500">{rec.company_detail?.location}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={rec.approval_status} />
                      </td>
                      <td className="px-5 py-4 text-right space-x-2">
                        {rec.approval_status !== "approved" && (
                          <button
                            type="button"
                            onClick={() => handleRecruiterDecision(rec.id, "approved")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {rec.approval_status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => handleRecruiterDecision(rec.id, "rejected")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No recruiter accounts" description="Registered recruiters will appear here." />
          )}
        </div>
      )}

      {/* USERS */}
      {tab === "users" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Account State</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{u.full_name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-4 capitalize text-slate-700">
                      {u.role.replace("_", " ")}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={u.is_active ? "active" : "closed"} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                            u.is_active
                              ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.is_active ? "Suspend" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* JOB MODERATION */}
      {tab === "jobs" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {jobs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Job Title</th>
                    <th className="px-5 py-3.5">Company</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((job) => (
                    <tr key={job.id}>
                      <td className="px-5 py-4 font-semibold text-slate-900">{job.title}</td>
                      <td className="px-5 py-4 text-slate-600">{job.company_detail?.name}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        {job.status !== "removed" ? (
                          <button
                            type="button"
                            onClick={() => handleModerateJob(job.id, "remove")}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Remove Job
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleModerateJob(job.id, "restore")}
                            className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No jobs found" description="Job postings will appear here." />
          )}
        </div>
      )}

      {/* REPORTED JOBS */}
      {tab === "reports" && (
        <div className="space-y-3">
          {reports.length > 0 ? (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{rep.job_title}</h3>
                    <StatusBadge status={rep.status} />
                  </div>
                  <p className="text-sm text-rose-700 font-medium mt-1">Reason: {rep.reason}</p>
                  {rep.details && <p className="text-xs text-slate-600 mt-1">{rep.details}</p>}
                  <p className="text-xs text-slate-400 mt-1">Reported by {rep.reporter_email}</p>
                </div>
                {rep.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep.id, "resolved", true)}
                      className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Remove Job &amp; Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep.id, "dismissed", false)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <EmptyState
              icon={Flag}
              title="No reported jobs"
              description="User-submitted reports on suspicious job listings will appear here."
            />
          )}
        </div>
      )}
    </div>
  );
}
