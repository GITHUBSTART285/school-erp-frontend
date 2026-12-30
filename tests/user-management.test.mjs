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

  const mocks = {
    ...baseMocks,
    "@/lib/auth-session": {
      getCurrentUser: async () => currentUserRef.current,
    },
  };
  const cache = new Map();
  const store = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const regSchema = loadTs("src/schemas/users/register-user.schema.ts", mocks, cache);
  const manageSchema = loadTs("src/schemas/users/manage-user.schema.ts", mocks, cache);
  const userActions = loadTs("src/app/(dashboard)/settings/users/actions.ts", mocks, cache);
  const registerActions = loadTs("src/app/(dashboard)/settings/users/register/actions.ts", mocks, cache);
  return { store, regSchema, manageSchema, userActions, registerActions };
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
    store.updateDevUser(u2.user.id, {
      ...base,
      email: "ONE@SCHOOL.TEST",
      loginId: "USER02",
      roles: ["ACCOUNTANT"],
    }).ok,
    false,
  );
  assert.equal(
    store.updateDevUser(u2.user.id, {
      ...base,
      email: "two@school.test",
      loginId: "user01",
      roles: ["ACCOUNTANT"],
    }).ok,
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

  const reset = store.resetDevUserPassword(created.user.id, "NewPassword@2");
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
  assert.deepEqual(store.getDevUserById(teacher.user.id)?.roles, ["PRINCIPAL"]);

  // Deactivating another user succeeds
  assert.equal((await userActions.setUserActiveAction(teacher.user.id, false)).ok, true);
  assert.equal(store.getDevUserById(teacher.user.id)?.isActive, false);
});

test("user management service fails closed in production", async () => {
  const { store } = setupEnv({ current: null });
  const mgmt = loadTs("src/services/users/user-management.service.ts", baseMocks);
  const reg = loadTs("src/services/users/user-registration.service.ts", baseMocks);

  process.env.NODE_ENV = "production";
  assert.deepEqual(await mgmt.listManagedUsers(), []);
  assert.deepEqual(await reg.getAvailableBranches(), []);
  assert.equal((await mgmt.updateManagedUser("id", {
    fullName: "X",
    email: "x@school.test",
    mobileNumber: "9876543210",
    loginId: "X01",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  })).ok, false);
  assert.equal((await mgmt.resetManagedUserPassword("id", "NewPassword@2")).ok, false);
  assert.equal((await mgmt.setManagedUserActive("id", false)).ok, false);
  assert.equal(store.isDevAuthEnabled(), false);
});
