# TalentBridge — Job Portal & Recruitment Management System

A full-stack, production-ready **Job Portal and Recruitment Management System** built with **Django**, **Django REST Framework**, **MySQL**, and **React.js (Vite + Tailwind CSS)**. It connects job seekers, recruiters, and platform administrators through role-based access control, JWT authentication with token blacklisting, resume validation, real-time notifications, recruitment analytics, and admin moderation.

---

## Key Features

### Job Seekers
- Register, log in, refresh JWT sessions, and securely log out (refresh token blacklisting).
- Manage personal career profiles with automatic **profile completion percentage** tracking.
- Upload and download **PDF / DOCX resumes** with file extension, size (max 5 MB), and magic-byte signature validation.
- Browse, search, filter, and sort jobs by title, company, skills, location, salary range, employment type, and experience level.
- Save jobs to a personal wishlist, apply with custom or profile resumes, withdraw applications, and receive notifications on status updates.
- Personalized job recommendations matched to profile skills and location.

### Recruiters
- Register with company details (pending administrator verification).
- Manage company branding and profile information.
- Create, edit, close, and delete job vacancies once approved by an administrator.
- Review applicants, view cover letters, download candidate resumes securely, and update statuses (`applied`, `under_review`, `shortlisted`, `interview_scheduled`, `offered`, `rejected`) with automatic candidate notifications.
- Track recruitment analytics: total/active/closed/expired jobs, views, funnel counts, and top-performing vacancies.

### Administrators
- View platform-wide KPI statistics (users, job seekers, recruiters, companies, jobs, applications, open reports).
- Approve or reject recruiter and company accounts (with notification dispatch).
- Suspend or reactivate user accounts.
- Moderate inappropriate job listings and resolve or dismiss user-submitted job reports.

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router DOM v6, Axios (with automatic JWT refresh interceptor), Lucide Icons, Vitest + React Testing Library.
- **Backend:** Python 3.12, Django 5.1, Django REST Framework, SimpleJWT (with token blacklist), `django-filter`, `django-cors-headers`, `drf-spectacular` (OpenAPI 3.0 / Swagger / ReDoc), Pillow, Gunicorn, WhiteNoise.
- **Database:** MySQL 8.0 (`PyMySQL`), with optional `USE_SQLITE=True` toggle for quick local testing without a running MySQL server.
- **DevOps & Tooling:** Docker, Docker Compose, Nginx, Postman collection, Swagger UI.

---

## Architecture Overview

See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete system diagram, security request flow, and phased roadmap.

- **Client Tier (`frontend/`)**: Single-Page Application served via Vite in development and Nginx in Docker production (with `/api/` and `/media/` reverse proxying).
- **Application Tier (`backend/`)**: Modular Django apps (`accounts`, `companies`, `jobseekers`, `recruiters`, `jobs`, `applications`, `notifications`) exposing REST endpoints documented at `/api/docs/`.
- **Data Tier**: Normalized MySQL 8.0 relational database with foreign keys, one-to-one profiles, unique constraints, and composite indexes.

---

## Database Models

| Model | App | Key Relationships & Constraints |
|---|---|---|
| `User` | `accounts` | Custom `AbstractBaseUser` (`email` unique, `role`: `job_seeker \| recruiter \| admin`) |
| `ContactMessage` | `accounts` | Public contact form submissions |
| `JobSeekerProfile` | `jobseekers` | `1:1` with `User`, JSON `skills`, validated PDF/DOCX `resume`, `profile_completion` |
| `Company` | `companies` | `N:1` owner (`User`), unique `slug`, `approval_status`, `is_verified` |
| `RecruiterProfile` | `recruiters` | `1:1` with `User`, `N:1` with `Company`, `approval_status`, `approved_by` |
| `Job` | `jobs` | `N:1` with `RecruiterProfile` & `Company`, indexed `(status, created_at)` |
| `SavedJob` | `jobs` | `N:1` with `User` & `Job`, unique constraint `(user, job)` |
| `JobReport` | `jobs` | `N:1` with `Job` & `User`, unique constraint `(job, reporter)` |
| `JobApplication` | `applications` | `N:1` with `Job` & `User`, unique constraint `(job, applicant)`, status workflow |
| `Notification` | `notifications` | `N:1` with `User` (`recipient`), indexed `(recipient, is_read)` |

---

## API Endpoints

Interactive documentation is available once the backend is running:
- **Swagger UI:** `http://localhost:8000/api/docs/`
- **ReDoc:** `http://localhost:8000/api/redoc/`
- **OpenAPI Schema:** `http://localhost:8000/api/schema/`
- **Postman Collection:** [docs/postman_collection.json](docs/postman_collection.json)

