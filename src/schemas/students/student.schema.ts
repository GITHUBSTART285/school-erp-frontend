import { z } from "zod";

export const CLASS_NAMES = [
  "Nursery",
  "LKG",
  "UKG",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
] as [string, ...string[]];

export const SECTIONS = ["A", "B", "C", "D"] as const;

export const STUDENT_CATEGORIES = ["General", "OBC", "SC", "ST", "EWS"] as const;

export const DEMO_BRANCHES = ["Main Branch", "City Branch"] as const;

export const guardianSchema = z.object({
  id: z.string().trim().min(1, "Guardian ID is required."),

  name: z
    .string()
    .trim()
    .min(2, "Guardian name must be at least 2 characters.")
    .max(80, "Guardian name must be 80 characters or fewer."),

  phone: z
    .string()
    .trim()
    .regex(
      /^[6-9]\d{9}$/,
      "Enter a valid 10-digit Indian mobile number starting with 6-9."
    ),
});

export const studentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Student name must be at least 2 characters.")
    .max(80, "Student name must be 80 characters or fewer."),

  branch: z.enum(DEMO_BRANCHES, {
    message: "Select a branch",
  }),

  className: z.enum(CLASS_NAMES, {
    message: "Select a class",
  }),

  section: z.enum(SECTIONS, {
    message: "Select a section",
  }),

  gender: z.enum(["Male", "Female"], {
    message: "Select gender",
  }),

  category: z.enum(STUDENT_CATEGORIES, {
    message: "Select a category",
  }),

  guardians: z
    .array(guardianSchema)
    .min(1, "Add at least one guardian.")
    .refine(
      (items) => new Set(items.map((g) => g.id)).size === items.length,
      "Guardian IDs must be unique."
    ),

  status: z.enum(["active", "inactive"]),
});

export type Guardian = z.infer<typeof guardianSchema>;
export type StudentCategory = (typeof STUDENT_CATEGORIES)[number];
export type StudentBranch = (typeof DEMO_BRANCHES)[number];
export type StudentInput = z.infer<typeof studentSchema>;

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
] as const;

const MIME_TO_EXTENSIONS: Record<(typeof ALLOWED_DOCUMENT_MIME_TYPES)[number], readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

function isAllowedDocumentFile(fileName: string, fileType: string): boolean {
  const ext = getFileExtension(fileName.trim());
  const allowedExts = MIME_TO_EXTENSIONS[fileType as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]];
  return Boolean(allowedExts && allowedExts.includes(ext));
}

function hasAsciiControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function isSafeDocumentFileName(fileName: string): boolean {
  if (hasAsciiControlChars(fileName)) return false;
  const trimmed = fileName.trim();
  if (!trimmed) return false;
  return (
    !trimmed.includes("/") &&
    !trimmed.includes("\\") &&
    !trimmed.includes("..")
  );
}

export const studentDocumentNameSchema = z
  .string()
  .trim()
  .min(2, "Document name must be at least 2 characters.")
  .max(80, "Document name must be 80 characters or fewer.");

export const studentDocumentMetaSchema = z
  .object({
    name: studentDocumentNameSchema,
    fileName: z
      .string()
      .refine(
        (value) => !hasAsciiControlChars(value),
        "File name cannot contain control characters.",
      )
      .trim()
      .min(1, "Select a file.")
      .max(255, "File name must be 255 characters or fewer.")
      .refine(
        isSafeDocumentFileName,
        "File name cannot contain slashes or path traversal sequences ('..').",
      ),
    fileType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES, {
      message: "Only PDF, JPG, JPEG, and PNG files are allowed.",
    }),
    fileSize: z
      .number()
      .int()
      .gt(0, "Empty files are not allowed.")
      .max(MAX_DOCUMENT_SIZE_BYTES, "File size must be 5 MB or less."),
  })
  .superRefine((data, ctx) => {
    if (!isAllowedDocumentFile(data.fileName, data.fileType)) {
      ctx.addIssue({
        code: "custom",
        path: ["fileName"],
        message: "File extension and MIME type must match PDF, JPG, JPEG, or PNG.",
      });
    }
  });

