from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import User
from applications.models import JobApplication
from companies.models import Company
from jobs.models import Job, SavedJob
from jobseekers.models import JobSeekerProfile
from notifications.models import Notification
from recruiters.models import RecruiterProfile


class Command(BaseCommand):
    help = "Seed realistic demo users, companies, jobs, applications, and notifications."

    def handle(self, *args, **options):
        admin_user, created = User.objects.get_or_create(
            email="admin@talentbridge.dev",
            defaults={
                "full_name": "Elena Vance (Admin)",
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "is_verified": True,
            },
        )
        if created:
            admin_user.set_password("AdminPass123!")
            admin_user.save()

        recruiter_user, created = User.objects.get_or_create(
            email="recruiter@nexatech.dev",
            defaults={
                "full_name": "Marcus Chen",
                "phone": "+1-415-555-0192",
                "role": User.Role.RECRUITER,
                "is_verified": True,
            },
        )
        if created:
            recruiter_user.set_password("RecruiterPass123!")
            recruiter_user.save()

        company, _ = Company.objects.get_or_create(
            name="NexaTech Solutions",
            defaults={
                "owner": recruiter_user,
                "industry": "Cloud & AI Software",
                "website": "https://nexatech.example.com",
                "location": "San Francisco, CA",
                "company_size": Company.CompanySize.MEDIUM,
                "founded_year": 2019,
                "description": "Building next-generation cloud infrastructure and developer productivity tools.",
                "approval_status": Company.ApprovalStatus.APPROVED,
                "is_verified": True,
            },
        )

        recruiter_profile, _ = RecruiterProfile.objects.get_or_create(
            user=recruiter_user,
            defaults={
                "company": company,
                "designation": "Head of Talent Acquisition",
                "department": "People Operations",
                "approval_status": RecruiterProfile.ApprovalStatus.APPROVED,
                "approved_at": timezone.now(),
                "approved_by": admin_user,
            },
        )

        pending_recruiter, created = User.objects.get_or_create(
            email="pending@orbitlabs.dev",
            defaults={
                "full_name": "Sophia Patel",
                "role": User.Role.RECRUITER,
            },
        )
        if created:
            pending_recruiter.set_password("RecruiterPass123!")
            pending_recruiter.save()
            orbit_co = Company.objects.create(
                owner=pending_recruiter,
                name="Orbit Labs",
                industry="FinTech",
                location="New York, NY",
                approval_status=Company.ApprovalStatus.PENDING,
            )
            RecruiterProfile.objects.create(
                user=pending_recruiter,
                company=orbit_co,
                designation="Technical Recruiter",
                approval_status=RecruiterProfile.ApprovalStatus.PENDING,
            )

        seeker_user, created = User.objects.get_or_create(
            email="seeker@talentbridge.dev",
            defaults={
                "full_name": "Alex Rivera",
                "phone": "+1-646-555-0148",
                "role": User.Role.JOB_SEEKER,
                "is_verified": True,
            },
        )
        if created:
            seeker_user.set_password("SeekerPass123!")
            seeker_user.save()

        JobSeekerProfile.objects.get_or_create(
            user=seeker_user,
            defaults={
                "headline": "Full-Stack Python & React Engineer",
                "bio": "4+ years building scalable Django REST APIs and modern React interfaces.",
                "location": "Remote / New York, NY",
                "skills": ["Python", "Django", "React", "MySQL", "Docker", "REST API"],
                "experience_years": 4,
                "education": "B.S. in Computer Science",
                "portfolio_url": "https://alexrivera.dev",
                "expected_salary": 135000,
            },
        )

        sample_jobs = [
            {
                "title": "Senior Python & Django Backend Engineer",
                "description": "Design and scale high-throughput RESTful microservices with Django, DRF, and MySQL.",
                "requirements": "4+ years Python/Django, strong SQL optimization, JWT & API security.",
                "responsibilities": "Architect backend modules, mentor junior engineers, optimize database queries.",
                "skills_required": ["Python", "Django", "DRF", "MySQL", "Docker"],
                "location": "San Francisco, CA",
                "is_remote": True,
                "employment_type": Job.EmploymentType.FULL_TIME,
                "experience_level": Job.ExperienceLevel.SENIOR,
                "salary_min": 140000,
                "salary_max": 175000,
            },
            {
                "title": "Frontend React.js Developer",
                "description": "Craft responsive, accessible recruitment and analytics dashboards using React 19 and Tailwind CSS.",
                "requirements": "3+ years React, modern hooks, Axios, state management, UI/UX sensitivity.",
                "responsibilities": "Build reusable components, integrate REST endpoints, maintain high test coverage.",
                "skills_required": ["React", "JavaScript", "Tailwind CSS", "Axios"],
                "location": "Remote",
                "is_remote": True,
                "employment_type": Job.EmploymentType.REMOTE,
                "experience_level": Job.ExperienceLevel.MID,
                "salary_min": 110000,
                "salary_max": 140000,
            },
            {
                "title": "DevOps & Cloud Platform Engineer",
                "description": "Own CI/CD pipelines, Docker orchestration, and MySQL high availability infrastructure.",
                "requirements": "Docker, Kubernetes, Linux, AWS/GCP, monitoring & observability.",
                "responsibilities": "Automate deployments, harden production containers, improve reliability.",
                "skills_required": ["Docker", "Kubernetes", "AWS", "Linux"],
                "location": "Austin, TX",
                "is_remote": False,
                "employment_type": Job.EmploymentType.FULL_TIME,
                "experience_level": Job.ExperienceLevel.MID,
                "salary_min": 125000,
                "salary_max": 155000,
            },
            {
                "title": "Software Engineering Intern (Full-Stack)",
                "description": "Join our core product team for a 12-week mentored internship working on real customer features.",
                "requirements": "Currently pursuing CS degree, familiarity with Python or JavaScript.",
                "responsibilities": "Ship frontend and API features alongside senior mentors.",
                "skills_required": ["Python", "React", "Git"],
                "location": "San Francisco, CA",
                "is_remote": False,
                "employment_type": Job.EmploymentType.INTERNSHIP,
                "experience_level": Job.ExperienceLevel.ENTRY,
                "salary_min": 45000,
                "salary_max": 60000,
            },
        ]

        created_jobs = []
        for item in sample_jobs:
            job, _ = Job.objects.get_or_create(
                title=item["title"],
                company=company,
                defaults={
                    **item,
                    "recruiter": recruiter_profile,
                    "application_deadline": timezone.localdate() + timedelta(days=30),
                },
            )
            created_jobs.append(job)

        if created_jobs:
            app, app_created = JobApplication.objects.get_or_create(
                job=created_jobs[0],
                applicant=seeker_user,
                defaults={
                    "cover_letter": "Excited to contribute my Django and MySQL architecture experience to NexaTech.",
                    "status": JobApplication.Status.SHORTLISTED,
                },
            )
            if app_created:
                Notification.objects.create(
                    recipient=seeker_user,
                    title="Application Shortlisted",
                    message=f"Congratulations! Your application for '{created_jobs[0].title}' has been shortlisted.",
                    notification_type=Notification.NotificationType.APPLICATION_STATUS,
                    related_object_id=app.id,
                )
            if len(created_jobs) > 1:
                SavedJob.objects.get_or_create(user=seeker_user, job=created_jobs[1])

        self.stdout.write(self.style.SUCCESS("Seed data created/verified successfully."))
