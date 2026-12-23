
/**
 * Standard API response structure.
 * Proposed contract for the future Spring Boot backend.
 */

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp?: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errorCode?: string;
  validationErrors?: Record<string, string[]>;
  timestamp?: string;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: "ASC" | "DESC";
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiListParams extends PaginationParams {
  search?: string;
}
