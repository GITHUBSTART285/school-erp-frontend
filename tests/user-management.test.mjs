import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const repoRequire = createRequire(path.join(ROOT, "package.json"));
const ts = repoRequire("typescript");

function loadTs(relPath, customMocks = {}, cache = new Map()) {
  const fullPath = path.isAbsolute(relPath) ? relPath : path.join(ROOT, relPath);
  if (cache.has(fullPath)) return cache.get(fullPath).exports;

  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(fullPath, mod);

  const localRequire = (spec) => {
    if (spec in customMocks) return customMocks[spec];
    if (spec.startsWith("@/")) {
      const base = path.join(SRC, spec.slice(2));
      for (const candidate of [base + ".ts", base + ".tsx", path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, customMocks, cache);
      }
      throw new Error(`Cannot resolve @/ import: ${spec}`);
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const candidate of [base + ".ts", base + ".tsx", path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, customMocks, cache);
      }
      throw new Error(`Cannot resolve relative import: ${spec}`);
    }
    return repoRequire(spec);
  };

  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const baseMocks = {
  "next/cache": {
    revalidatePath: () => {},
  },
};

function setupEnv(currentUserRef) {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  delete globalThis.__students;
  delete globalThis.__studentSeq;
  delete globalThis.__rollSeqs;

  const mocks = {
    ...baseMocks,
    "@/lib/auth-session": {
      getCurrentUser: async () => currentUserRef.current,
    },
  };
  const cache = new Map();
  const store = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const studentsService = loadTs("src/services/students/students.service.ts", mocks, cache);
  const mgmt = loadTs("src/services/users/user-management.service.ts", mocks, cache);
  const regSchema = loadTs("src/schemas/users/register-user.schema.ts", mocks, cache);
  const manageSchema = loadTs("src/schemas/users/manage-user.schema.ts", mocks, cache);
  const userActions = loadTs("src/app/(dashboard)/settings/users/actions.ts", mocks, cache);
  const registerActions = loadTs("src/app/(dashboard)/settings/users/register/actions.ts", mocks, cache);
  return {
    store,
    studentsService,
    mgmt,
    regSchema,
    manageSchema,
    userActions,
    registerActions,
  };
}

test("registerUserSchema enforces the same strong password rules as resetUserPasswordSchema", () => {
  const { regSchema, manageSchema } = setupEnv({ current: null });
  const baseUser = {
    fullName: "Priya Sharma",
    email: "priya@school.test",
    mobileNumber: "9876543210",
    loginId: "PRIYA01",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  };

  const weakPasswords = [
    "short1!",        // < 8 chars
    "alllowercase1!", // no uppercase
    "ALLUPPERCASE1!", // no lowercase
    "NoNumbersHere!", // no digit
    "NoSpecialChar1", // no special char
  ];

  for (const pw of weakPasswords) {
    assert.equal(
      regSchema.registerUserSchema.safeParse({ ...baseUser, password: pw, confirmPassword: pw }).success,
      false,
      `registerUserSchema should reject weak password: ${pw}`,
    );
    assert.equal(
      manageSchema.resetUserPasswordSchema.safeParse({ password: pw, confirmPassword: pw }).success,
      false,
      `resetUserPasswordSchema should reject weak password: ${pw}`,
    );
  }

  assert.equal(
    regSchema.registerUserSchema.safeParse({
      ...baseUser,
      password: "StrongPassword@1",
      confirmPassword: "DifferentPassword@1",
    }).success,
    false,
    "mismatch must be rejected",
  );

  assert.equal(
    regSchema.registerUserSchema.safeParse({
      ...baseUser,
      password: "StrongPassword@1",
      confirmPassword: "StrongPassword@1",
    }).success,
    true,
    "strong matching password must be accepted",
  );
});

