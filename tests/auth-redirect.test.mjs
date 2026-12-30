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

const iconMock = {
  "lucide-react": new Proxy(
    {},
    { get: (_target, prop) => () => String(prop) },
  ),
};

const sharedCache = new Map();
const { getPostLoginRoute } = loadTs("src/lib/auth-redirect.ts", iconMock, sharedCache);
const { canAccessRoute, getUserPermissions, canRegisterUsers } = loadTs("src/lib/rbac.ts", iconMock, sharedCache);
const { ROLE_IDS, PERMISSIONS } = loadTs("src/constants/rbac.ts", iconMock, sharedCache);
const { userRolesSchema } = loadTs("src/schemas/rbac/rbac.schema.ts", iconMock, sharedCache);
const { searchMenus } = loadTs("src/services/search/search.service.ts", iconMock, sharedCache);

function resetDevStore() {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  return loadTs("src/services/dev/dev-auth.store.ts", iconMock, new Map());
}

test("initial Super Admin is stored, authenticated, and session-loaded as SUPER_GROUP_ADMIN and redirects to /dashboard", () => {
  const store = resetDevStore();
  // Intentionally use student-like email and Login ID to confirm roles are never inferred.
  const created = store.createDevSuperAdmin({
    fullName: "First Admin",
    email: "student@school.test",
    mobileNumber: "9876543210",
    loginId: "student-user",
    password: "Password@123",
  });

  assert.equal(created.ok, true);
  assert.deepEqual(created.user.roles, ["SUPER_GROUP_ADMIN"]);

  const authed = store.verifyDevCredentials("student-user", "Password@123");
  assert.ok(authed);
  assert.deepEqual(authed.roles, ["SUPER_GROUP_ADMIN"]);
  assert.equal(getPostLoginRoute(authed), "/dashboard");
  assert.equal(canAccessRoute(authed, "/dashboard"), true);
  assert.equal(canRegisterUsers(authed), true);

  const token = store.createDevSession(authed.id);
  const sessionUser = store.getDevUserBySessionToken(token);
  assert.ok(sessionUser);
  assert.deepEqual(sessionUser.roles, ["SUPER_GROUP_ADMIN"]);
  assert.equal(getPostLoginRoute(sessionUser), "/dashboard");

  // Duplicate bootstrap is blocked.
  const duplicate = store.createDevSuperAdmin({
    fullName: "Second Admin",
    email: "second@school.test",
    mobileNumber: "9876543212",
    loginId: "SECONDADMIN",
    password: "Password@123",
  });
  assert.equal(duplicate.ok, false);
});

test("all 12 documented roles map to authorized landing pages, navigation, and route guards", () => {
  const expectedByRole = {
    SUPER_GROUP_ADMIN: "/dashboard",
    CITY_REGIONAL_HEAD: "/students",
    SCHOOL_ADMIN: "/students",
    PRINCIPAL: "/students",
    TEACHER: "/students",
    ACCOUNTANT: "/students",
    HR_MANAGER: "/hr",
    LIBRARIAN: "/library",
    TRANSPORT_MANAGER: "/transport",
    FRONT_DESK_GATE_SECURITY: "/workspace",
    STUDENT: "/students/stu-1",
    PARENT_GUARDIAN: "/parents",
  };

  assert.equal(ROLE_IDS.length, 12);

  for (const roleId of ROLE_IDS) {
    const user = {
      id: `u-${roleId}`,
      name: roleId,
      email: `${roleId.toLowerCase()}@school.test`,
      roles: [roleId],
      studentId: roleId === "STUDENT" ? "stu-1" : null,
      linkedStudentIds: roleId === "PARENT_GUARDIAN" ? ["stu-1"] : [],
    };

    const route = getPostLoginRoute(user);
    assert.equal(route, expectedByRole[roleId], `${roleId} redirect mismatch`);

    const isSuper = roleId === "SUPER_GROUP_ADMIN";
    assert.equal(canAccessRoute(user, "/dashboard"), isSuper, `${roleId} /dashboard guard`);
    assert.equal(canAccessRoute(user, "/settings/users"), isSuper, `${roleId} /settings/users guard`);
    assert.equal(canAccessRoute(user, "/settings/users/register"), isSuper, `${roleId} /settings/users/register guard`);
    assert.equal(canAccessRoute(user, "/admissions"), isSuper, `${roleId} /admissions guard`);
    assert.equal(canRegisterUsers(user), isSuper, `${roleId} canRegisterUsers`);

    const menus = searchMenus("", user).map((item) => item.href);
    assert.equal(menus.includes("/dashboard"), isSuper, `${roleId} search /dashboard`);
    assert.equal(menus.includes("/hr"), isSuper || roleId === "HR_MANAGER", `${roleId} search /hr`);
    assert.equal(menus.includes("/library"), isSuper || roleId === "LIBRARIAN", `${roleId} search /library`);
    assert.equal(menus.includes("/transport"), isSuper || roleId === "TRANSPORT_MANAGER", `${roleId} search /transport`);
  }
});

