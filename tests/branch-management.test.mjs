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

function setupEnv(currentUserRef = { current: null }) {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  delete globalThis.__devOrgState;

  const revalidated = [];
  const mocks = {
    "next/cache": {
      revalidatePath: (target) => {
        revalidated.push(target);
      },
    },
    "@/lib/auth-session": {
      getCurrentUser: async () => currentUserRef.current,
    },
  };

  const cache = new Map();
  const authStore = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const orgStore = loadTs("src/services/dev/dev-organization.store.ts", mocks, cache);
  const orgService = loadTs(
    "src/services/organization/organization.service.ts",
    mocks,
    cache,
  );
  const actions = loadTs(
    "src/app/(dashboard)/settings/branches/actions.ts",
    mocks,
    cache,
  );
  const rbac = loadTs("src/lib/rbac.ts", mocks, cache);
  const studentSchema = loadTs("src/schemas/students/student.schema.ts", mocks, cache);

  const owner = {
    id: "owner-1",
    name: "School Owner",
    email: "owner@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: authStore.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  return {
    authStore,
    orgStore,
    orgService,
    actions,
    rbac,
    studentSchema,
    owner,
    revalidated,
  };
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
    code: "MAIN-01",
    cityId: "city-other-1",
    regionId: "reg-other-1",
    isActive: true,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  });
}

test("1. Non-SUPER_GROUP_ADMIN and unauthenticated users are denied on every branch action", async () => {
  const userRef = { current: null };
  const { actions, owner } = setupEnv(userRef);

  const validCreate = {
    name: "North Campus",
    code: "NORTH-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  };

  // Unauthenticated
  for (const res of [
    await actions.createBranchAction(validCreate),
    await actions.updateBranchAction("br-dev-001", validCreate),
    await actions.setBranchActiveAction("br-dev-001", { isActive: false }),
  ]) {
    assert.equal(res.ok, false);
    assert.equal(res.code, "UNAUTHENTICATED");
  }

  // Non-SUPER_GROUP_ADMIN roles (including SCHOOL_ADMIN and CITY_REGIONAL_HEAD)
  for (const role of ["SCHOOL_ADMIN", "CITY_REGIONAL_HEAD", "PRINCIPAL", "TEACHER"]) {
    userRef.current = { ...owner, roles: [role] };
    for (const res of [
      await actions.createBranchAction(validCreate),
      await actions.updateBranchAction("br-dev-001", validCreate),
      await actions.setBranchActiveAction("br-dev-001", { isActive: true }),
      await actions.setBranchActiveAction("br-dev-001", { isActive: false }),
    ]) {
      assert.equal(res.ok, false);
      assert.equal(res.code, "FORBIDDEN");
    }
  }
});

test("2. Missing organizationId is denied on every branch action", async () => {
  const userRef = { current: null };
  const { actions, owner } = setupEnv(userRef);

  const validPayload = {
    name: "Blocked Branch",
    code: "BLK-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  };

  for (const missingOrg of [undefined, null, "", "   "]) {
    userRef.current = { ...owner, organizationId: missingOrg };
    for (const res of [
      await actions.createBranchAction(validPayload),
      await actions.updateBranchAction("br-dev-001", validPayload),
      await actions.setBranchActiveAction("br-dev-001", { isActive: true }),
      await actions.setBranchActiveAction("br-dev-001", { isActive: false }),
    ]) {
      assert.equal(res.ok, false);
      assert.equal(res.code, "FORBIDDEN");
    }
  }
});

test("3. Cross-organization branch access is denied in actions and service", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner } = setupEnv(userRef);
  userRef.current = owner;

  // Initialize store and seed foreign org
  const initialList = await orgService.listOrganizationBranches(owner);
  assert.equal(initialList.ok, true);
  seedForeignOrg("org-foreign");

  // Foreign branch never appears in own list
  const ownList = await orgService.listOrganizationBranches(owner);
  assert.equal(ownList.ok, true);
  assert.equal(ownList.data.some((b) => b.id === "br-other-001"), false);

  // Reading foreign branch returns NOT_FOUND
  const readForeign = await orgService.getOrganizationBranchById(owner, "br-other-001");
  assert.equal(readForeign.ok, false);
  assert.equal(readForeign.code, "NOT_FOUND");

  // Updating foreign branch returns NOT_FOUND
  const updateForeign = await actions.updateBranchAction("br-other-001", {
    name: "Hijacked",
    code: "HIJACK-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(updateForeign.ok, false);
  assert.equal(updateForeign.code, "NOT_FOUND");

  // Deactivating or activating foreign branch returns NOT_FOUND (not UNAVAILABLE, no leak)
  const deactivateForeign = await actions.setBranchActiveAction("br-other-001", {
    isActive: false,
  });
  assert.equal(deactivateForeign.ok, false);
  assert.equal(deactivateForeign.code, "NOT_FOUND");

  const activateForeign = await actions.setBranchActiveAction("br-other-001", {
    isActive: true,
  });
  assert.equal(activateForeign.ok, false);
  assert.equal(activateForeign.code, "NOT_FOUND");

  // Creating branch with foreign region/city is rejected
  const crossGeo = await actions.createBranchAction({
    name: "Cross Geo Campus",
    code: "GEO-01",
    regionId: "reg-other-1",
    cityId: "city-other-1",
  });
  assert.equal(crossGeo.ok, false);
  assert.equal(crossGeo.code, "VALIDATION");
});

test("4. Create branch validation checks required fields, formats, city/region mismatch, and normalization", async () => {
  const userRef = { current: null };
  const { actions, owner, revalidated } = setupEnv(userRef);
  userRef.current = owner;

  // Missing required fields
  const emptyRes = await actions.createBranchAction({});
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.code, "VALIDATION");
  assert.ok(emptyRes.fieldErrors?.name);
  assert.ok(emptyRes.fieldErrors?.code);
  assert.ok(emptyRes.fieldErrors?.regionId);
  assert.ok(emptyRes.fieldErrors?.cityId);

  // Invalid code, phone, email, postal code
  const invalidFormat = await actions.createBranchAction({
    name: "Bad Campus",
    code: "!",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
    address: { postalCode: "1234" },
    contact: { phone: "123", email: "not-an-email" },
  });
  assert.equal(invalidFormat.ok, false);
  assert.equal(invalidFormat.code, "VALIDATION");
  assert.ok(invalidFormat.fieldErrors?.code);
  assert.ok(invalidFormat.fieldErrors?.["address.postalCode"]);
  assert.ok(invalidFormat.fieldErrors?.["contact.phone"]);
  assert.ok(invalidFormat.fieldErrors?.["contact.email"]);

  // City/region mismatch
  const mismatch = await actions.createBranchAction({
    name: "Mismatch Campus",
    code: "MIS-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-kanpur", // belongs to reg-dev-central
  });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, "VALIDATION");

  // Valid creation normalizes code and email and revalidates route
  const created = await actions.createBranchAction({
    name: "  South Wing Campus  ",
    code: " south_03 ",
    regionId: "reg-dev-central",
    cityId: "city-dev-kanpur",
    address: { line1: " 42 Mall Road ", postalCode: "208001" },
    contact: { phone: "9876543210", email: "SOUTH@SCHOOL.TEST" },
  });
  assert.equal(created.ok, true);
  assert.equal(created.data.name, "South Wing Campus");
  assert.equal(created.data.code, "SOUTH-03");
  assert.equal(created.data.organizationId, owner.organizationId);
  assert.equal(created.data.contact.email, "south@school.test");
  assert.equal(created.data.isActive, true);
  assert.ok(revalidated.includes("/settings/branches"));
});

