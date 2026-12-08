import { Award, CheckCircle2, Lock, Zap } from "lucide-react";
import { Link } from "react-router-dom";

export default function AboutPage() {
  const pillars = [
    {
      icon: Lock,
      title: "Verified & Secure",
      desc: "Every recruiter account is reviewed by administrators and resumes are validated for format and integrity.",
    },
    {
      icon: Zap,
      title: "Streamlined Hiring",
      desc: "From publishing vacancies to shortlisting and scheduling interviews, recruiters manage the full funnel in one place.",
    },
    {
      icon: Award,
      title: "Transparent Tracking",
      desc: "Job seekers receive instant in-app notifications whenever their application progresses.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-white p-8 sm:p-12 border border-slate-200 shadow-sm">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          About TalentBridge
        </span>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          Modern Recruitment Infrastructure for Teams &amp; Talent
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          TalentBridge is a full-stack Job Portal and Recruitment Management System built with
          Django REST Framework, MySQL, and React. It unifies candidate discovery, resume management,
          application status tracking, recruiter analytics, and platform moderation into one
          cohesive experience.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl bg-slate-50 p-6 border border-slate-100">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl bg-indigo-50 p-6 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-slate-900">Ready to get started?</h4>
              <p className="text-sm text-slate-600">
                Browse open roles or create your recruiter or job seeker account today.
              </p>
            </div>
          </div>
          <Link
            to="/jobs"
            className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Jobs
          </Link>
        </div>
      </div>
    </div>
  );
}
