import api from "./api";

export const authService = {
  register: (payload) => api.post("/auth/register/", payload).then((r) => r.data),
  login: (payload) => api.post("/auth/login/", payload).then((r) => r.data),
  logout: (refresh) => api.post("/auth/logout/", { refresh }).then((r) => r.data),
  getMe: () => api.get("/auth/me/").then((r) => r.data),
  submitContact: (payload) => api.post("/auth/contact/", payload).then((r) => r.data),
};

export const jobService = {
  listJobs: (params) => api.get("/jobs/", { params }).then((r) => r.data),
  getJob: (id) => api.get(`/jobs/${id}/`).then((r) => r.data),
  createJob: (payload) => api.post("/jobs/", payload).then((r) => r.data),
  updateJob: (id, payload) => api.patch(`/jobs/${id}/`, payload).then((r) => r.data),
  deleteJob: (id) => api.delete(`/jobs/${id}/`),
  getMyJobs: (params) => api.get("/jobs/my-jobs/", { params }).then((r) => r.data),
  getRecommendedJobs: () => api.get("/jobs/recommended/").then((r) => r.data),
  reportJob: (payload) => api.post("/jobs/report/", payload).then((r) => r.data),
  listSavedJobs: () => api.get("/saved-jobs/").then((r) => r.data),
  saveJob: (jobId) => api.post("/saved-jobs/", { job: jobId }).then((r) => r.data),
  unsaveJobByJobId: (jobId) => api.delete(`/saved-jobs/${jobId}/?by_job=true`),
  unsaveJob: (savedId) => api.delete(`/saved-jobs/${savedId}/`),
};

export const applicationService = {
  listApplications: (params) => api.get("/applications/", { params }).then((r) => r.data),
  apply: (formData) =>
    api
      .post("/applications/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/applications/${id}/status/`, payload).then((r) => r.data),
  withdraw: (id) => api.patch(`/applications/${id}/withdraw/`).then((r) => r.data),
  downloadResumeBlob: (id) =>
    api.get(`/applications/${id}/resume/`, { responseType: "blob" }).then((r) => r),
};

export const profileService = {
  getSeekerProfile: () => api.get("/profile/").then((r) => r.data),
  updateSeekerProfile: (payload) => api.put("/profile/", payload).then((r) => r.data),
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append("resume", file);
    return api
      .post("/profile/resume/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  getRecruiterProfile: () => api.get("/recruiters/profile/").then((r) => r.data),
  updateRecruiterProfile: (payload) => api.put("/recruiters/profile/", payload).then((r) => r.data),
  getRecruiterAnalytics: () => api.get("/recruiters/analytics/").then((r) => r.data),
  listCompanies: () => api.get("/companies/").then((r) => r.data),
  createCompany: (payload) => api.post("/companies/", payload).then((r) => r.data),
  updateCompany: (id, payload) => api.patch(`/companies/${id}/`, payload).then((r) => r.data),
};

export const notificationService = {
  list: () => api.get("/notifications/").then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read/`).then((r) => r.data),
  markAllRead: () => api.patch("/notifications/read-all/").then((r) => r.data),
};

export const adminService = {
  getStats: () => api.get("/admin-panel/stats/").then((r) => r.data),
  listUsers: (params) => api.get("/admin-panel/users/", { params }).then((r) => r.data),
  toggleUserActive: (id) => api.patch(`/admin-panel/users/${id}/toggle-active/`).then((r) => r.data),
  listRecruiters: (params) => api.get("/admin-panel/recruiters/", { params }).then((r) => r.data),
  decideRecruiter: (id, decision, reason = "") =>
    api.patch(`/admin-panel/recruiters/${id}/decision/`, { decision, reason }).then((r) => r.data),
  listJobs: (params) => api.get("/admin-panel/jobs/", { params }).then((r) => r.data),
  moderateJob: (id, action) => api.patch(`/admin-panel/jobs/${id}/moderate/`, { action }).then((r) => r.data),
  listReports: (params) => api.get("/admin-panel/reports/", { params }).then((r) => r.data),
  updateReport: (id, payload) => api.patch(`/admin-panel/reports/${id}/`, payload).then((r) => r.data),
};
