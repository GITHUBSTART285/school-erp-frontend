import { Badge } from "@/components/atoms/badge";
import { cn } from "@/lib/utils";
import type {
  EnquiryStatus,
  EntranceStatus,
} from "@/features/admissions/types/admission.types";

const STATUS_STYLES: Record<EnquiryStatus, string> = {
  New: "bg-info/10 text-info",
  Contacted: "bg-primary/10 text-primary",
  "Interaction scheduled": "bg-warning/10 text-warning",
  "Interaction done": "bg-secondary text-secondary-foreground",
  Confirmed: "bg-success/10 text-success",
  "Not interested": "bg-destructive/10 text-destructive",
};

const ENTRANCE_STYLES: Record<EntranceStatus, string> = {
  "Not required": "bg-muted text-muted-foreground",
  Scheduled: "bg-warning/10 text-warning",
  Passed: "bg-success/10 text-success",
  Failed: "bg-destructive/10 text-destructive",
};

export function AdmissionStatusBadge({ status }: { status?: EnquiryStatus }) {
  const resolved: EnquiryStatus = status ?? "New";
  return (
    <Badge className={cn("whitespace-nowrap font-semibold", STATUS_STYLES[resolved])}>
      {resolved}
    </Badge>
  );
}

export function EntranceStatusBadge({ status }: { status?: EntranceStatus }) {
  const resolved: EntranceStatus = status ?? "Not required";
  return (
    <Badge className={cn("whitespace-nowrap font-semibold", ENTRANCE_STYLES[resolved])}>
      {resolved}
    </Badge>
  );
}
