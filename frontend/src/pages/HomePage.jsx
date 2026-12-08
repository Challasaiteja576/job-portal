import { useEffect, useState } from "react";
import { ArrowRight, Briefcase, Building2, CheckCircle2, Search, ShieldCheck, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import JobCard from "../components/JobCard";
import LoadingSpinner from "../components/LoadingSpinner";
import { jobService } from "../services/portalService";

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [featuredJobs, setFeaturedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    jobService
      .listJobs({ page_size: 6 })
      .then((data) => setFeaturedJobs(data.results || []))
      .catch(() => setFeaturedJobs([]))
      .finally(() => setLoading(false));
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (locationQuery.trim()) params.set("location", locationQuery.trim());
    navigate(`/jobs?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3.5 py-1 text-xs font-semibold text-indigo-200 border border-indigo-400/30">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Recruiters &amp; Real-Time Application Tracking
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Discover your next <span className="text-indigo-400">career milestone</span>
            </h1>
            <p className="mt-5 text-lg text-slate-300 leading-relaxed">
              Connect directly with vetted hiring teams, manage your resume and applications in one
              centralized workspace, and track every step from submission to offer.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 flex flex-col gap-3 rounded-2xl bg-white p-2.5 shadow-xl sm:flex-row sm:items-center max-w-4xl"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Search className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Job title, skill (e.g. Python, React), or company..."
                className="w-full py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <div className="hidden sm:block h-7 w-px bg-slate-200" />
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Briefcase className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="City, state, or Remote..."
                className="w-full py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
            >
              Search Jobs
            </button>
          </form>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 max-w-3xl">
            <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3.5 border border-white/10">
              <Briefcase className="h-5 w-5 text-indigo-400" />
              <div>
                <p className="text-sm font-semibold">Curated Roles</p>
                <p className="text-xs text-slate-300">Engineering, Cloud &amp; Product</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3.5 border border-white/10">
              <Building2 className="h-5 w-5 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold">Approved Companies</p>
                <p className="text-xs text-slate-300">Admin-verified employers</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3.5 border border-white/10">
              <Users className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-sm font-semibold">Instant Alerts</p>
                <p className="text-xs text-slate-300">Live status notifications</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Jobs */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Latest Open Positions</h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore active opportunities from verified hiring teams.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse all jobs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Fetching latest jobs..." />
        ) : featuredJobs.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featuredJobs.map((job) => (
              <JobCard key={job.id} job={job} showSaveButton={false} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active jobs posted yet. Check back soon or register as a recruiter to post one.
          </div>
        )}
      </section>

      {/* Role Value Props */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8">
              <h3 className="text-xl font-bold text-slate-900">For Job Seekers</h3>
              <p className="mt-2 text-sm text-slate-600">
                Build your profile, upload your PDF/DOCX resume, and apply in one click.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Skill-matched job recommendations
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Wishlist &amp; application withdrawal support
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Real-time alerts when shortlisted
                </li>
              </ul>
              <Link
                to="/register"
                className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Create Seeker Profile
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8">
              <h3 className="text-xl font-bold text-slate-900">For Recruiters</h3>
              <p className="mt-2 text-sm text-slate-600">
                Manage company branding, publish roles, and run structured hiring pipelines.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  Applicant resume downloads &amp; review notes
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  Shortlist, interview, offer, or reject workflow
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  Recruitment funnel &amp; job analytics
                </li>
              </ul>
              <Link
                to="/register"
                className="mt-6 inline-block rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Register as Recruiter
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
