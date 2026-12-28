import { cacheLife, cacheTag } from "next/cache";
import type { AdmissionEnquiry } from "@/types/admissions/admission.types";
import {
  getAdmissionById as findAdmissionById,
  queryAdmissions,
  type AdmissionPage,
  type AdmissionQuery,
} from "./admissions.service";

export async function getAdmissions(
  query: AdmissionQuery,
): Promise<AdmissionPage> {
  "use cache";
  cacheTag("admissions");
  cacheLife("minutes");
  return queryAdmissions(query);
}

export async function getAdmissionById(
  id: string,
): Promise<AdmissionEnquiry | null> {
  "use cache";
  cacheTag("admissions");
  cacheLife("minutes");
  return findAdmissionById(id);
}
