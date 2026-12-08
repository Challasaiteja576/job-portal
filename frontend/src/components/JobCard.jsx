import { Bookmark, Briefcase, Building2, Clock, DollarSign, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

const TYPE_LABELS = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  remote: "Remote",
};

const LEVEL_LABELS = {
  entry: "Entry Level",
  mid: "Mid Level",
  senior: "Senior",
  lead: "Lead",
};

export default function JobCard({ job, onToggleSave, showSaveButton = true }) {
  const companyName = job.company_detail?.name || "Hiring Company";
  const formatSalary = () => {
    if (!job.salary_min && !job.salary_max) return "Competitive";
    const cur = job.salary_currency || "USD";
    const fmt = (n) => Number(n).toLocaleString();
    if (job.salary_min && job.salary_max) return `${cur} ${fmt(job.salary_min)} - ${fmt(job.salary_max)}`;
    if (job.salary_min) return `From ${cur} ${fmt(job.salary_min)}`;
    return `Up to ${cur} ${fmt(job.salary_max)}`;
  };

  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 font-bold text-lg border border-indigo-100">
            {companyName.charAt(0).toUpperCase()}
          </div>
          <div>
            <Link
              to={`/jobs/${job.id}`}
              className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition line-clamp-1"
            >
              {job.title}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {companyName}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {job.location} {job.is_remote ? "(Remote)" : ""}
              </span>
            </div>
          </div>
        </div>

        {showSaveButton && onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(job)}
            aria-label={job.is_saved ? "Remove from saved jobs" : "Save job"}
            className={`rounded-lg border p-2 transition ${
              job.is_saved
                ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                : "border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${job.is_saved ? "fill-current" : ""}`} />
          </button>
        )}
      </div>

      <p className="mt-3 text-sm text-slate-600 line-clamp-2">{job.description}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
          <Briefcase className="h-3.5 w-3.5 text-slate-500" />
          {TYPE_LABELS[job.employment_type] || job.employment_type}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
          <Clock className="h-3.5 w-3.5 text-slate-500" />
          {LEVEL_LABELS[job.experience_level] || job.experience_level}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
          <DollarSign className="h-3.5 w-3.5" />
          {formatSalary()}
        </span>
      </div>

      {Array.isArray(job.skills_required) && job.skills_required.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills_required.slice(0, 5).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-indigo-50/70 px-2 py-0.5 text-xs font-medium text-indigo-700"
            >
              {skill}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-400">
          Posted {new Date(job.created_at).toLocaleDateString()}
        </span>
        <div className="flex items-center gap-2">
          {job.has_applied && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Applied
            </span>
          )}
          <Link
            to={`/jobs/${job.id}`}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View Details &rarr;
          </Link>
        </div>
      </div>
    </article>
  );
}
