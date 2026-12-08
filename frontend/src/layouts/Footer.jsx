import { BriefcaseBusiness } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <BriefcaseBusiness className="h-4 w-4" />
              </div>
              <span className="text-base font-extrabold text-slate-900">
                Talent<span className="text-indigo-600">Bridge</span>
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-500">
              A centralized recruitment management platform connecting top engineering and business
              talent with verified employers.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/jobs" className="hover:text-indigo-600">Browse Jobs</Link></li>
              <li><Link to="/register" className="hover:text-indigo-600">Post a Vacancy</Link></li>
              <li><Link to="/about" className="hover:text-indigo-600">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-indigo-600">Contact Support</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Access</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/login" className="hover:text-indigo-600">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-indigo-600">Create Account</Link></li>
              <li><a href="/api/docs/" target="_blank" rel="noreferrer" className="hover:text-indigo-600">API Documentation</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6 text-center text-xs text-slate-400">
          &copy; {new Date().getFullYear()} TalentBridge Job Portal &amp; Recruitment Management System.
        </div>
      </div>
    </footer>
  );
}
