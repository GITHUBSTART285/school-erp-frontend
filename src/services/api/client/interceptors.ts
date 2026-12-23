
import type {
  AxiosError,
  InternalAxiosRequestConfig,
} from "axios";

import axiosInstance from "./axios";

// Request interceptor
axiosInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Browser eligible HttpOnly cookies automatically attach karega.
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError) => {
    const status = error.response?.status;

    switch (status) {
      case 401:
        // Authentication missing or session expired.
        // Auth flow will handle logout/login redirection.
        break;

      case 403:
        // User is authenticated but lacks permission.
        break;

      case 500:
        // Internal server error.
        break;

      default:
        // Other API or network errors.
        break;
    }

    return Promise.reject(error);
  }
);