test("STUDENT redirects to own student profile when linked, or /workspace when unlinked, never inferred from Login ID", () => {
  const store = resetDevStore();
  store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });

  // Intentionally use admin-like Login ID/email to confirm roles are never inferred.
  const registered = store.registerDevUser({
    fullName: "Aarav Student",
    email: "superadmin@school.test",
    mobileNumber: "9876543211",
    loginId: "SUPERADMIN",
    password: "Password@123",
    roles: ["STUDENT"],
    branchId: "Main Branch",
  });

  assert.equal(registered.ok, true);
  assert.deepEqual(registered.user.roles, ["STUDENT"]);

  const authed = store.verifyDevCredentials("SUPERADMIN", "Password@123");
  assert.ok(authed);
  assert.deepEqual(authed.roles, ["STUDENT"]);
  assert.equal(getPostLoginRoute(authed), "/workspace");
  assert.equal(canAccessRoute(authed, "/dashboard"), false);
  assert.equal(canAccessRoute(authed, "/students"), false);
  assert.equal(
    getPostLoginRoute({ ...authed, studentId: "stu 101" }),
    "/students/stu%20101",
  );
});

test("inactive users cannot log in, start sessions, or keep active sessions; logout invalidates sessions", () => {
  const store = resetDevStore();
  store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });

  const reg = store.registerDevUser({
    fullName: "Test Teacher",
    email: "teacher@school.test",
    mobileNumber: "9876543213",
    loginId: "TEACH01",
    password: "Password@123",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(reg.ok, true);

  const token = store.createDevSession(reg.user.id);
  assert.ok(store.getDevUserBySessionToken(token));

  // Logout invalidates the session token.
  store.deleteDevSession(token);
  assert.equal(store.getDevUserBySessionToken(token), null);

  // Active session is revoked and login/session creation are blocked on deactivation.
  const token2 = store.createDevSession(reg.user.id);
  assert.ok(store.getDevUserBySessionToken(token2));
  const deact = store.setDevUserActive(
    reg.user.id,
    false,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(deact.ok, true);
  assert.equal(store.getDevUserBySessionToken(token2), null);
  assert.equal(store.verifyDevCredentials("TEACH01", "Password@123"), null);
  assert.equal(store.createDevSession(reg.user.id), null);
});

test("expired sessions are rejected and cleaned up immediately", () => {
  const store = resetDevStore();
  const sa = store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });
  assert.equal(sa.ok, true);

  const expiredToken = store.createDevSession(sa.user.id, 0);
  assert.ok(expiredToken);
  assert.equal(store.isDevSessionExpired(expiredToken), true);
  assert.equal(store.getDevUserBySessionToken(expiredToken), null);
  assert.equal(store.isDevSessionExpired(expiredToken), false);
});