test("5. Duplicate branch codes are rejected on create and update (normalized)", async () => {
  const userRef = { current: null };
  const { actions, owner } = setupEnv(userRef);
  userRef.current = owner;

  const dupCreate = await actions.createBranchAction({
    name: "Duplicate Campus",
    code: " main_01 ",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(dupCreate.ok, false);
  assert.equal(dupCreate.code, "CONFLICT");
  assert.ok(dupCreate.fieldErrors?.code);

  const dupUpdate = await actions.updateBranchAction("br-dev-002", {
    name: "City Campus",
    code: "main 01",
    regionId: "reg-dev-central",
    cityId: "city-dev-kanpur",
  });
  assert.equal(dupUpdate.ok, false);
  assert.equal(dupUpdate.code, "CONFLICT");
  assert.ok(dupUpdate.fieldErrors?.code);
});

test("6. Update cannot alter immutable id or organizationId and preserves immutable fields", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner, revalidated } = setupEnv(userRef);
  userRef.current = owner;

  const before = await orgService.getOrganizationBranchById(owner, "br-dev-001");
  assert.equal(before.ok, true);

  // Strict schema rejects injected immutable fields on create and update
  const injectCreate = await actions.createBranchAction({
    id: "custom-id",
    organizationId: "org-foreign",
    name: "Injected Campus",
    code: "INJ-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(injectCreate.ok, false);
  assert.equal(injectCreate.code, "VALIDATION");

  const injectUpdate = await actions.updateBranchAction("br-dev-001", {
    id: "br-hacked",
    organizationId: "org-foreign",
    name: "Main Campus Renamed",
    code: "MAIN-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(injectUpdate.ok, false);
  assert.equal(injectUpdate.code, "VALIDATION");

  // Valid update preserves id, organizationId, createdAt, isActive
  const updated = await actions.updateBranchAction("br-dev-001", {
    name: "Main Campus Updated",
    code: "MAIN-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.data.id, before.data.id);
  assert.equal(updated.data.organizationId, before.data.organizationId);
  assert.equal(updated.data.createdAt, before.data.createdAt);
  assert.equal(updated.data.isActive, before.data.isActive);
  assert.equal(updated.data.name, "Main Campus Updated");
  assert.ok(revalidated.includes("/settings/branches"));
});

test("7. Deactivation fails safely with UNAVAILABLE; reactivation succeeds without deleting records", async () => {
  const userRef = { current: null };
  const { actions, orgStore, orgService, owner, revalidated } = setupEnv(userRef);
  userRef.current = owner;

  // Attempt deactivation through Server Action — must fail safely without mutating status
  const deactivateRes = await actions.setBranchActiveAction("br-dev-001", {
    isActive: false,
  });
  assert.equal(deactivateRes.ok, false);
  assert.equal(deactivateRes.code, "UNAVAILABLE");
  assert.match(deactivateRes.message, /dependency checks/i);

  const stillActive = await orgService.getOrganizationBranchById(owner, "br-dev-001");
  assert.equal(stillActive.ok, true);
  assert.equal(stillActive.data.isActive, true);
  assert.equal(revalidated.length, 0);

  // Set branch inactive directly in dev store to verify reactivation flow
  const storeDeactivated = orgStore.setDevBranchActive(
    owner.organizationId,
    "br-dev-002",
    false,
  );
  assert.equal(storeDeactivated.ok, true);
  assert.equal(storeDeactivated.data.isActive, false);

  const reactivated = await actions.setBranchActiveAction("br-dev-002", {
    isActive: true,
  });
  assert.equal(reactivated.ok, true);
  assert.equal(reactivated.data.isActive, true);
  assert.equal(reactivated.data.id, "br-dev-002");
  assert.ok(revalidated.includes("/settings/branches"));

  // Verify no branch records were hard-deleted
  const allBranches = await orgService.listOrganizationBranches(owner);
  assert.equal(allBranches.ok, true);
  assert.equal(allBranches.data.length, 2);
});

test("8. Production mode fails closed across branch service and server actions", async () => {
  const userRef = { current: null };
  const { actions, orgService, orgStore, owner } = setupEnv(userRef);
  userRef.current = owner;
  process.env.NODE_ENV = "production";

  assert.equal(orgStore.getDevOrganization(owner.organizationId), null);
  assert.deepEqual(orgStore.listDevBranches(owner.organizationId), []);

  assert.equal((await orgService.listOrganizationBranches(owner)).code, "UNAVAILABLE");
  assert.equal(
    (
      await actions.createBranchAction({
        name: "Prod Campus",
        code: "PRD-01",
        regionId: "reg-dev-north",
        cityId: "city-dev-lucknow",
      })
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (
      await actions.updateBranchAction("br-dev-001", {
        name: "Prod Rename",
        code: "MAIN-01",
        regionId: "reg-dev-north",
        cityId: "city-dev-lucknow",
      })
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await actions.setBranchActiveAction("br-dev-001", { isActive: false })).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await actions.setBranchActiveAction("br-dev-001", { isActive: true })).code,
    "UNAVAILABLE",
  );
});

test("9. Existing authorizedBranchIds and DEMO_BRANCHES behavior remain unchanged", () => {
  const { authStore, rbac, studentSchema } = setupEnv({ current: null });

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

  assert.deepEqual(
    rbac.getRegisterableBranches(authUser, branches).map((b) => b.id),
    ["Main Branch", "City Branch"],
  );
  assert.equal(rbac.canRegisterInBranch(authUser, "Main Branch", branches), true);
  assert.equal(rbac.canRegisterInBranch(authUser, "Unknown Branch", branches), false);

  const restricted = { ...authUser, authorizedBranchIds: ["Main Branch"] };
  assert.equal(rbac.canRegisterInBranch(restricted, "Main Branch", branches), true);
  assert.equal(rbac.canRegisterInBranch(restricted, "City Branch", branches), false);
});
