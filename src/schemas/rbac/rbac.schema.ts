import { z } from "zod";
import { ROLE_IDS } from "@/constants/rbac";

export const roleIdSchema = z.enum(ROLE_IDS, {
  message: "Select a valid role.",
});

/**
 * Enforces the approved single-role-per-user policy:
 * each user must have exactly one assigned role.
 */
export const userRolesSchema = z
  .array(roleIdSchema)
  .length(1, "Select exactly one role.");

export const branchRefSchema = z.object({
  id: z.string().trim().min(1, "Branch ID is required."),
  name: z.string().trim().min(1, "Branch name is required."),
  regionId: z.string().trim().min(1).optional(),
});

export type RoleIdInput = z.infer<typeof roleIdSchema>;
export type UserRolesInput = z.infer<typeof userRolesSchema>;
