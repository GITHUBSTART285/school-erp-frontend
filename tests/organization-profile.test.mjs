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
    "src/app/(dashboard)/settings/organization/actions.ts",
    mocks,
    cache,
  );
  const branchActions = loadTs(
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
    branchActions,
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
    name: "Foreign School Group",
    code: "FOREIGN",
    address: { line1: "1 Foreign Road", city: "Delhi", state: "Delhi", postalCode: "110001" },
    contact: { phone: "9999999999", email: "info@foreign.test" },
    isActive: true,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  });
}

test("1. Non-Super Admin and unauthenticated users are denied", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner } = setupEnv(userRef);

  const unauthRead = await orgService.getMyOrganization(null);
  assert.equal(unauthRead.ok, false);
  assert.equal(unauthRead.code, "UNAUTHENTICATED");

  const unauthUpdate = await actions.updateOrganizationProfileAction({
    name: "Blocked Org",
  });
  assert.equal(unauthUpdate.ok, false);
  assert.equal(unauthUpdate.code, "UNAUTHENTICATED");

  for (const role of [
    "CITY_REGIONAL_HEAD",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "TEACHER",
    "ACCOUNTANT",
    "STUDENT",
  ]) {
    const actor = { ...owner, roles: [role] };
    userRef.current = actor;

    const readRes = await orgService.getMyOrganization(actor);
    assert.equal(readRes.ok, false);
    assert.equal(readRes.code, "FORBIDDEN");

    const updateRes = await actions.updateOrganizationProfileAction({
      name: "Blocked Org",
    });
    assert.equal(updateRes.ok, false);
    assert.equal(updateRes.code, "FORBIDDEN");
  }
});

test("2. Missing organization identity is denied on read and update", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner } = setupEnv(userRef);

  for (const missingOrg of [undefined, null, "", "   "]) {
    const actor = { ...owner, organizationId: missingOrg };
    userRef.current = actor;

    const readRes = await orgService.getMyOrganization(actor);
    assert.equal(readRes.ok, false);
    assert.equal(readRes.code, "FORBIDDEN");

    const updateRes = await actions.updateOrganizationProfileAction({
      name: "Blocked Org",
    });
    assert.equal(updateRes.ok, false);
    assert.equal(updateRes.code, "FORBIDDEN");
  }
});

test("3. Cross-organization profile access is denied and strictly isolated", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner } = setupEnv(userRef);
  userRef.current = owner;

  // Initialize dev store and seed foreign org
  const initialRead = await orgService.getMyOrganization(owner);
  assert.equal(initialRead.ok, true);
  seedForeignOrg("org-foreign");

  const foreignOwner = {
    id: "owner-foreign",
    name: "Foreign Owner",
    email: "owner@foreign.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: [],
  };

  // Attempting to pass foreign organizationId in client payload is strictly rejected
  const spoofAttempt = await actions.updateOrganizationProfileAction({
    organizationId: "org-foreign",
    name: "Hijacked Org",
  });
  assert.equal(spoofAttempt.ok, false);
  assert.equal(spoofAttempt.code, "VALIDATION");

  // Legitimate update by owner only mutates owner's organization
  const ownUpdate = await actions.updateOrganizationProfileAction({
    name: "Shri M. Raizada Global School Updated",
  });
  assert.equal(ownUpdate.ok, true);
  assert.equal(ownUpdate.data.id, owner.organizationId);

  const foreignAfter = await orgService.getMyOrganization(foreignOwner);
  assert.equal(foreignAfter.ok, true);
  assert.equal(foreignAfter.data.name, "Foreign School Group");
  assert.equal(foreignAfter.data.code, "FOREIGN");

  // Unknown organizationId on actor returns NOT_FOUND
  const unknownOwner = { ...owner, organizationId: "org-does-not-exist" };
  userRef.current = unknownOwner;
  assert.equal((await orgService.getMyOrganization(unknownOwner)).code, "NOT_FOUND");
  assert.equal(
    (await actions.updateOrganizationProfileAction({ name: "Ghost Org" })).code,
    "NOT_FOUND",
  );
});

test("4. Organization profile can be read by its owner", async () => {
  const { orgService, owner } = setupEnv();

  const res = await orgService.getMyOrganization(owner);
  assert.equal(res.ok, true);
  assert.equal(res.data.id, owner.organizationId);
  assert.equal(res.data.name, "Shri M. Raizada Global School");
  assert.equal(res.data.code, "SMRGS");
  assert.equal(res.data.isActive, true);
  assert.ok(res.data.createdAt);
  assert.ok(res.data.updatedAt);
});

test("5. Valid profile updates work, normalize fields, and revalidate route", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner, revalidated } = setupEnv(userRef);
  userRef.current = owner;

  const before = await orgService.getMyOrganization(owner);
  assert.equal(before.ok, true);

  const updateRes = await actions.updateOrganizationProfileAction({
    name: "  SM Raizada Global Schools  ",
    address: {
      line1: " 12 Institutional Area ",
      line2: " Gomti Nagar ",
      city: " Lucknow ",
      state: " Uttar Pradesh ",
      postalCode: "226010",
    },
    contact: {
      phone: "9876543210",
      email: "OFFICE@SCHOOL.TEST",
    },
  });

  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.name, "SM Raizada Global Schools");
  assert.deepEqual(updateRes.data.address, {
    line1: "12 Institutional Area",
    line2: "Gomti Nagar",
    city: "Lucknow",
    state: "Uttar Pradesh",
    postalCode: "226010",
  });
  assert.deepEqual(updateRes.data.contact, {
    phone: "9876543210",
    email: "office@school.test",
  });
  assert.ok(revalidated.includes("/settings/organization"));

  // Reading back returns cloned persisted dev data
  const after = await orgService.getMyOrganization(owner);
  assert.equal(after.ok, true);
  assert.equal(after.data.name, "SM Raizada Global Schools");
  assert.equal(after.data.contact.email, "office@school.test");

  // Optional address and contact can be cleared cleanly
  const clearedRes = await actions.updateOrganizationProfileAction({
    name: "SM Raizada Global Schools",
    address: undefined,
    contact: undefined,
  });
  assert.equal(clearedRes.ok, true);
  assert.equal(clearedRes.data.address, undefined);
  assert.equal(clearedRes.data.contact, undefined);
});

