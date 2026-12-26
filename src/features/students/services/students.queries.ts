import { cacheLife, cacheTag } from "next/cache";
import type { Student, StudentBranch } from "@/features/students/types/student.types";
import {
  getParentsList as fetchParentsList,
  getStudentById as findStudentById,
  getStudentRegisters as fetchStudentRegisters,
  queryStudents,
  type ParentSummary,
  type StudentPage,
  type StudentQuery,
  type StudentRegisterRow,
} from "./students.service";

export async function getStudents(query: StudentQuery): Promise<StudentPage> {
  "use cache";
  cacheTag("students");
  cacheLife("minutes");
  return queryStudents(query);
}

export async function getStudentById(id: string): Promise<Student | null> {
  "use cache";
  cacheTag("students");
  cacheLife("minutes");
  return findStudentById(id);
}

export async function getParentsList(): Promise<ParentSummary[]> {
  "use cache";
  cacheTag("students");
  cacheLife("minutes");
  return fetchParentsList();
}

export async function getStudentRegisters(
  branch?: StudentBranch,
): Promise<StudentRegisterRow[]> {
  "use cache";
  cacheTag("students");
  cacheLife("minutes");
  return fetchStudentRegisters(branch);
}