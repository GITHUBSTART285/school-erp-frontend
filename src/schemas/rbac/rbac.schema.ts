import { z } from "zod";
import { ROLE_IDS } from "@/constants/rbac";

export const roleIdSchema = z.enum(ROLE_IDS, {
  message: "Select a valid role.",
});

/**
 * Validates multi-role assignments without imposing unapproved role hierarchy rules.
 */
export const userRolesSchema = z
  .array(roleIdSchema)
  .min(1, "Assign at least one role.")
  .refine(
    (roles) => new Set(roles).size === roles.length,
    "Duplicate roles are not allowed.",
  );

export const branchRefSchema = z.object({
  id: z.string().trim().min(1, "Branch ID is required."),
  name: z.string().trim().min(1, "Branch name is required."),
  regionId: z.string().trim().min(1).optional(),
});

export type RoleIdInput = z.infer<typeof roleIdSchema>;
export type UserRolesInput = z.infer<typeof userRolesSchema>;
