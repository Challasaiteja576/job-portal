import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Bookmark,
  Briefcase,
  CheckCheck,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import JobCard from "../components/JobCard";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../services/api";
import {
  applicationService,
  jobService,
  notificationService,
  profileService,
} from "../services/portalService";

export default function JobSeekerDashboard() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    headline: "",
    bio: "",
    location: "",
    skillsText: "",
    experience_years: 0,
    education: "",
    portfolio_url: "",
    linkedin_url: "",
    expected_salary: "",
    availability_status: "immediate",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [profData, appsData, savedData, recData, notifData] = await Promise.all([
        profileService.getSeekerProfile(),
        applicationService.listApplications({ page_size: 50 }),
        jobService.listSavedJobs(),
        jobService.getRecommendedJobs(),
        notificationService.list(),
      ]);

      setProfile(profData);
      setProfileForm({
        full_name: profData.full_name || "",
        phone: profData.phone || "",
        headline: profData.headline || "",
        bio: profData.bio || "",
        location: profData.location || "",
        skillsText: Array.isArray(profData.skills) ? profData.skills.join(", ") : "",
        experience_years: profData.experience_years || 0,
        education: profData.education || "",
        portfolio_url: profData.portfolio_url || "",
        linkedin_url: profData.linkedin_url || "",
        expected_salary: profData.expected_salary ?? "",
        availability_status: profData.availability_status || "immediate",
      });
      setApplications(appsData.results || []);
      setSavedJobs(savedData.results || []);
      setRecommended(Array.isArray(recData) ? recData : []);
      setNotifications(notifData.results || []);
      setUnreadCount(notifData.unread_count || 0);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load dashboard data."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = {
        full_name: profileForm.full_name,
        phone: profileForm.phone,
        headline: profileForm.headline,
        bio: profileForm.bio,
        location: profileForm.location,
        skills: profileForm.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        experience_years: Number(profileForm.experience_years) || 0,
        education: profileForm.education,
        portfolio_url: profileForm.portfolio_url,
        linkedin_url: profileForm.linkedin_url,
        expected_salary: profileForm.expected_salary ? Number(profileForm.expected_salary) : null,
        availability_status: profileForm.availability_status,
      };
      const updated = await profileService.updateSeekerProfile(payload);
      setProfile(updated);
      await refreshUser();
      showToast("Profile updated successfully!", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    try {
      const updated = await profileService.uploadResume(file);
      setProfile(updated);
      showToast("Resume uploaded successfully!", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setUploadingResume(false);
      e.target.value = "";
    }
  };

  const handleWithdraw = async (appId) => {
    try {
      const updated = await applicationService.withdraw(appId);
      setApplications((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      showToast("Application withdrawn.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleRemoveSaved = async (savedId) => {
    try {
      await jobService.unsaveJob(savedId);
      setSavedJobs((prev) => prev.filter((s) => s.id !== savedId));
      showToast("Removed from saved jobs.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleMarkNotificationRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      showToast("All notifications marked as read.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <LoadingSpinner label="Loading your career workspace..." />
      </div>
    );
  }

  const completion = profile?.profile_completion ?? 0;
  const activeCount = applications.filter((a) => !["rejected", "withdrawn"].includes(a.status)).length;
  const shortlistedCount = applications.filter((a) =>
    ["shortlisted", "interview_scheduled", "offered"].includes(a.status)
  ).length;

  const tabs = [
    { id: "overview", label: "Overview", icon: Sparkles },
    { id: "applications", label: `Applications (${applications.length})`, icon: Briefcase },
    { id: "saved", label: `Saved Jobs (${savedJobs.length})`, icon: Bookmark },
    { id: "profile", label: "Profile & Resume", icon: User },
    { id: "notifications", label: `Notifications (${unreadCount})`, icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 sm:p-8 text-white shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
            Job Seeker Workspace
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-indigo-100">
            {profile?.headline || "Complete your headline and upload your resume to stand out."}
          </p>
        </div>
        <Link
          to="/jobs"
          className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50 transition text-center"
        >
          Find New Jobs
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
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

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Profile Completion</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{completion}%</p>
              <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${completion}%` }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Active Applications</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{activeCount}</p>
              <p className="mt-1 text-xs text-slate-500">{applications.length} total submitted</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Shortlisted / Offers</p>
              <p className="mt-2 text-2xl font-extrabold text-emerald-600">{shortlistedCount}</p>
              <p className="mt-1 text-xs text-slate-500">Progressed applications</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Saved Wishlist</p>
              <p className="mt-2 text-2xl font-extrabold text-indigo-600">{savedJobs.length}</p>
              <p className="mt-1 text-xs text-slate-500">{unreadCount} unread alerts</p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Recommended For You</h2>
              <Link to="/jobs" className="text-sm font-semibold text-indigo-600 hover:underline">
                View all jobs
              </Link>
            </div>
            {recommended.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {recommended.map((job) => (
                  <JobCard key={job.id} job={job} showSaveButton={false} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recommendations yet"
                description="Add your skills and preferred location to your profile for personalized job matches."
              />
            )}
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-4">Recent Applications</h2>
            {applications.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
                {applications.slice(0, 5).map((app) => (
                  <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <Link
                        to={`/jobs/${app.job}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {app.job_detail?.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {app.job_detail?.company_name} &bull; Applied{" "}
                        {new Date(app.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="You haven't applied to any jobs yet"
                description="Browse open positions and submit your first application."
              />
            )}
          </div>
        </div>
      )}

      {/* APPLICATIONS TAB */}
      {tab === "applications" && (
        <div className="space-y-4">
          {applications.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Role &amp; Company</th>
                      <th className="px-5 py-3.5">Applied Date</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Recruiter Notes</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <Link
                            to={`/jobs/${app.job}`}
                            className="font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {app.job_detail?.title}
                          </Link>
                          <p className="text-xs text-slate-500">{app.job_detail?.company_name}</p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {new Date(app.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600 max-w-xs">
                          {app.recruiter_notes || "—"}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {app.status !== "withdrawn" && app.status !== "rejected" && (
                            <button
                              type="button"
                              onClick={() => handleWithdraw(app.id)}
                              className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Withdraw
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No applications found"
              description="Once you apply for a job, you can track its real-time status here."
            />
          )}
        </div>
      )}

      {/* SAVED JOBS TAB */}
      {tab === "saved" && (
        <div>
          {savedJobs.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {savedJobs.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex items-start justify-between gap-4"
                >
                  <div>
                    <Link
                      to={`/jobs/${item.job}`}
                      className="text-base font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {item.job_detail?.title}
                    </Link>
                    <p className="text-sm text-slate-600">
                      {item.job_detail?.company_detail?.name} &bull; {item.job_detail?.location}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      Saved {new Date(item.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSaved(item.id)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:text-rose-600"
                    aria-label="Remove saved job"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your saved wishlist is empty"
              description="Bookmark interesting roles while browsing to revisit them later."
            />
          )}
        </div>
      )}

      {/* PROFILE & RESUME TAB */}
      {tab === "profile" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Personal &amp; Career Profile</h2>
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Professional Headline</label>
                <input
                  type="text"
                  value={profileForm.headline}
                  onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })}
                  placeholder="e.g. Senior Full-Stack Python & React Engineer"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Bio / Summary</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Location</label>
                  <input
                    type="text"
                    value={profileForm.location}
                    onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Experience (Years)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={profileForm.experience_years}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, experience_years: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={profileForm.skillsText}
                  onChange={(e) => setProfileForm({ ...profileForm, skillsText: e.target.value })}
                  placeholder="Python, Django, React, MySQL, Docker"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Education</label>
                  <input
                    type="text"
                    value={profileForm.education}
                    onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Expected Salary (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={profileForm.expected_salary}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, expected_salary: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Portfolio URL</label>
                  <input
                    type="url"
                    value={profileForm.portfolio_url}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, portfolio_url: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">LinkedIn URL</label>
                  <input
                    type="url"
                    value={profileForm.linkedin_url}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, linkedin_url: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingProfile ? "Saving..." : "Save Profile Changes"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 h-fit space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Resume (PDF / DOCX)</h2>
            <p className="text-xs text-slate-500">
              Upload up to 5 MB. Your default resume is attached automatically when applying.
            </p>
            {profile?.resume_original_name ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3">
                <FileText className="h-6 w-6 text-emerald-600 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-emerald-900 truncate">
                    {profile.resume_original_name}
                  </p>
                  <p className="text-xs text-emerald-700">
                    Uploaded {new Date(profile.resume_uploaded_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                No resume uploaded yet.
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100">
              <Upload className="h-4 w-4" />
              {uploadingResume ? "Uploading..." : "Upload / Replace Resume"}
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={handleResumeUpload}
                className="hidden"
                disabled={uploadingResume}
              />
            </label>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === "notifications" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <CheckCheck className="h-4 w-4 text-indigo-600" />
                Mark All Read
              </button>
            )}
          </div>
          {notifications.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`flex items-start justify-between gap-4 p-4 ${
                    notif.is_read ? "bg-white" : "bg-indigo-50/40"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{notif.title}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{notif.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(notif.created_at).toLocaleString()}
                    </p>
                  </div>
                  {!notif.is_read && (
                    <button
                      type="button"
                      onClick={() => handleMarkNotificationRead(notif.id)}
                      className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Bell}
              title="You're all caught up"
              description="Status updates from recruiters will appear here."
            />
          )}
        </div>
      )}
    </div>
  );
}