test("single-role policy is enforced in schema, registration, and user updates", () => {
  assert.equal(userRolesSchema.safeParse([]).success, false);
  assert.equal(userRolesSchema.safeParse(["TEACHER", "PRINCIPAL"]).success, false);
  assert.equal(userRolesSchema.safeParse(["TEACHER"]).success, true);

  const store = resetDevStore();
  const sa = store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });
  assert.equal(sa.ok, true);

  assert.equal(
    store.registerDevUser({
      fullName: "Zero Role",
      email: "zero@school.test",
      mobileNumber: "9876543214",
      loginId: "ZERO01",
      password: "Password@123",
      roles: [],
      branchId: "Main Branch",
    }).ok,
    false,
  );

  assert.equal(
    store.registerDevUser({
      fullName: "Two Roles",
      email: "two@school.test",
      mobileNumber: "9876543215",
      loginId: "TWO01",
      password: "Password@123",
      roles: ["TEACHER", "ACCOUNTANT"],
      branchId: "Main Branch",
    }).ok,
    false,
  );

  const single = store.registerDevUser({
    fullName: "One Role",
    email: "one@school.test",
    mobileNumber: "9876543216",
    loginId: "ONE01",
    password: "Password@123",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(single.ok, true);
  assert.deepEqual(single.user.roles, ["TEACHER"]);

  // Reject updating to multiple roles or empty roles.
  assert.equal(
    store.updateDevUser(
      single.user.id,
      {
        fullName: "One Role",
        email: "one@school.test",
        mobileNumber: "9876543216",
        loginId: "ONE01",
        roles: ["TEACHER", "PRINCIPAL"],
        branchId: "Main Branch",
      },
      store.DEV_ORGANIZATION_ID,
    ).ok,
    false,
  );
  assert.equal(
    store.updateDevUser(
      single.user.id,
      {
        fullName: "One Role",
        email: "one@school.test",
        mobileNumber: "9876543216",
        loginId: "ONE01",
        roles: [],
        branchId: "Main Branch",
      },
      store.DEV_ORGANIZATION_ID,
    ).ok,
    false,
  );

  // Allow Super Admin to change a user's single assigned role.
  const changed = store.updateDevUser(
    single.user.id,
    {
      fullName: "One Role",
      email: "one@school.test",
      mobileNumber: "9876543216",
      loginId: "ONE01",
      roles: ["PRINCIPAL"],
      branchId: "Main Branch",
    },
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(changed.ok, true);
  assert.deepEqual(changed.user.roles, ["PRINCIPAL"]);

  // Last active SUPER_GROUP_ADMIN cannot be demoted.
  assert.equal(
    store.updateDevUser(
      sa.user.id,
      {
        fullName: "Root Admin",
        email: "root@school.test",
        mobileNumber: "9876543210",
        loginId: "ROOTADMIN",
        roles: ["SCHOOL_ADMIN"],
        branchId: "Main Branch",
      },
      store.DEV_ORGANIZATION_ID,
    ).ok,
    false,
  );
});

test("RBAC permission calculation stays fail-closed and missing/invalid roles redirect to /login", () => {
  const perms = getUserPermissions({
    id: "t-1",
    name: "Teacher",
    email: "teacher@school.test",
    roles: ["TEACHER"],
  });
  assert.equal(perms.has(PERMISSIONS.STUDENTS_ASSIGNED_CLASSES), true);
  assert.equal(perms.has(PERMISSIONS.USERS_REGISTER), false);

  assert.equal(getPostLoginRoute(null), "/login");
  assert.equal(
    getPostLoginRoute({ id: "u0", name: "No Role", email: "n@x.com", roles: [] }),
    "/login",
  );
  assert.equal(
    getPostLoginRoute({ id: "u1", name: "Bad Roles", email: "b@x.com", roles: null }),
    "/login",
  );
});

test("production mode keeps development auth adapter strictly fail-closed", () => {
  const store = resetDevStore();
  const sa = store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });
  const token = store.createDevSession(sa.user.id);

  process.env.NODE_ENV = "production";
  assert.equal(store.isDevAuthEnabled(), false);
  assert.equal(store.hasDevSuperAdmin(), false);
  assert.equal(store.verifyDevCredentials("ROOTADMIN", "Password@123"), null);
  assert.equal(store.createDevSession(sa.user.id), null);
  assert.equal(store.getDevUserBySessionToken(token), null);
  assert.equal(store.registerDevUser({
    fullName: "X",
    email: "x@school.test",
    mobileNumber: "9876543219",
    loginId: "XUSER",
    password: "Password@123",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  }).ok, false);
  assert.equal(store.createDevSuperAdmin({
    fullName: "Y",
    email: "y@school.test",
    mobileNumber: "9876543218",
    loginId: "YADMIN",
    password: "Password@123",
  }).ok, false);
});

test("linked STUDENT redirects to own profile and linked PARENT_GUARDIAN filters to linked children", () => {
  const store = resetDevStore();
  store.createDevSuperAdmin({
    fullName: "Root Admin",
    email: "root@school.test",
    mobileNumber: "9876543210",
    loginId: "ROOTADMIN",
    password: "Password@123",
  });

  const stuReg = store.registerDevUser({
    fullName: "Linked Student",
    email: "linkedstu@school.test",
    mobileNumber: "9876543211",
    loginId: "LINKEDSTU",
    password: "Password@123",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: "stu-42",
  });
  assert.equal(stuReg.ok, true);
  assert.equal(stuReg.user.studentId, "stu-42");

  const stuToken = store.createDevSession(stuReg.user.id);
  const stuSession = store.getDevUserBySessionToken(stuToken);
  assert.equal(stuSession.studentId, "stu-42");
  assert.equal(getPostLoginRoute(stuSession), "/students/stu-42");

  const parentReg = store.registerDevUser({
    fullName: "Linked Parent",
    email: "linkedpar@school.test",
    mobileNumber: "9876543212",
    loginId: "LINKEDPAR",
    password: "Password@123",
    roles: ["PARENT_GUARDIAN"],
    branchId: "Main Branch",
    linkedStudentIds: ["stu-42", "stu-42", "stu-99"],
  });
  assert.equal(parentReg.ok, true);
  assert.deepEqual(parentReg.user.linkedStudentIds, ["stu-42", "stu-99"]);

  const parentToken = store.createDevSession(parentReg.user.id);
  const parentSession = store.getDevUserBySessionToken(parentToken);
  assert.deepEqual(parentSession.linkedStudentIds, ["stu-42", "stu-99"]);
  assert.equal(getPostLoginRoute(parentSession), "/parents");

  // Matches src/app/(dashboard)/parents/page.tsx filtering logic
  const allParents = [
    {
      id: "g-1",
      children: [{ id: "stu-42" }, { id: "stu-other" }],
    },
    {
      id: "g-2",
      children: [{ id: "stu-99" }],
    },
    {
      id: "g-3",
      children: [{ id: "stu-foreign" }],
    },
  ];
  const linkedIds = new Set(parentSession.linkedStudentIds ?? []);
  const visible = allParents
    .map((parent) => ({
      ...parent,
      children: parent.children.filter((child) => linkedIds.has(child.id)),
    }))
    .filter((parent) => parent.children.length > 0);
  assert.deepEqual(visible, [
    { id: "g-1", children: [{ id: "stu-42" }] },
    { id: "g-2", children: [{ id: "stu-99" }] },
  ]);
});
