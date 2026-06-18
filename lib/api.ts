import axios from "axios";

const AUTH_USER_KEY = "rentease.auth.user";
const AUTH_TOKEN_KEY = "rentease.auth.token";
const LEGACY_USER_KEY = "user";
const LEGACY_TOKEN_KEY = "token";

const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

// Attach stored token to every request
api.interceptors.request.use((config) => {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem(AUTH_TOKEN_KEY)
      : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 redirect
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
      window.location.href = "/auth/login";
    }
    return Promise.reject(error);
  }
);

export default api;
