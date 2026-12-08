import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/login/") &&
      !originalRequest.url?.includes("/auth/refresh/")
    ) {
      const refreshToken = localStorage.getItem("refresh_token");
      if (!refreshToken) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user");
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: refreshToken,
        });
        const newAccess = res.data.access;
        localStorage.setItem("access_token", newAccess);
        if (res.data.refresh) {
          localStorage.setItem("refresh_token", res.data.refresh);
        }
        api.defaults.headers.common.Authorization = `Bearer ${newAccess}`;
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const extractErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  if (!error?.response) {
    return "Cannot connect to the backend server. Ensure Django is running on port 8000.";
  }
  const data = error.response.data;
  if (error.response.status >= 500 && (!data || typeof data === "string")) {
    return "Backend API server is unreachable or returned an error. Ensure Django is running on port 8000.";
  }
  if (!data) return error?.message || fallback;
  if (data.errors && typeof data.errors === "object") {
    const firstKey = Object.keys(data.errors)[0];
    const firstVal = data.errors[firstKey];
    if (Array.isArray(firstVal) && firstVal.length > 0) {
      return `${firstKey === "non_field_errors" ? "" : `${firstKey}: `}${firstVal[0]}`;
    }
    if (typeof firstVal === "string") return firstVal;
  }
  if (data.detail) return data.detail;
  return fallback;
};

export const extractFieldErrors = (error) => {
  const errors = error?.response?.data?.errors;
  if (!errors || typeof errors !== "object") return {};
  const mapped = {};
  for (const [key, val] of Object.entries(errors)) {
    if (key === "non_field_errors") continue;
    mapped[key] = Array.isArray(val) ? val[0] : String(val);
  }
  return mapped;
};

export default api;