test("single-role rule and duplicate email/Login ID checks are enforced on register and update", () => {
  const { store, regSchema, manageSchema } = setupEnv({ current: null });

  const base = {
    fullName: "Test User",
    email: "one@school.test",
    mobileNumber: "9876543210",
    loginId: "USER01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    branchId: "Main Branch",
  };

  assert.equal(regSchema.registerUserSchema.safeParse({ ...base, roles: [] }).success, false);
  assert.equal(regSchema.registerUserSchema.safeParse({ ...base, roles: ["TEACHER", "PRINCIPAL"] }).success, false);
  assert.equal(manageSchema.updateUserSchema.safeParse({ ...base, roles: [] }).success, false);
  assert.equal(manageSchema.updateUserSchema.safeParse({ ...base, roles: ["TEACHER", "PRINCIPAL"] }).success, false);

  const u1 = store.registerDevUser({ ...base, roles: ["TEACHER"] });
  assert.equal(u1.ok, true);

  // Duplicate email (case-insensitive)
  const dupEmail = store.registerDevUser({
    ...base,
    email: "ONE@SCHOOL.TEST",
    loginId: "USER02",
    roles: ["PRINCIPAL"],
  });
  assert.equal(dupEmail.ok, false);
  assert.ok(dupEmail.fieldErrors?.email);

  // Duplicate Login ID (case-insensitive)
  const dupLogin = store.registerDevUser({
    ...base,
    email: "two@school.test",
    loginId: "user01",
    roles: ["PRINCIPAL"],
  });
  assert.equal(dupLogin.ok, false);
  assert.ok(dupLogin.fieldErrors?.loginId);

  const u2 = store.registerDevUser({
    ...base,
    email: "two@school.test",
    loginId: "USER02",
    roles: ["ACCOUNTANT"],
  });
  assert.equal(u2.ok, true);

  // Updating u2 to u1's email/loginId must fail
  assert.equal(
    store.updateDevUser(
      u2.user.id,
      {
        ...base,
        email: "ONE@SCHOOL.TEST",
        loginId: "USER02",
        roles: ["ACCOUNTANT"],
      },
      store.DEV_ORGANIZATION_ID,
    ).ok,
    false,
  );
  assert.equal(
    store.updateDevUser(
      u2.user.id,
      {
        ...base,
        email: "two@school.test",
        loginId: "user01",
        roles: ["ACCOUNTANT"],
      },
      store.DEV_ORGANIZATION_ID,
    ).ok,
    false,
  );
});

