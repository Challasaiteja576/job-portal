const STATUS_MAP = {
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  offered: { label: "Offered", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  resolved: { label: "Resolved", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  shortlisted: { label: "Shortlisted", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  interview_scheduled: { label: "Interview Scheduled", cls: "bg-violet-50 text-violet-700 border-violet-200" },
  under_review: { label: "Under Review", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  applied: { label: "Applied", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  pending: { label: "Pending", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  draft: { label: "Draft", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  closed: { label: "Closed", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  expired: { label: "Expired", cls: "bg-orange-50 text-orange-700 border-orange-200" },
  withdrawn: { label: "Withdrawn", cls: "bg-slate-100 text-slate-500 border-slate-200" },
  rejected: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  removed: { label: "Removed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  dismissed: { label: "Dismissed", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export default function StatusBadge({ status }) {
  const entry = STATUS_MAP[status] || {
    label: status?.replace(/_/g, " ") || "Unknown",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${entry.cls}`}
    >
      {entry.label}
    </span>
  );
}
