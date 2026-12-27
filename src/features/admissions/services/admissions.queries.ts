import { cacheLife, cacheTag } from "next/cache";
import {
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