export const studentDocumentFormSchema = z.object({
  name: studentDocumentNameSchema,
  file: z
    .custom<File | null>((value) => value instanceof File, {
      message: "Select a PDF, JPG, JPEG, or PNG file.",
    })
    .refine(
      (file): file is File =>
        file instanceof File && isSafeDocumentFileName(file.name),
      "File name cannot be empty or contain slashes, '..', or control characters.",
    )
    .refine(
      (file): file is File =>
        file instanceof File &&
        ALLOWED_DOCUMENT_MIME_TYPES.includes(
          file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number]
        ) &&
        isAllowedDocumentFile(file.name, file.type),
      "Only PDF, JPG, JPEG, and PNG files with matching file type and extension are allowed."
    )
    .refine((file) => file instanceof File && file.size > 0, "Empty files are not allowed.")
    .refine(
      (file) => file instanceof File && file.size <= MAX_DOCUMENT_SIZE_BYTES,
      "File size must be 5 MB or less."
    ),
});

export type StudentDocumentMeta = z.infer<typeof studentDocumentMetaSchema>;
export type StudentDocumentFormValues = z.input<typeof studentDocumentFormSchema>;

export const promoteStudentsSchema = z
  .object({
    branch: z.enum(DEMO_BRANCHES, {
      message: "Select branch",
    }),
    sourceClassName: z.enum(CLASS_NAMES, {
      message: "Select source class",
    }),
    sourceSection: z.enum(SECTIONS, {
      message: "Select source section",
    }),
    targetClassName: z.enum(CLASS_NAMES, {
      message: "Select target class",
    }),
    targetSection: z.enum(SECTIONS, {
      message: "Select target section",
    }),
    studentIds: z
      .array(z.string().trim().min(1))
      .min(1, "Select at least one student to promote.")
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Duplicate students are not allowed."
      ),
  })
  .superRefine((data, ctx) => {
    const sourceIndex = CLASS_NAMES.indexOf(data.sourceClassName);
    if (sourceIndex === -1 || sourceIndex >= CLASS_NAMES.length - 1) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceClassName"],
        message: "Students in the final class cannot be promoted.",
      });
      return;
    }
    const expectedTarget = CLASS_NAMES[sourceIndex + 1];
    if (data.targetClassName !== expectedTarget) {
      ctx.addIssue({
        code: "custom",
        path: ["targetClassName"],
        message: `Target class must be ${expectedTarget}.`,
      });
    }
  });

export type PromoteStudentsInput = z.infer<typeof promoteStudentsSchema>;

export function getTodayIsoDate(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, month - 1, day);
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const withdrawStudentSchema = z.object({
  withdrawnAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid withdrawal date.")
    .refine(isValidCalendarDate, "Select a valid withdrawal date.")
    .refine(
      (value) => value <= getTodayIsoDate(),
      "Withdrawal date cannot be in the future."
    ),
  withdrawalReason: z
    .string()
    .trim()
    .min(5, "Withdrawal reason must be at least 5 characters.")
    .max(200, "Withdrawal reason must be 200 characters or fewer."),
});

export type WithdrawStudentInput = z.infer<typeof withdrawStudentSchema>;

export const transferBranchSchema = z.object({
  targetBranch: z.enum(DEMO_BRANCHES, {
    message: "Select a target branch.",
  }),
  transferredAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid transfer date.")
    .refine(isValidCalendarDate, "Select a valid transfer date.")
    .refine(
      (value) => value <= getTodayIsoDate(),
      "Transfer date cannot be in the future."
    ),
  reason: z
    .string()
    .trim()
    .min(5, "Transfer reason must be at least 5 characters.")
    .max(200, "Transfer reason must be 200 characters or fewer."),
  clearance: z.object({
    fees: z.literal(true, { message: "Confirm Fees clearance." }),
    library: z.literal(true, { message: "Confirm Library clearance." }),
    inventory: z.literal(true, { message: "Confirm Inventory clearance." }),
  }),
});

export type TransferBranchInput = z.infer<typeof transferBranchSchema>;