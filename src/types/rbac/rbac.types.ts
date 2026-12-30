export type RoleId =
  | "SUPER_GROUP_ADMIN"
  | "CITY_REGIONAL_HEAD"
  | "SCHOOL_ADMIN"
  | "PRINCIPAL"
  | "TEACHER"
  | "ACCOUNTANT"
  | "HR_MANAGER"
  | "LIBRARIAN"
  | "TRANSPORT_MANAGER"
  | "FRONT_DESK_GATE_SECURITY"
  | "STUDENT"
  | "PARENT_GUARDIAN";

export type RegistrationScope =
  | "GLOBAL_AUTHORIZED_BRANCHES"
  | "ASSIGNED_REGION"
  | "OWN_BRANCH";

export type RoleMeta = {
  id: RoleId;
  label: string;
  registrationScope?: RegistrationScope;
};

export type PermissionId =
  | "users:register"
  | "students:full_access"
  | "students:manage"
  | "students:view"
  | "students:approve_transfer"
  | "students:clearance"
  | "students:assigned_classes"
  | "students:own_record"
  | "students:linked_child";

export type StudentsDataScope =
  | "ALL_AUTHORIZED_BRANCHES"
  | "ASSIGNED_REGION"
  | "OWN_BRANCH"
  | "ASSIGNED_CLASSES"
  | "OWN_RECORD"
  | "LINKED_CHILD";

export type RolePermissionMap = Readonly<Record<RoleId, readonly PermissionId[]>>;

export type BranchRef = {
  id: string;
  name: string;
  regionId?: string;
};

/**
 * Authenticated user shape expected from the future Spring Boot `/auth/me` endpoint.
 * Supports multiple roles per user and explicit branch/region scope assignments.
 */
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  roles: readonly RoleId[];
  organizationId?: string | null;
  authorizedBranchIds?: readonly string[];
  assignedRegionIds?: readonly string[];
  branchId?: string | null;
  assignedClassIds?: readonly string[];
  studentId?: string | null;
  linkedStudentIds?: readonly string[];
};