test("6. Invalid profile data is rejected with field-level errors", async () => {
  const userRef = { current: null };
  const { actions, owner } = setupEnv(userRef);
  userRef.current = owner;

  const emptyName = await actions.updateOrganizationProfileAction({ name: " " });
  assert.equal(emptyName.ok, false);
  assert.equal(emptyName.code, "VALIDATION");
  assert.ok(emptyName.fieldErrors?.name);

  const badDetails = await actions.updateOrganizationProfileAction({
    name: "Valid Name",
    address: { postalCode: "1234" },
    contact: { phone: "12345", email: "not-an-email" },
  });
  assert.equal(badDetails.ok, false);
  assert.equal(badDetails.code, "VALIDATION");
  assert.ok(badDetails.fieldErrors?.["address.postalCode"]);
  assert.ok(badDetails.fieldErrors?.["contact.phone"]);
  assert.ok(badDetails.fieldErrors?.["contact.email"]);
});

test("7. organizationId and immutable/server-managed fields cannot be changed", async () => {
  const userRef = { current: null };
  const { actions, orgService, owner } = setupEnv(userRef);
  userRef.current = owner;

  const before = await orgService.getMyOrganization(owner);
  assert.equal(before.ok, true);

  for (const injected of [
    { id: "org-hacked" },
    { organizationId: "org-other" },
    { code: "HACKED" },
    { ownerId: "other-owner" },
    { isActive: false },
    { createdAt: "2000-01-01T00:00:00.000Z" },
    { updatedAt: "2000-01-01T00:00:00.000Z" },
  ]) {
    const res = await actions.updateOrganizationProfileAction({
      name: "Attempted Override",
      ...injected,
    });
    assert.equal(res.ok, false, `Expected strict rejection for ${JSON.stringify(injected)}`);
    assert.equal(res.code, "VALIDATION");
  }

  // Legitimate update preserves id, code, isActive, and createdAt
  const valid = await actions.updateOrganizationProfileAction({
    name: "Legitimate Rename",
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data.id, before.data.id);
  assert.equal(valid.data.code, before.data.code);
  assert.equal(valid.data.isActive, before.data.isActive);
  assert.equal(valid.data.createdAt, before.data.createdAt);
  assert.equal(valid.data.name, "Legitimate Rename");
});

test("8. Production mode fails closed across store, service, and server action", async () => {
  const userRef = { current: null };
  const { actions, orgService, orgStore, owner } = setupEnv(userRef);
  userRef.current = owner;
  process.env.NODE_ENV = "production";

  assert.equal(orgStore.getDevOrganization(owner.organizationId), null);
  assert.equal(
    orgStore.updateDevOrganization(owner.organizationId, { name: "Prod Org" }).code,
    "UNAVAILABLE",
  );
  assert.equal((await orgService.getMyOrganization(owner)).code, "UNAVAILABLE");
  assert.equal(
    (await orgService.updateMyOrganization(owner, { name: "Prod Org" })).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await actions.updateOrganizationProfileAction({ name: "Prod Org" })).code,
    "UNAVAILABLE",
  );
});

test("9. Existing branch management and authorizedBranchIds behavior remain unchanged", async () => {
  const userRef = { current: null };
  const { authStore, orgService, branchActions, rbac, studentSchema, owner } =
    setupEnv(userRef);
  userRef.current = owner;

  assert.deepEqual(studentSchema.DEMO_BRANCHES, ["Main Branch", "City Branch"]);

  const branchesBefore = await orgService.listOrganizationBranches(owner);
  assert.equal(branchesBefore.ok, true);
  assert.equal(branchesBefore.data.length, 2);

  // Branch creation still works and stays isolated to owner's org
  const created = await branchActions.createBranchAction({
    name: "East Campus",
    code: "EAST-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(created.ok, true);
  assert.equal(created.data.organizationId, owner.organizationId);

  // Existing authorizedBranchIds enforcement remains intact
  const sa = authStore.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "sa@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  assert.equal(sa.ok, true);
  const authUser = authStore.verifyDevCredentials("SUPERADMIN", "StrongPassword@1");
  assert.ok(authUser);

  const devBranches = authStore.getDevBranches();
  assert.deepEqual(
    rbac.getRegisterableBranches(authUser, devBranches).map((b) => b.id),
    ["Main Branch", "City Branch"],
  );
  const restricted = { ...authUser, authorizedBranchIds: ["Main Branch"] };
  assert.equal(rbac.canRegisterInBranch(restricted, "Main Branch", devBranches), true);
  assert.equal(rbac.canRegisterInBranch(restricted, "City Branch", devBranches), false);
});
