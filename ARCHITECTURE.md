# System Architecture, Database Schema & Development Roadmap

## 1. Complete System Architecture

The **Job Portal and Recruitment Management System (TalentBridge)** follows a decoupled, three-tier client-server architecture:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Client Tier (React.js SPA)                      │
│  React 19 + Vite + Tailwind CSS + React Router DOM + Axios + Context    │
│  - Public Portal (Home, Jobs, Job Details, About, Contact, Auth)        │
│  - Job Seeker Workspace (Profile, Resume, Applications, Saved, Alerts)  │
│  - Recruiter Workspace (Company, Jobs CRUD, Applicants, Analytics)      │
│  - Admin Console (Platform Stats, User/Recruiter Approvals, Moderation) │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS / REST JSON + Multipart (JWT)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Application Tier (Django + DRF API)                   │
│  Python 3.12 + Django 5 + Django REST Framework + SimpleJWT + OpenAPI   │
│  - accounts: Custom User, JWT Auth (Login/Register/Refresh/Blacklist)   │
│  - jobseekers: Seeker Profiles, Skills, Resume Upload & Validation      │
│  - recruiters: Recruiter Profiles, Approval Workflow, Analytics         │
│  - companies: Company Profiles & Verification                           │
│  - jobs: Job Listings, Search/Filter/Sort/Pagination, Saved Jobs        │
│  - applications: Application Lifecycle, Status Transitions, Validation  │
│  - notifications: Event-Driven Status Notifications                     │
│  - moderation/admin APIs: User/Recruiter/Job Moderation & Reports       │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Django ORM (mysqlclient / PyMySQL)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         Data & Storage Tier                             │
│  - MySQL 8.0 Relational Database (Normalized Schema + Indexes)          │
│  - Media Storage (Validated PDF/DOCX Resumes & Company Logos)           │
└─────────────────────────────────────────────────────────────────────────┘
```

### Security & Request Flow
1. **Authentication**: Stateless JWT access tokens (`Authorization: Bearer <token>`) paired with rotating refresh tokens stored/blacklisted via `rest_framework_simplejwt.token_blacklist` on logout.
2. **Authorization**: Custom DRF permission classes (`IsJobSeeker`, `IsRecruiter`, `IsApprovedRecruiter`, `IsAdminUser`, `IsOwnerOrAdmin`) enforce role boundaries and ownership checks at the API layer.
3. **Validation**: Serializer-level validation + model constraints + secure file upload validation (extension whitelist `.pdf`/`.docx`, file size limit 5 MB, magic-byte signature verification, sanitized UUID filenames).
4. **API Documentation**: Auto-generated OpenAPI 3.0 schema, Swagger UI (`/api/docs/`), and ReDoc (`/api/redoc/`) via `drf-spectacular`.

---

## 2. Database Schema & Relationships (MySQL)

### Entity-Relationship Overview
- **User** (`accounts_user`): Custom `AbstractBaseUser` + `PermissionsMixin` with `id`, `email` (unique, indexed), `full_name`, `phone`, `role` (`job_seeker | recruiter | admin`), `is_active`, `is_staff`, `is_verified`, `created_at`, `updated_at`.
- **JobSeekerProfile** (`jobseekers_jobseekerprofile`): `1:1` with `User`. Stores `headline`, `bio`, `location`, `skills` (JSON/text), `experience_years`, `education`, `portfolio_url`, `linkedin_url`, `resume` (FileField), `resume_original_name`, `resume_uploaded_at`, `expected_salary`, `availability_status`, `created_at`, `updated_at`.
- **Company** (`companies_company`): `1:N` created/owned by `User` (or linked to recruiters). Stores `name`, `slug` (unique), `industry`, `website`, `location`, `company_size`, `founded_year`, `description`, `logo`, `approval_status` (`pending | approved | rejected`), `is_verified`, `created_at`, `updated_at`.
- **RecruiterProfile** (`recruiters_recruiterprofile`): `1:1` with `User`, `N:1` with `Company`. Stores `designation`, `department`, `bio`, `approval_status` (`pending | approved | rejected`), `rejection_reason`, `approved_at`, `approved_by` (FK to `User`), `created_at`, `updated_at`.
- **Job** (`jobs_job`): `N:1` with `RecruiterProfile` (or `User` recruiter) and `N:1` with `Company`. Stores `title`, `slug`, `description`, `requirements`, `responsibilities`, `skills_required`, `location`, `is_remote`, `employment_type` (`full_time | part_time | contract | internship | remote`), `experience_level` (`entry | mid | senior | lead`), `salary_min`, `salary_max`, `salary_currency`, `vacancies`, `status` (`active | closed | expired | draft | removed`), `application_deadline`, `views_count`, `created_at`, `updated_at`. Indexed on `(status, created_at)`, `employment_type`, `experience_level`, `location`.
- **JobApplication** (`applications_jobapplication`): `N:1` with `Job` and `N:1` with `User` (job seeker). Unique constraint on `(job, applicant)`. Stores `cover_letter`, `resume_snapshot` (FileField copy/reference), `status` (`applied | under_review | shortlisted | interview_scheduled | offered | rejected | withdrawn`), `recruiter_notes`, `reviewed_at`, `created_at`, `updated_at`.
- **SavedJob** (`jobs_savedjob`): `N:1` with `Job` and `N:1` with `User` (job seeker). Unique constraint on `(job, user)`. Stores `created_at`.
- **Notification** (`notifications_notification`): `N:1` with `User` (recipient). Stores `title`, `message`, `notification_type` (`application_status | new_application | account_status | system`), `related_object_id`, `is_read`, `created_at`.
- **JobReport** (`jobs_jobreport`): `N:1` with `Job` and `N:1` with `User` (reporter). Unique constraint on `(job, reporter)`. Stores `reason`, `details`, `status` (`pending | reviewed | resolved | dismissed`), `admin_notes`, `created_at`, `updated_at`.

---

## 3. Project Folder Structure

```text
job-portal/
├── backend/
│   ├── config/               # Django settings, urls, wsgi, asgi, permissions, exceptions
│   ├── accounts/             # Custom User model, JWT auth, Admin user/platform endpoints
│   ├── jobseekers/           # JobSeekerProfile, resume upload/validation, recommendations
│   ├── recruiters/           # RecruiterProfile, approval workflow, analytics
│   ├── companies/            # Company CRUD & verification
│   ├── jobs/                 # Job CRUD, filtering/search, SavedJob, JobReport
│   ├── applications/         # JobApplication lifecycle, status transitions
│   ├── notifications/        # User notifications & read tracking
│   ├── manage.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/       # Navbar, Footer, JobCard, Badges, Pagination, Toast, ProtectedRoute
│   │   ├── context/          # AuthContext, ToastContext
│   │   ├── hooks/            # useDebounce, useAuth
│   │   ├── layouts/          # PublicLayout, DashboardLayout
│   │   ├── pages/            # Public, Auth, JobSeeker, Recruiter, Admin pages
│   │   ├── services/         # api.js (Axios + JWT refresh), authService, jobService, etc.
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── Dockerfile
│   └── nginx.conf
├── docs/
│   └── postman_collection.json
├── docker-compose.yml
├── Dockerfile
├── .gitignore
├── ARCHITECTURE.md
└── README.md
```

---

## 4. Phased Development Roadmap

1. **Phase 1 — Architecture & Design**: System architecture, ER schema, folder layout, and roadmap.
2. **Phase 2 — Backend Foundation & Models**: Django project, MySQL/env config, custom User, and normalized ORM models + migrations + model tests.
3. **Phase 3 — Authentication, Security & Profiles**: JWT auth (register, login, refresh, logout blacklist), role permissions, Seeker/Recruiter/Company profiles, secure resume upload + tests.
4. **Phase 4 — Core Recruitment APIs**: Jobs search/filter/CRUD, Applications workflow, Saved Jobs, Notifications, Recruiter Analytics, Admin Moderation & Stats, Swagger/OpenAPI + comprehensive API tests.
5. **Phase 5 — React Frontend Foundation & Public Portal**: Vite + Tailwind + Router + Axios JWT client + Home, About, Contact, Jobs, Job Details, Login, Register.
6. **Phase 6 — Role Dashboards & Frontend Tests**: Job Seeker, Recruiter, and Admin dashboards with analytics, moderation, form validation, and Vitest tests.
7. **Phase 7 — Docker, Postman & Documentation**: Multi-container Docker Compose (MySQL 8, Django, React/Nginx), Postman collection, comprehensive `README.md`, and end-to-end verification.
