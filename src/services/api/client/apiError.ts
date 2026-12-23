
import axios from "axios";
import type { ApiErrorResponse } from "@/types/api";

export function getApiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return error instanceof Error
      ? error.message
      : "An unexpected error occurred.";
  }

  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return "Request timed out. Please try again.";
  }

  if (!error.response) {
    return "Unable to connect to server. Please check your connection.";
  }

  const { status, data } = error.response;

  if (status === 422 && data.validationErrors) {
    const validationMessages = Object.values(data.validationErrors)
      .flat()
      .filter(Boolean);

    if (validationMessages.length > 0) {
      return validationMessages.join(", ");
    }
  }

  if (data.message?.trim()) {
    return data.message;
  }

  switch (status) {
    case 400:
      return "Invalid request. Please check your information.";

    case 401:
      return "Your session has expired. Please login again.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "This record already exists or conflicts with another record.";

    case 422:
      return "Please correct the validation errors.";

    case 429:
      return "Too many requests. Please try again later.";

    case 500:
      return "Internal server error. Please try again later.";

    case 502:
    case 503:
    case 504:
      return "Server is temporarily unavailable. Please try again later.";

    default:
      return "Something went wrong. Please try again.";
  }
}
