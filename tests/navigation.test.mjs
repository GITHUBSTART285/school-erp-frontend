import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const APP_DASHBOARD = path.join(SRC, "app", "(dashboard)");
const repoRequire = createRequire(path.join(ROOT, "package.json"));
const ts = repoRequire("typescript");

const iconStub = new Proxy(
  {},
  {
    get: (_target, prop) => () => String(prop),
  },
);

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
      for (const candidate of [
        base + ".ts",
        base + ".tsx",
        path.join(base, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, customMocks, cache);
      }
      throw new Error(`Cannot resolve @/ import: ${spec}`);
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const candidate of [
        base + ".ts",
        base + ".tsx",
        path.join(base, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, customMocks, cache);
      }
      throw new Error(`Cannot resolve relative import: ${spec}`);
    }
    return repoRequire(spec);
  };

  const fn = new Function(
    "exports",
    "require",
    "module",
    "__filename",
    "__dirname",
    outputText,
  );
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

function collectDashboardRoutes(dir = APP_DASHBOARD, prefix = "") {
  const routes = new Set();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const nested of collectDashboardRoutes(full, `${prefix}/${entry.name}`)) {
        routes.add(nested);
      }
    } else if (entry.name === "page.tsx") {
      routes.add(prefix || "/");
    }
  }
  return routes;
}

const mocks = { "lucide-react": iconStub };
const nav = loadTs("src/constants/nav.ts", mocks);
const rbac = loadTs("src/lib/rbac.ts", mocks);
const search = loadTs("src/services/search/search.service.ts", mocks);

const superAdmin = {
  id: "sa-1",
  name: "Super Admin",
  email: "sa@school.test",
  roles: ["SUPER_GROUP_ADMIN"],
  organizationId: "org-dev-smrgs",
  authorizedBranchIds: ["Main Branch", "City Branch"],
};

const superAdminNoOrg = {
  ...superAdmin,
  organizationId: null,
};

const makeUser = (role) => ({
  id: `user-${role}`,
  name: role,
  email: `${role.toLowerCase()}@school.test`,
  roles: [role],
  organizationId: "org-dev-smrgs",
  authorizedBranchIds: ["Main Branch"],
});

test("1. All sidebar navItems resolve to real dashboard routes with no removed 404s or fake chevrons", () => {
  const existingRoutes = collectDashboardRoutes();
  const removedRoutes = [
    "/expenses",
    "/certificates",
    "/inventory",
    "/gate-pass",
    "/events",
    "/medical",
  ];

  assert.equal(nav.navItems.length, 16);

  for (const item of nav.navItems) {
    assert.ok(
      existingRoutes.has(item.href),
      `Sidebar item "${item.title}" points to missing route: ${item.href}`,
    );
    assert.equal(
      "chevron" in item,
      false,
      `Sidebar item "${item.title}" should not expose misleading chevron without submenu`,
    );
  }

  for (const removed of removedRoutes) {
    assert.equal(
      nav.navItems.some((item) => item.href === removed),
      false,
      `Removed 404 route should not be in navItems: ${removed}`,
    );
  }
});

test("2. /parents visibility in sidebar matches existing RBAC rules", () => {
  const authorizedRoles = [
    "SUPER_GROUP_ADMIN",
    "CITY_REGIONAL_HEAD",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "ACCOUNTANT",
    "PARENT_GUARDIAN",
  ];
  const deniedRoles = [
    "TEACHER",
    "HR_MANAGER",
    "LIBRARIAN",
    "TRANSPORT_MANAGER",
    "FRONT_DESK_GATE_SECURITY",
    "STUDENT",
  ];

  for (const role of authorizedRoles) {
    const visible = nav.navItems.filter((item) =>
      rbac.canAccessRoute(makeUser(role), item.href),
    );
    assert.ok(
      visible.some((item) => item.href === "/parents"),
      `Expected ${role} to see /parents in sidebar`,
    );
  }

  for (const role of deniedRoles) {
    const visible = nav.navItems.filter((item) =>
      rbac.canAccessRoute(makeUser(role), item.href),
    );
    assert.equal(
      visible.some((item) => item.href === "/parents"),
      false,
      `Expected ${role} NOT to see /parents in sidebar`,
    );
  }
});

