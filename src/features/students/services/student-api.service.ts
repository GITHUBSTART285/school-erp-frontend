
import { apiClient } from "@/services/api/client/apiClient";
import { STUDENT_ENDPOINTS } from "@/services/api/endpoints/students";

import type {
  ApiResponse,
  PaginatedResponse,
} from "@/types/api";

import type {
  Student,
  StudentInput,
} from "@/features/students/types/student.types";

export interface StudentQuery {
  q?: string;
  className?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: "ASC" | "DESC";
}

export const studentApiService = {
  getAll(
    query?: StudentQuery
  ): Promise<ApiResponse<PaginatedResponse<Student>>> {
    const { q, ...filters } = query ?? {};

    return apiClient.get<ApiResponse<PaginatedResponse<Student>>>(
      STUDENT_ENDPOINTS.LIST,
      {
        params: {
          ...filters,
          ...(q?.trim() ? { search: q.trim() } : {}),
        },
      }
    );
  },

  getById(
    id: string
  ): Promise<ApiResponse<Student>> {
    return apiClient.get<ApiResponse<Student>>(
      STUDENT_ENDPOINTS.DETAILS(id)
    );
  },

  create(
    data: StudentInput
  ): Promise<ApiResponse<Student>> {
    return apiClient.post<ApiResponse<Student>>(
      STUDENT_ENDPOINTS.CREATE,
      data
    );
  },

  update(
    id: string,
    data: StudentInput
  ): Promise<ApiResponse<Student>> {
    return apiClient.put<ApiResponse<Student>>(
      STUDENT_ENDPOINTS.UPDATE(id),
      data
    );
  },

  delete(
    id: string
  ): Promise<ApiResponse<null>> {
    return apiClient.delete<ApiResponse<null>>(
      STUDENT_ENDPOINTS.DELETE(id)
    );
  },
};
