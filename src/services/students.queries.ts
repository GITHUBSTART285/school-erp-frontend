import { cacheLife, cacheTag } from "next/cache";
import { queryStudents, type StudentPage, type StudentQuery } from "./students.service";

export async function getStudents(query: StudentQuery): Promise<StudentPage> {
  "use cache";
  cacheTag("students");
  cacheLife("minutes");
  return queryStudents(query);
}