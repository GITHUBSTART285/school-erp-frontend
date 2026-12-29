import type {
  PermissionId,
  RoleId,
  RoleMeta,
  RolePermissionMap,
  StudentsDataScope,
} from "@/types/rbac/rbac.types";

/**
 * All 12 documented roles from the School ERP Technical Documentation v1.1.
 * Role assignment hierarchy rules remain pending approval and are not encoded here.
 */
export const ROLE_IDS = [
  "SUPER_GROUP_ADMIN",
  "CITY_REGIONAL_HEAD",
  "SCHOOL_ADMIN",
  "PRINCIPAL",
  "TEACHER",
  "ACCOUNTANT",
  "HR_MANAGER",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "FRONT_DESK_GATE_SECURITY",
  "STUDENT",
  "PARENT_GUARDIAN",
] as const satisfies readonly RoleId[];

export const ROLES: Readonly<Record<RoleId, RoleMeta>> = {
  SUPER_GROUP_ADMIN: {
    id: "SUPER_GROUP_ADMIN",
    label: "Super / Group Admin",
    registrationScope: "GLOBAL_AUTHORIZED_BRANCHES",
  },
  CITY_REGIONAL_HEAD: {
    id: "CITY_REGIONAL_HEAD",
    label: "City / Regional Head",
  },
  SCHOOL_ADMIN: {
    id: "SCHOOL_ADMIN",
    label: "School Admin",
  },
  PRINCIPAL: {
    id: "PRINCIPAL",
    label: "Principal",
  },
  TEACHER: {
    id: "TEACHER",
    label: "Teacher",
  },
  ACCOUNTANT: {
    id: "ACCOUNTANT",
    label: "Accountant",
  },
  HR_MANAGER: {
    id: "HR_MANAGER",
    label: "HR Manager",
  },
  LIBRARIAN: {
    id: "LIBRARIAN",
    label: "Librarian",
  },
  TRANSPORT_MANAGER: {
    id: "TRANSPORT_MANAGER",
    label: "Transport Manager",
  },
  FRONT_DESK_GATE_SECURITY: {
    id: "FRONT_DESK_GATE_SECURITY",
    label: "Front Desk / Gate Security",
  },
  STUDENT: {
    id: "STUDENT",
    label: "Student",
  },
  PARENT_GUARDIAN: {
    id: "PARENT_GUARDIAN",
    label: "Parent / Guardian",
  },
};

export const ROLE_LIST: readonly RoleMeta[] = ROLE_IDS.map((id) => ROLES[id]);

/**
 * Only explicitly confirmed permissions are declared here.
 * Undocumented modules (Admissions, Fees, Exams, etc.) remain NOT SPECIFIED.
 */
export const PERMISSIONS = {
  USERS_REGISTER: "users:register",
  STUDENTS_FULL_ACCESS: "students:full_access",
  STUDENTS_MANAGE: "students:manage",
  STUDENTS_VIEW: "students:view",
  STUDENTS_APPROVE_TRANSFER: "students:approve_transfer",
  STUDENTS_CLEARANCE: "students:clearance",
  STUDENTS_ASSIGNED_CLASSES: "students:assigned_classes",
  STUDENTS_OWN_RECORD: "students:own_record",
  STUDENTS_LINKED_CHILD: "students:linked_child",
} as const satisfies Record<string, PermissionId>;

export const ALL_PERMISSIONS: readonly PermissionId[] = Object.values(PERMISSIONS);

/**
 * Single source of truth mapping roles to confirmed permissions.
 * - Super / Group Admin holds global permissions (scoped to authorized branches).
 * - HR Manager, Librarian, Transport Manager, Front Desk / Gate Security are
 *   NOT SPECIFIED for Students and therefore receive no permissions.
 */
export const ROLE_PERMISSIONS: RolePermissionMap = {
  SUPER_GROUP_ADMIN: ALL_PERMISSIONS,
  CITY_REGIONAL_HEAD: [
    PERMISSIONS.STUDENTS_VIEW,
    PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
  ],
  SCHOOL_ADMIN: [PERMISSIONS.STUDENTS_MANAGE],
  PRINCIPAL: [PERMISSIONS.STUDENTS_VIEW],
  TEACHER: [PERMISSIONS.STUDENTS_ASSIGNED_CLASSES],
  ACCOUNTANT: [
    PERMISSIONS.STUDENTS_VIEW,
    PERMISSIONS.STUDENTS_CLEARANCE,
  ],
  HR_MANAGER: [],
  LIBRARIAN: [],
  TRANSPORT_MANAGER: [],
  FRONT_DESK_GATE_SECURITY: [],
  STUDENT: [PERMISSIONS.STUDENTS_OWN_RECORD],
  PARENT_GUARDIAN: [PERMISSIONS.STUDENTS_LINKED_CHILD],
};

/**
 * Approved record-level scope reference for future Students module enforcement.
 * Roles omitted here have no specified Students access.
 */
export const STUDENTS_DATA_SCOPES: Readonly<
  Partial<Record<RoleId, StudentsDataScope>>
> = {
  SUPER_GROUP_ADMIN: "ALL_AUTHORIZED_BRANCHES",
  CITY_REGIONAL_HEAD: "ASSIGNED_REGION",
  SCHOOL_ADMIN: "OWN_BRANCH",
  PRINCIPAL: "OWN_BRANCH",
  TEACHER: "ASSIGNED_CLASSES",
  ACCOUNTANT: "OWN_BRANCH",
  STUDENT: "OWN_RECORD",
  PARENT_GUARDIAN: "LINKED_CHILD",
};

/**
 * Approved role-assignment hierarchy for user registration:
 * - ONLY Super / Group Admin can register users and assign any of the 12 documented roles.
 * - All other 11 roles are denied user registration and role assignment.
 */
export const ASSIGNABLE_ROLES_BY_REGISTRANT: Readonly<
  Partial<Record<RoleId, readonly RoleId[]>>
> = {
  SUPER_GROUP_ADMIN: ROLE_IDS,
};