test("3. TEACHER cannot access /students/registers and students-manager gates the Registers link", () => {
  const teacher = makeUser("TEACHER");
  assert.equal(rbac.canAccessRoute(teacher, "/students"), true);
  assert.equal(rbac.canAccessRoute(teacher, "/students/registers"), false);

  for (const role of ["SUPER_GROUP_ADMIN", "CITY_REGIONAL_HEAD", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"]) {
    assert.equal(
      rbac.canAccessRoute(makeUser(role), "/students/registers"),
      true,
      `Expected ${role} to access /students/registers`,
    );
  }

  const studentsManagerSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/students/students-manager.tsx"),
    "utf8",
  );
  assert.match(studentsManagerSrc, /canAccessRoute\(user,\s*"\/students\/registers"\)/);
  assert.match(studentsManagerSrc, /canViewRegisters\s*\?/);
});

test("4. Global Search indexes implemented authorized routes only and enforces organizationId", () => {
  const existingRoutes = collectDashboardRoutes();

  // Fail closed when unauthenticated
  assert.deepEqual(search.searchMenus("", null), []);

  // Super Admin with orgId sees all implemented searchable routes
  const saResults = search.searchMenus("", superAdmin);
  const saHrefs = new Set(saResults.map((r) => r.href));

  for (const required of [
    "/admissions",
    "/parents",
    "/workspace",
    "/students/registers",
    "/settings/users",
    "/settings/users/register",
    "/settings/branches",
    "/settings/organization",
  ]) {
    assert.ok(saHrefs.has(required), `Global Search missing route: ${required}`);
  }

  for (const href of saHrefs) {
    assert.ok(existingRoutes.has(href), `Global Search returned missing route: ${href}`);
  }

  // Super Admin missing organizationId must not see org-scoped Settings sub-routes
  const noOrgHrefs = new Set(search.searchMenus("", superAdminNoOrg).map((r) => r.href));
  assert.equal(noOrgHrefs.has("/settings/branches"), false);
  assert.equal(noOrgHrefs.has("/settings/organization"), false);

  // Teacher must not see admin, registers, admissions, parents, or settings routes
  const teacherHrefs = new Set(search.searchMenus("", makeUser("TEACHER")).map((r) => r.href));
  assert.deepEqual([...teacherHrefs].sort(), ["/students", "/workspace"]);

  // Parent must not see settings or staff routes
  const parentHrefs = new Set(search.searchMenus("", makeUser("PARENT_GUARDIAN")).map((r) => r.href));
  assert.deepEqual([...parentHrefs].sort(), ["/parents", "/workspace"]);
});

test("5. Settings hub, dashboard quick actions, layout streaming, and auth redirects are wired correctly", () => {
  const settingsPageSrc = fs.readFileSync(
    path.join(APP_DASHBOARD, "settings/page.tsx"),
    "utf8",
  );
  for (const href of [
    "/settings/users",
    "/settings/users/register",
    "/settings/branches",
    "/settings/organization",
  ]) {
    assert.ok(
      settingsPageSrc.includes(`"${href}"`),
      `Settings hub missing link to ${href}`,
    );
  }

  const usersPageSrc = fs.readFileSync(
    path.join(APP_DASHBOARD, "settings/users/page.tsx"),
    "utf8",
  );
  const registerPageSrc = fs.readFileSync(
    path.join(APP_DASHBOARD, "settings/users/register/page.tsx"),
    "utf8",
  );
  assert.match(usersPageSrc, /if \(!user\)\s*\{\s*redirect\("\/login"\);/);
  assert.match(registerPageSrc, /if \(!user\)\s*\{\s*redirect\("\/login"\);/);

  const superAdminSectionSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/super-admin-section.tsx"),
    "utf8",
  );
  assert.match(superAdminSectionSrc, /href="\/settings\/branches"/);
  assert.match(superAdminSectionSrc, /href="\/settings\/organization"/);
  assert.equal(superAdminSectionSrc.includes("Route pending"), false);

  const infoPanelsSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/info-panels.tsx"),
    "utf8",
  );
  assert.match(infoPanelsSrc, /<Link href="\/reports"/);
  assert.equal(infoPanelsSrc.includes('href="#"'), false);

  const layoutSrc = fs.readFileSync(
    path.join(APP_DASHBOARD, "layout.tsx"),
    "utf8",
  );
  const templateChildrenMatches = (
    layoutSrc.match(/<DashboardTemplate>\{children\}<\/DashboardTemplate>/g) ?? []
  ).length;
  assert.equal(
    templateChildrenMatches,
    1,
    `DashboardTemplate must wrap {children} exactly once, found ${templateChildrenMatches}`,
  );
  assert.match(layoutSrc, /fallback=\{<DashboardLayoutFallback \/>\}/);
  assert.equal(layoutSrc.includes("user={null}"), false);
});
