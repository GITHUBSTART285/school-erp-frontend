import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const repoRequire = createRequire(path.join(ROOT, "package.json"));
const ts = repoRequire("typescript");

function loadTs(relPath, cache = new Map()) {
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
    if (spec.startsWith("@/")) {
      const base = path.join(SRC, spec.slice(2));
      for (const candidate of [base + ".ts", base + ".tsx", path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, cache);
      }
      throw new Error(`Cannot resolve @/ import: ${spec}`);
    }
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(fullPath), spec);
      for (const candidate of [base + ".ts", base + ".tsx", path.join(base, "index.ts")]) {
        if (fs.existsSync(candidate)) return loadTs(candidate, cache);
      }
      throw new Error(`Cannot resolve relative import: ${spec}`);
    }
    return repoRequire(spec);
  };

  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

function resetEnv() {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  delete globalThis.__devOrgState;

  const cache = new Map();
  const authStore = loadTs("src/services/dev/dev-auth.store.ts", cache);
  const orgStore = loadTs("src/services/dev/dev-organization.store.ts", cache);
  const orgService = loadTs("src/services/organization/organization.service.ts", cache);
  const rbac = loadTs("src/lib/rbac.ts", cache);
  const branchSchema = loadTs("src/schemas/organization/branch.schema.ts", cache);
  const studentSchema = loadTs("src/schemas/students/student.schema.ts", cache);

  const owner = {
    id: "owner-1",
    name: "School Owner",
    email: "owner@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: authStore.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  return { authStore, orgStore, orgService, rbac, branchSchema, studentSchema, owner };
}

function seedForeignOrg(orgId) {
  const state = globalThis.__devOrgState;
  state.organizations.push({
    id: orgId,
    name: "Other School Group",
    code: "OTHER",
    isActive: true,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  });
  state.regions.push({
    id: "reg-other-1",
    organizationId: orgId,
    name: "Other Region",
    code: "OTH-R",
  });
  state.cities.push({
    id: "city-other-1",
    organizationId: orgId,
    regionId: "reg-other-1",
    name: "Other City",
  });
  state.branches.push({
    id: "br-other-001",
    organizationId: orgId,
    name: "Foreign Branch",
    code: "MAIN-01", // Intentionally matches dev org code
    cityId: "city-other-1",
    regionId: "reg-other-1",
    isActive: true,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  });
}

test("1. Organization ownership isolation: owner manages own multi-city branches only", async () => {
  const { orgService, owner } = resetEnv();

  const orgRes = await orgService.getMyOrganization(owner);
  assert.equal(orgRes.ok, true);
  assert.equal(orgRes.data.id, owner.organizationId);

  const listBefore = await orgService.listOrganizationBranches(owner);
  assert.equal(listBefore.ok, true);
  assert.equal(listBefore.data.length, 2);
  assert.ok(listBefore.data.every((b) => b.organizationId === owner.organizationId));

  // Create a new branch in a different city/region of the same org
  const created = await orgService.createOrganizationBranch(owner, {
    name: "West Wing Campus",
    code: " west_02 ",
    regionId: "reg-dev-central",
    cityId: "city-dev-kanpur",
    address: { line1: "12 Civil Lines", postalCode: "208001" },
    contact: { phone: "9876543210", email: "WEST@SCHOOL.TEST" },
  });
  assert.equal(created.ok, true);
  assert.equal(created.data.organizationId, owner.organizationId);
  assert.equal(created.data.code, "WEST-02");
  assert.notEqual(created.data.id, created.data.name);
  assert.equal(created.data.contact.email, "west@school.test");
  assert.equal(created.data.isActive, true);

  // Soft deactivate and reactivate safely
  const deactivated = await orgService.setOrganizationBranchActive(owner, created.data.id, { isActive: false });
  assert.equal(deactivated.ok, true);
  assert.equal(deactivated.data.isActive, false);
  const reactivated = await orgService.setOrganizationBranchActive(owner, created.data.id, { isActive: true });
  assert.equal(reactivated.ok, true);
  assert.equal(reactivated.data.isActive, true);
});

test("2. Cross-organization branch access is strictly denied", async () => {
  const { orgService, owner } = resetEnv();
  await orgService.listOrganizationBranches(owner); // Initialize dev store
  seedForeignOrg("org-foreign");

  const foreignOwner = {
    id: "owner-foreign",
    name: "Foreign Owner",
    email: "owner@other.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: ["br-other-001"],
  };

  // Owner cannot see foreign branch in list
  const ownBranches = await orgService.listOrganizationBranches(owner);
  assert.equal(ownBranches.ok, true);
  assert.equal(ownBranches.data.some((b) => b.id === "br-other-001"), false);

  // Owner cannot read, update, or deactivate foreign branch by ID
  const readForeign = await orgService.getOrganizationBranchById(owner, "br-other-001");
  assert.equal(readForeign.ok, false);
  assert.equal(readForeign.code, "NOT_FOUND");

  const updateForeign = await orgService.updateOrganizationBranch(owner, "br-other-001", {
    name: "Hijacked",
    code: "HIJACK-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(updateForeign.ok, false);
  assert.equal(updateForeign.code, "NOT_FOUND");

  const deactivateForeign = await orgService.setOrganizationBranchActive(owner, "br-other-001", { isActive: false });
  assert.equal(deactivateForeign.ok, false);
  assert.equal(deactivateForeign.code, "NOT_FOUND");

  // Owner cannot attach a branch to a foreign region/city
  const crossGeo = await orgService.createOrganizationBranch(owner, {
    name: "Cross Geo Branch",
    code: "GEO-01",
    regionId: "reg-other-1",
    cityId: "city-other-1",
  });
  assert.equal(crossGeo.ok, false);
  assert.equal(crossGeo.code, "VALIDATION");

  // Foreign owner still sees their untouched branch
  const checkForeign = await orgService.getOrganizationBranchById(foreignOwner, "br-other-001");
  assert.equal(checkForeign.ok, true);
  assert.equal(checkForeign.data.name, "Foreign Branch");
  assert.equal(checkForeign.data.isActive, true);
});

test("3. Missing organization identity and non-owner roles fail closed", async () => {
  const { orgService, owner } = resetEnv();

  const unauth = await orgService.listOrganizationBranches(null);
  assert.equal(unauth.ok, false);
  assert.equal(unauth.code, "UNAUTHENTICATED");

  const nonOwner = await orgService.listOrganizationBranches({
    ...owner,
    roles: ["SCHOOL_ADMIN"],
  });
  assert.equal(nonOwner.ok, false);
  assert.equal(nonOwner.code, "FORBIDDEN");

  for (const missingOrg of [undefined, null, "", "   "]) {
    const actor = { ...owner, organizationId: missingOrg };
    const res = await orgService.listOrganizationBranches(actor);
    assert.equal(res.ok, false);
    assert.equal(res.code, "FORBIDDEN");

    const createRes = await orgService.createOrganizationBranch(actor, {
      name: "Blocked",
      code: "BLK-01",
      regionId: "reg-dev-north",
      cityId: "city-dev-lucknow",
    });
    assert.equal(createRes.ok, false);
    assert.equal(createRes.code, "FORBIDDEN");
  }
});

test("4. Duplicate branch code is prevented within an organization (normalized), allowed across orgs", async () => {
  const { orgService, owner } = resetEnv();
  await orgService.listOrganizationBranches(owner);
  seedForeignOrg("org-foreign"); // Also uses MAIN-01

  // Duplicate with different case and whitespace/underscore
  const dup = await orgService.createOrganizationBranch(owner, {
    name: "Duplicate Code Branch",
    code: " main_01 ",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, "CONFLICT");
  assert.ok(dup.fieldErrors?.code);

  // Updating br-dev-002 to br-dev-001's code must fail
  const dupUpdate = await orgService.updateOrganizationBranch(owner, "br-dev-002", {
    name: "City Campus",
    code: "main 01",
    regionId: "reg-dev-central",
    cityId: "city-dev-kanpur",
  });
  assert.equal(dupUpdate.ok, false);
  assert.equal(dupUpdate.code, "CONFLICT");
});

test("5. Immutable branch ID and organizationId cannot be altered on create or update", async () => {
  const { orgService, owner } = resetEnv();

  const before = await orgService.getOrganizationBranchById(owner, "br-dev-001");
  assert.equal(before.ok, true);

  // Injecting immutable fields on create must fail strict validation
  const injectCreate = await orgService.createOrganizationBranch(owner, {
    id: "custom-id",
    organizationId: "org-foreign",
    name: "Sneaky Branch",
    code: "SNK-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(injectCreate.ok, false);
  assert.equal(injectCreate.code, "VALIDATION");

  // Injecting immutable fields on update must fail strict validation
  const injectUpdate = await orgService.updateOrganizationBranch(owner, "br-dev-001", {
    id: "br-hacked",
    organizationId: "org-foreign",
    name: "Main Campus Renamed",
    code: "MAIN-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(injectUpdate.ok, false);
  assert.equal(injectUpdate.code, "VALIDATION");

  // Legitimate rename preserves immutable id, organizationId, createdAt, isActive
  const renamed = await orgService.updateOrganizationBranch(owner, "br-dev-001", {
    name: "Main Campus Renamed",
    code: "MAIN-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(renamed.ok, true);
  assert.equal(renamed.data.id, before.data.id);
  assert.equal(renamed.data.organizationId, before.data.organizationId);
  assert.equal(renamed.data.createdAt, before.data.createdAt);
  assert.equal(renamed.data.isActive, before.data.isActive);
  assert.equal(renamed.data.name, "Main Campus Renamed");
});

test("6. Production mode never uses the development store and fails closed", async () => {
  const { orgService, orgStore, authStore, owner } = resetEnv();
  process.env.NODE_ENV = "production";

  assert.equal(authStore.isDevAuthEnabled(), false);
  assert.equal(orgStore.getDevOrganization(owner.organizationId), null);
  assert.deepEqual(orgStore.listDevBranches(owner.organizationId), []);

  const listRes = await orgService.listOrganizationBranches(owner);
  assert.equal(listRes.ok, false);
  assert.equal(listRes.code, "UNAVAILABLE");

  const createRes = await orgService.createOrganizationBranch(owner, {
    name: "Prod Branch",
    code: "PRD-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(createRes.ok, false);
  assert.equal(createRes.code, "UNAVAILABLE");
});

test("7. Existing branch authorization behavior and DEMO_BRANCHES remain unchanged", () => {
  const { authStore, rbac, studentSchema } = resetEnv();

  assert.deepEqual(studentSchema.DEMO_BRANCHES, ["Main Branch", "City Branch"]);

  const sa = authStore.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "sa@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  assert.equal(sa.ok, true);
  assert.equal(sa.user.organizationId, authStore.DEV_ORGANIZATION_ID);
  assert.deepEqual(sa.user.authorizedBranchIds, ["Main Branch", "City Branch"]);

  const branches = authStore.getDevBranches();
  const authUser = authStore.verifyDevCredentials("SUPERADMIN", "StrongPassword@1");
  assert.ok(authUser);
  assert.equal(authUser.organizationId, authStore.DEV_ORGANIZATION_ID);

  // Full authorized branches remain accessible to Super Admin
  assert.deepEqual(
    rbac.getRegisterableBranches(authUser, branches).map((b) => b.id),
    ["Main Branch", "City Branch"],
  );
  assert.equal(rbac.canRegisterInBranch(authUser, "Main Branch", branches), true);
  assert.equal(rbac.canRegisterInBranch(authUser, "Unknown Branch", branches), false);

  // Restricted Super Admin still limited strictly to authorizedBranchIds
  const limited = { ...authUser, authorizedBranchIds: ["Main Branch"] };
  assert.equal(rbac.canRegisterInBranch(limited, "Main Branch", branches), true);
  assert.equal(rbac.canRegisterInBranch(limited, "City Branch", branches), false);
});