| Module | Endpoint | Methods | Access |
|---|---|---|---|
| Auth | `/api/auth/register/`, `/api/auth/login/`, `/api/auth/refresh/` | `POST` | Public |
| Auth | `/api/auth/logout/`, `/api/auth/me/`, `/api/auth/change-password/` | `POST`, `GET`, `PUT` | Authenticated |
| Contact | `/api/auth/contact/` | `POST` | Public |
| Seeker Profile | `/api/profile/`, `/api/profile/resume/`, `/api/profile/resume/download/` | `GET`, `PUT`, `POST`, `DELETE` | Job Seeker |
| Recruiter | `/api/recruiters/profile/`, `/api/recruiters/analytics/` | `GET`, `PUT` | Recruiter |
| Companies | `/api/companies/`, `/api/companies/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Public read / Owner write |
| Jobs | `/api/jobs/`, `/api/jobs/{id}/` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Public read / Approved Recruiter |
| Jobs Extra | `/api/jobs/my-jobs/`, `/api/jobs/recommended/`, `/api/jobs/report/` | `GET`, `POST` | Role-scoped |
| Saved Jobs | `/api/saved-jobs/`, `/api/saved-jobs/{id}/` | `GET`, `POST`, `DELETE` | Job Seeker |
| Applications | `/api/applications/`, `/api/applications/{id}/`, `/api/applications/{id}/status/`, `/api/applications/{id}/withdraw/`, `/api/applications/{id}/resume/` | `GET`, `POST`, `PATCH` | Role-scoped |
| Notifications | `/api/notifications/`, `/api/notifications/{id}/read/`, `/api/notifications/read-all/` | `GET`, `PATCH` | Authenticated |
| Admin Panel | `/api/admin-panel/stats/`, `/users/`, `/recruiters/{id}/decision/`, `/jobs/{id}/moderate/`, `/reports/` | `GET`, `PATCH` | Administrator |

---

## Environment Variable Configuration

Copy `backend/.env.example` to `backend/.env`:

```env
DJANGO_SECRET_KEY=change-this-to-a-strong-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,backend

DB_ENGINE=mysql
DB_NAME=job_portal_db
DB_USER=job_portal_user
DB_PASSWORD=job_portal_password
DB_HOST=localhost
DB_PORT=3306

# Set USE_SQLITE=True only for local dev/testing without a MySQL server
USE_SQLITE=False

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
ACCESS_TOKEN_LIFETIME_MINUTES=60
REFRESH_TOKEN_LIFETIME_DAYS=7
```

---

## Local Development Setup

### 1. Backend Setup (Python 3.12+)

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your MySQL credentials (or set USE_SQLITE=True for quick local testing)

python manage.py migrate
python manage.py seed_data
python manage.py runserver
```

Run backend tests:
```bash
python manage.py test
```

### 2. Frontend Setup (Node.js 20+)

```bash
cd frontend
npm install
npm run dev
```

The React app runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000`.

Run frontend tests & production build:
```bash
npm test
npm run build
```

### Demo Credentials (created by `python manage.py seed_data`)
- **Job Seeker:** `seeker@talentbridge.dev` / `SeekerPass123!`
- **Recruiter (Approved):** `recruiter@nexatech.dev` / `RecruiterPass123!`
- **Administrator:** `admin@talentbridge.dev` / `AdminPass123!`

---

## Docker Setup (Recommended for Full Stack + MySQL 8)

Ensure Docker Desktop / Docker Engine is running, then from the project root:

```bash
docker compose up --build -d
```

Services started:
- **MySQL 8.0 (`db`)** on port `3306` with health checks and persistent `mysql_data` volume.
- **Django API (`backend`)** on port `8000` (auto-runs migrations, `collectstatic`, and seeds demo data).
- **React + Nginx (`frontend`)** on port `3000`.

Access the application:
- **Frontend:** `http://localhost:3000`
- **Backend API & Swagger:** `http://localhost:8000/api/docs/`

Stop containers:
```bash
docker compose down
```

---

## Screenshots

> Add screenshots of the Home Page, Job Listings, Job Seeker Dashboard, Recruiter Analytics Console, and Admin Control Center here after capturing from your running instance.

---

## Future Enhancements

- Email verification and password-reset workflows via SMTP / Celery background workers.
- Real-time WebSocket notifications using Django Channels.
- Automated resume parsing and keyword scoring against job descriptions.
- Calendar integration for interview scheduling between recruiters and shortlisted candidates.