test("password reset revokes active sessions and invalidates old password", () => {
  const { store } = setupEnv({ current: null });
  const created = store.registerDevUser({
    fullName: "Ravi Kumar",
    email: "ravi@school.test",
    mobileNumber: "9876543211",
    loginId: "RAVI01",
    password: "OldPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(created.ok, true);

  const token = store.createDevSession(created.user.id);
  assert.ok(store.getDevUserBySessionToken(token));

  const reset = store.resetDevUserPassword(
    created.user.id,
    "NewPassword@2",
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(reset.ok, true);
  assert.equal(store.getDevUserBySessionToken(token), null);
  assert.equal(store.verifyDevCredentials("RAVI01", "OldPassword@1"), null);
  assert.ok(store.verifyDevCredentials("RAVI01", "NewPassword@2"));
});

test("server actions block self-role change, self-deactivation, and non-Super-Admin access", async () => {
  const userRef = { current: null };
  const { store, userActions, registerActions } = setupEnv(userRef);

  const sa = store.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "admin@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  assert.equal(sa.ok, true);

  const teacher = store.registerDevUser({
    fullName: "Teacher One",
    email: "teacher@school.test",
    mobileNumber: "9876543212",
    loginId: "TEACHER01",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(teacher.ok, true);

  // Unauthenticated must be denied
  assert.equal((await registerActions.registerUserAction({})).ok, false);
  assert.equal((await userActions.updateUserAction(teacher.user.id, {})).ok, false);
  assert.equal((await userActions.resetUserPasswordAction(teacher.user.id, {})).ok, false);
  assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).ok, false);

  // Non-SUPER_GROUP_ADMIN (even SCHOOL_ADMIN) must be denied
  userRef.current = {
    id: "school-admin-id",
    name: "School Admin",
    email: "sa@school.test",
    roles: ["SCHOOL_ADMIN"],
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch"],
  };
  assert.equal((await registerActions.registerUserAction({
    fullName: "New User",
    email: "new@school.test",
    mobileNumber: "9876543213",
    loginId: "NEW01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  })).ok, false);
  assert.equal((await userActions.updateUserAction(teacher.user.id, {
    fullName: "Teacher Edited",
    email: "teacher@school.test",
    mobileNumber: "9876543212",
    loginId: "TEACHER01",
    roles: ["PRINCIPAL"],
    branchId: "Main Branch",
  })).ok, false);
  assert.equal((await userActions.resetUserPasswordAction(teacher.user.id, {
    password: "NewPassword@2",
    confirmPassword: "NewPassword@2",
  })).ok, false);
  assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).ok, false);

  // Signed in as SUPER_GROUP_ADMIN
  userRef.current = {
    id: sa.user.id,
    name: sa.user.fullName,
    email: sa.user.email,
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: sa.user.branchId,
    authorizedBranchIds: sa.user.authorizedBranchIds,
  };

  // Self-role change must be blocked
  const selfRoleChange = await userActions.updateUserAction(sa.user.id, {
    fullName: sa.user.fullName,
    email: sa.user.email,
    mobileNumber: sa.user.mobileNumber,
    loginId: sa.user.loginId,
    roles: ["SCHOOL_ADMIN"],
    branchId: "Main Branch",
  });
  assert.equal(selfRoleChange.ok, false);
  assert.ok(selfRoleChange.fieldErrors?.roles);

  // Self profile update keeping same role succeeds
  const selfProfileUpdate = await userActions.updateUserAction(sa.user.id, {
    fullName: "Super Admin Updated",
    email: sa.user.email,
    mobileNumber: sa.user.mobileNumber,
    loginId: sa.user.loginId,
    roles: ["SUPER_GROUP_ADMIN"],
    branchId: "Main Branch",
  });
  assert.equal(selfProfileUpdate.ok, true);

  // Self-deactivation must be blocked
  const selfDeactivate = await userActions.setUserActiveAction(sa.user.id, false);
  assert.equal(selfDeactivate.ok, false);

  // Changing another user's single role succeeds
  const roleChange = await userActions.updateUserAction(teacher.user.id, {
    fullName: teacher.user.fullName,
    email: teacher.user.email,
    mobileNumber: teacher.user.mobileNumber,
    loginId: teacher.user.loginId,
    roles: ["PRINCIPAL"],
    branchId: "Main Branch",
  });
  assert.equal(roleChange.ok, true);
  assert.deepEqual(
    store.getDevUserById(teacher.user.id, store.DEV_ORGANIZATION_ID)?.roles,
    ["PRINCIPAL"],
  );

  // Deactivating another user succeeds
  assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).ok, true);
  assert.equal(
    store.getDevUserById(teacher.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    false,
  );
});

test("user management service fails closed with UNAVAILABLE in production", async () => {
  const { store } = setupEnv({ current: null });
  const mgmt = loadTs("src/services/users/user-management.service.ts", baseMocks);
  const reg = loadTs("src/services/users/user-registration.service.ts", baseMocks);

  const actor = {
    id: "sa-prod",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch"],
  };

  process.env.NODE_ENV = "production";
  const listRes = await mgmt.listManagedUsers(actor);
  assert.equal(listRes.ok, false);
  assert.equal(listRes.code, "UNAVAILABLE");
  assert.equal((await mgmt.getManagedUserById(actor, "id")).code, "UNAVAILABLE");
  assert.deepEqual(await reg.getAvailableBranches(), []);
  assert.equal(
    (
      await mgmt.updateManagedUser(actor, "id", {
        fullName: "X",
        email: "x@school.test",
        mobileNumber: "9876543210",
        loginId: "X01",
        roles: ["TEACHER"],
        branchId: "Main Branch",
      })
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await mgmt.resetManagedUserPassword(actor, "id", "NewPassword@2")).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await mgmt.setManagedUserActive(actor, "id", false)).code,
    "UNAVAILABLE",
  );
  assert.equal(store.isDevAuthEnabled(), false);
});

test("organization isolation: cross-org list, lookup, update, reset, activation, and missing/empty orgId", async () => {
  const userRef = { current: null };
  const { store, userActions, registerActions } = setupEnv(userRef);
  const mgmt = loadTs("src/services/users/user-management.service.ts", baseMocks);

  const sa = store.createDevSuperAdmin({
    fullName: "Org A Admin",
    email: "orga@school.test",
    mobileNumber: "9876543210",
    loginId: "ORGAADMIN",
    password: "StrongPassword@1",
  });
  const teacher = store.registerDevUser({
    fullName: "Org A Teacher",
    email: "teachera@school.test",
    mobileNumber: "9876543212",
    loginId: "TEACHERA",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(sa.ok, true);
  assert.equal(teacher.ok, true);

  const orgAActor = {
    id: sa.user.id,
    name: sa.user.fullName,
    email: sa.user.email,
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const foreignActor = {
    id: "foreign-sa",
    name: "Org B Admin",
    email: "orgb@other.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  // Org A sees its own users in paginated contract
  const ownList = await mgmt.listManagedUsers(orgAActor, { page: 1, pageSize: 10 });
  assert.equal(ownList.ok, true);
  assert.equal(ownList.data.total, 2);
  assert.equal(ownList.data.items.length, 2);
  assert.equal(ownList.data.page, 1);
  assert.equal(ownList.data.pageSize, 10);

  // Org B sees zero Org A users
  const foreignList = await mgmt.listManagedUsers(foreignActor);
  assert.equal(foreignList.ok, true);
  assert.equal(foreignList.data.total, 0);
  assert.deepEqual(foreignList.data.items, []);

  // Cross-org lookup, update, reset, and activate/deactivate return NOT_FOUND
  assert.equal((await mgmt.getManagedUserById(foreignActor, teacher.user.id)).code, "NOT_FOUND");
  assert.equal(
    (
      await mgmt.updateManagedUser(foreignActor, teacher.user.id, {
        fullName: "Hijacked",
        email: "teachera@school.test",
        mobileNumber: "9876543212",
        loginId: "TEACHERA",
        roles: ["PRINCIPAL"],
        branchId: "Main Branch",
      })
    ).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await mgmt.resetManagedUserPassword(foreignActor, teacher.user.id, "NewPassword@2")).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await mgmt.setManagedUserActive(foreignActor, teacher.user.id, false)).code,
    "NOT_FOUND",
  );

  // Server actions also enforce cross-org NOT_FOUND
  userRef.current = foreignActor;
  assert.equal(
    (
      await userActions.updateUserAction(teacher.user.id, {
        fullName: "Hijacked",
        email: "teachera@school.test",
        mobileNumber: "9876543212",
        loginId: "TEACHERA",
        roles: ["PRINCIPAL"],
        branchId: "Main Branch",
      })
    ).code,
    "NOT_FOUND",
  );
  assert.equal(
    (
      await userActions.resetUserPasswordAction(teacher.user.id, {
        password: "NewPassword@2",
        confirmPassword: "NewPassword@2",
      })
    ).code,
    "NOT_FOUND",
  );
  assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).code, "NOT_FOUND");

  // Org A teacher remains untouched and active
  const intact = await mgmt.getManagedUserById(orgAActor, teacher.user.id);
  assert.equal(intact.ok, true);
  assert.equal(intact.data.fullName, "Org A Teacher");
  assert.equal(intact.data.isActive, true);
  assert.deepEqual(intact.data.roles, ["TEACHER"]);

  // Missing or empty organizationId fails closed everywhere
  for (const missingOrg of [undefined, null, "", "   "]) {
    const badActor = { ...orgAActor, organizationId: missingOrg };
    userRef.current = badActor;

    assert.equal((await mgmt.listManagedUsers(badActor)).code, "FORBIDDEN");
    assert.equal((await mgmt.getManagedUserById(badActor, teacher.user.id)).code, "FORBIDDEN");
    assert.equal(
      (
        await mgmt.updateManagedUser(badActor, teacher.user.id, {
          fullName: "Blocked",
          email: "teachera@school.test",
          mobileNumber: "9876543212",
          loginId: "TEACHERA",
          roles: ["TEACHER"],
          branchId: "Main Branch",
        })
      ).code,
      "FORBIDDEN",
    );
    assert.equal(
      (await mgmt.resetManagedUserPassword(badActor, teacher.user.id, "NewPassword@2")).code,
      "FORBIDDEN",
    );
    assert.equal((await mgmt.setManagedUserActive(badActor, teacher.user.id, false)).code, "FORBIDDEN");
    assert.equal((await registerActions.registerUserAction({})).code, "FORBIDDEN");
    assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).code, "FORBIDDEN");
  }
});

function makeStudentInput(overrides = {}) {
  return {
    name: "Aarav Sharma",
    gender: "Male",
    className: "Class 5",
    section: "A",
    branch: "Main Branch",
    category: "General",
    status: "Active",
    dob: "2015-05-12",
    guardians: [{ id: "g-1", name: "Rajesh Sharma", phone: "9876543210" }],
    ...overrides,
  };
}

test("Phase 2.3: role-based Zod validation rejects cross-role link injection and deduplicates linkedStudentIds", () => {
  const { regSchema, manageSchema } = setupEnv({ current: null });
  const base = {
    fullName: "Link Test",
    email: "link@school.test",
    mobileNumber: "9876543210",
    loginId: "LINK01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    branchId: "Main Branch",
  };

  // Valid STUDENT with studentId (trimmed)
  const validStudent = regSchema.registerUserSchema.safeParse({
    ...base,
    roles: ["STUDENT"],
    studentId: "  stu-1  ",
  });
  assert.equal(validStudent.success, true);
  assert.equal(validStudent.data.studentId, "stu-1");

  // Valid PARENT_GUARDIAN with trimmed & deduplicated linkedStudentIds
  const validParent = regSchema.registerUserSchema.safeParse({
    ...base,
    roles: ["PARENT_GUARDIAN"],
    linkedStudentIds: ["  stu-1  ", "stu-1", "stu-2", "  stu-2"],
  });
  assert.equal(validParent.success, true);
  assert.deepEqual(validParent.data.linkedStudentIds, ["stu-1", "stu-2"]);

  const validParentUpdate = manageSchema.updateUserSchema.safeParse({
    ...base,
    roles: ["PARENT_GUARDIAN"],
    linkedStudentIds: ["stu-1", "stu-1", "stu-3"],
  });
  assert.equal(validParentUpdate.success, true);
  assert.deepEqual(validParentUpdate.data.linkedStudentIds, ["stu-1", "stu-3"]);

  // Cross-role rejections
  assert.equal(
    regSchema.registerUserSchema.safeParse({
      ...base,
      roles: ["STUDENT"],
      linkedStudentIds: ["stu-1"],
    }).success,
    false,
  );
  assert.equal(
    manageSchema.updateUserSchema.safeParse({
      ...base,
      roles: ["STUDENT"],
      linkedStudentIds: ["stu-1"],
    }).success,
    false,
  );
  assert.equal(
    regSchema.registerUserSchema.safeParse({
      ...base,
      roles: ["PARENT_GUARDIAN"],
      studentId: "stu-1",
    }).success,
    false,
  );
  assert.equal(
    manageSchema.updateUserSchema.safeParse({
      ...base,
      roles: ["PARENT_GUARDIAN"],
      studentId: "stu-1",
    }).success,
    false,
  );

  // Other 10 roles reject both link fields
  const otherRoles = [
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
  ];
  for (const role of otherRoles) {
    assert.equal(
      regSchema.registerUserSchema.safeParse({
        ...base,
        roles: [role],
        studentId: "stu-1",
      }).success,
      false,
      `${role} must reject studentId on register`,
    );
    assert.equal(
      manageSchema.updateUserSchema.safeParse({
        ...base,
        roles: [role],
        linkedStudentIds: ["stu-1"],
      }).success,
      false,
      `${role} must reject linkedStudentIds on update`,
    );
  }
});

test("Phase 2.3: server-side validation, org/branch isolation, duplicate conflict, sanitized options, and role-change clearing", async () => {
  const userRef = { current: null };
  const { store, studentsService, mgmt, userActions, registerActions } =
    setupEnv(userRef);

  const sa = store.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "sa@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  assert.equal(sa.ok, true);

  const actor = {
    id: sa.user.id,
    name: sa.user.fullName,
    email: sa.user.email,
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };
  userRef.current = actor;

  const devScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  // Create students across branches, archived, and foreign org
  const sMain1Res = await studentsService.createStudent(
    makeStudentInput({ name: "Main Student 1", branch: "Main Branch" }),
    devScope,
  );
  assert.equal(sMain1Res.ok, true);
  const sMain1 = sMain1Res.data;

  const sMain2Res = await studentsService.createStudent(
    makeStudentInput({ name: "Main Student 2", branch: "Main Branch" }),
    devScope,
  );
  assert.equal(sMain2Res.ok, true);
  const sMain2 = sMain2Res.data;

  const sCityRes = await studentsService.createStudent(
    makeStudentInput({ name: "City Student", branch: "City Branch" }),
    devScope,
  );
  assert.equal(sCityRes.ok, true);
  const sCity = sCityRes.data;

  const sArchivedRes = await studentsService.createStudent(
    makeStudentInput({ name: "Archived Student", branch: "Main Branch" }),
    devScope,
  );
  assert.equal(sArchivedRes.ok, true);
  const sArchived = sArchivedRes.data;
  const archivedWithdrawRes = await studentsService.withdrawStudent(
    sArchived.id,
    { withdrawnAt: "2026-12-01", withdrawalReason: "Withdrawn before archive." },
    devScope,
  );
  assert.equal(archivedWithdrawRes.ok, true);
  const archivedDeleteRes = await studentsService.deleteStudent(
    sArchived.id,
    devScope,
  );
  assert.equal(archivedDeleteRes.ok, true);

  // Create foreign-org student with explicit foreign scope
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const sForeignRes = await studentsService.createStudent(
    makeStudentInput({ name: "Foreign Student", branch: "Main Branch" }),
    foreignScope,
  );
  assert.equal(sForeignRes.ok, true);
  const sForeign = sForeignRes.data;

  const branches = store.getDevBranches();

  // Sanitized linkable students exclude archived & foreign org, omit sensitive fields
  const linkable = await mgmt.listLinkableStudents(actor, branches);
  assert.equal(linkable.ok, true);
  assert.deepEqual(
    linkable.data.map((s) => s.id).sort(),
    [sMain1.id, sMain2.id, sCity.id].sort(),
  );
  for (const opt of linkable.data) {
    assert.deepEqual(Object.keys(opt).sort(), [
      "admissionNo",
      "branch",
      "className",
      "id",
      "name",
      "section",
    ]);
  }

  // Missing / archived / cross-org student rejected with NOT_FOUND
  for (const badId of ["does-not-exist", sArchived.id, sForeign.id]) {
    const res = await registerActions.registerUserAction({
      fullName: "Bad Link Student",
      email: `bad-${badId}@school.test`,
      mobileNumber: "9876543211",
      loginId: `BAD-${badId}`,
      password: "StrongPassword@1",
      confirmPassword: "StrongPassword@1",
      roles: ["STUDENT"],
      branchId: "Main Branch",
      studentId: badId,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "NOT_FOUND");
  }

  // Legacy untagged dev student is rejected for foreign org actors
  const foreignActor = {
    ...actor,
    id: "foreign-sa",
    organizationId: "org-foreign",
  };
  assert.equal(
    (
      await mgmt.validateStudentLinks(
        foreignActor,
        { roles: ["STUDENT"], branchId: "Main Branch", studentId: sMain1.id },
        branches,
      )
    ).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await mgmt.listLinkableStudents(foreignActor, branches)).data.every(
      (s) => s.id === sForeign.id,
    ),
    true,
  );

  // Branch mismatch for STUDENT rejected with VALIDATION
  const mismatchRes = await registerActions.registerUserAction({
    fullName: "Mismatch Student",
    email: "mismatch@school.test",
    mobileNumber: "9876543212",
    loginId: "MISMATCH01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sCity.id,
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, "VALIDATION");

  // Unauthorized branch rejected with FORBIDDEN (for both STUDENT and PARENT_GUARDIAN)
  const mainOnlyActor = {
    ...actor,
    authorizedBranchIds: ["Main Branch"],
  };
  assert.equal(
    (
      await mgmt.validateStudentLinks(
        mainOnlyActor,
        { roles: ["STUDENT"], branchId: "City Branch", studentId: sCity.id },
        branches,
      )
    ).code,
    "FORBIDDEN",
  );
  assert.equal(
    (
      await mgmt.validateStudentLinks(
        mainOnlyActor,
        { roles: ["PARENT_GUARDIAN"], branchId: "Main Branch", linkedStudentIds: [sCity.id] },
        branches,
      )
    ).code,
    "FORBIDDEN",
  );

  // Valid STUDENT registration
  const stuReg = await registerActions.registerUserAction({
    fullName: "Main Student 1",
    email: "stu1@school.test",
    mobileNumber: "9876543213",
    loginId: "STU01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sMain1.id,
  });
  assert.equal(stuReg.ok, true);
  const stuAuth = store.verifyDevCredentials("STU01", "StrongPassword@1");
  assert.equal(stuAuth.studentId, sMain1.id);
  assert.deepEqual(stuAuth.linkedStudentIds, []);

  // Duplicate active STUDENT link rejected with CONFLICT
  const dupStu = await registerActions.registerUserAction({
    fullName: "Duplicate Student Login",
    email: "stu1dup@school.test",
    mobileNumber: "9876543214",
    loginId: "STU01DUP",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sMain1.id,
  });
  assert.equal(dupStu.ok, false);
  assert.equal(dupStu.code, "CONFLICT");

  // Updating the SAME student account keeping the same studentId succeeds
  const selfStuUpdate = await userActions.updateUserAction(stuAuth.id, {
    fullName: "Main Student 1 Updated",
    email: "stu1@school.test",
    mobileNumber: "9876543213",
    loginId: "STU01",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sMain1.id,
  });
  assert.equal(selfStuUpdate.ok, true);

  // Valid PARENT_GUARDIAN linking multiple students across authorized branches (with duplicate deduplication)
  const parentReg = await registerActions.registerUserAction({
    fullName: "Guardian One",
    email: "parent1@school.test",
    mobileNumber: "9876543215",
    loginId: "PAR01",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["PARENT_GUARDIAN"],
    branchId: "Main Branch",
    linkedStudentIds: [sMain1.id, sMain1.id, sCity.id],
  });
  assert.equal(parentReg.ok, true);
  const parentAuth = store.verifyDevCredentials("PAR01", "StrongPassword@1");
  assert.equal(parentAuth.studentId, null);
  assert.deepEqual(parentAuth.linkedStudentIds, [sMain1.id, sCity.id]);

  // Changing STUDENT role to TEACHER clears studentId
  const stuToTeacher = await userActions.updateUserAction(stuAuth.id, {
    fullName: "Now Teacher",
    email: "stu1@school.test",
    mobileNumber: "9876543213",
    loginId: "STU01",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(stuToTeacher.ok, true);
  const reloadedTeacher = store.getDevUserById(
    stuAuth.id,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(reloadedTeacher.studentId, null);
  assert.deepEqual(reloadedTeacher.linkedStudentIds, []);

  // Previously linked student can now be linked to a new active STUDENT account
  const reLinkedStu = await registerActions.registerUserAction({
    fullName: "New Student Login",
    email: "stu1new@school.test",
    mobileNumber: "9876543216",
    loginId: "STU01NEW",
    password: "StrongPassword@1",
    confirmPassword: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sMain1.id,
  });
  assert.equal(reLinkedStu.ok, true);

  // Changing PARENT_GUARDIAN role to PRINCIPAL clears linkedStudentIds
  const parentToPrincipal = await userActions.updateUserAction(parentAuth.id, {
    fullName: "Now Principal",
    email: "parent1@school.test",
    mobileNumber: "9876543215",
    loginId: "PAR01",
    roles: ["PRINCIPAL"],
    branchId: "Main Branch",
  });
  assert.equal(parentToPrincipal.ok, true);
  const reloadedPrincipal = store.getDevUserById(
    parentAuth.id,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(reloadedPrincipal.studentId, null);
  assert.deepEqual(reloadedPrincipal.linkedStudentIds, []);

  // Deactivating active STUDENT frees the link for a replacement account?
  // (Verify validation checks active links only.)
  const newStuUser = store.verifyDevCredentials("STU01NEW", "StrongPassword@1");
  assert.equal(
    (await userActions.setUserActiveAction(newStuUser.id, false)).ok,
    true,
  );
  assert.equal(
    (
      await mgmt.validateStudentLinks(
        actor,
        { roles: ["STUDENT"], branchId: "Main Branch", studentId: sMain1.id },
        branches,
      )
    ).ok,
    true,
  );

  // Production fails closed with UNAVAILABLE
  process.env.NODE_ENV = "production";
  assert.equal(
    (
      await mgmt.validateStudentLinks(
        actor,
        { roles: ["STUDENT"], branchId: "Main Branch", studentId: sMain1.id },
        branches,
      )
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await mgmt.listLinkableStudents(actor, branches)).code,
    "UNAVAILABLE",
  );
});
