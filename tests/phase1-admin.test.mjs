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

function setupEnv() {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  delete globalThis.__devOrgState;
  delete globalThis.__devSchoolConfigState;

  const cache = new Map();
  const authStore = loadTs("src/services/dev/dev-auth.store.ts", {}, cache);
  const orgStore = loadTs("src/services/dev/dev-organization.store.ts", {}, cache);
  const orgService = loadTs("src/services/organization/organization.service.ts", {}, cache);
  const sessionService = loadTs("src/services/users/session-management.service.ts", {}, cache);
  const configService = loadTs("src/services/settings/school-config.service.ts", {}, cache);

  const owner = {
    id: "owner-1",
    name: "School Owner",
    email: "owner@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: authStore.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const foreignOwner = {
    id: "owner-2",
    name: "Foreign Owner",
    email: "foreign@other.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: [],
  };

  return { authStore, orgStore, orgService, sessionService, configService, owner, foreignOwner };
}

test("1. Regions & Cities CRUD, duplicate prevention, cross-org isolation, and production fail-closed", async () => {
  const { orgService, owner, foreignOwner } = setupEnv();

  // Create region with normalized code
  const reg = await orgService.createOrganizationRegion(owner, {
    name: "West Region",
    code: " west_01 ",
  });
  assert.equal(reg.ok, true);
  assert.equal(reg.data.code, "WEST-01");
  assert.equal(reg.data.organizationId, owner.organizationId);

  // Duplicate code prevented
  const dupReg = await orgService.createOrganizationRegion(owner, {
    name: "Another West",
    code: "west 01",
  });
  assert.equal(dupReg.ok, false);
  assert.equal(dupReg.code, "CONFLICT");

  // City created inside own region
  const city = await orgService.createOrganizationCity(owner, {
    name: "Prayagraj",
    regionId: reg.data.id,
  });
  assert.equal(city.ok, true);
  assert.equal(city.data.regionId, reg.data.id);

  // Duplicate city in same region rejected
  const dupCity = await orgService.createOrganizationCity(owner, {
    name: "prayagraj",
    regionId: reg.data.id,
  });
  assert.equal(dupCity.ok, false);
  assert.equal(dupCity.code, "CONFLICT");

  // Foreign org cannot update own region or city, nor create city inside own region
  assert.equal((await orgService.updateOrganizationRegion(foreignOwner, reg.data.id, { name: "Hijack", code: "HIJ" })).code, "NOT_FOUND");
  assert.equal((await orgService.updateOrganizationCity(foreignOwner, city.data.id, { name: "Hijack", regionId: reg.data.id })).code, "NOT_FOUND");

  // Non-Super-Admin denied
  assert.equal((await orgService.createOrganizationRegion({ ...owner, roles: ["SCHOOL_ADMIN"] }, { name: "Blocked", code: "BLK" })).code, "FORBIDDEN");

  // Production fails closed
  process.env.NODE_ENV = "production";
  assert.equal((await orgService.createOrganizationRegion(owner, { name: "Prod", code: "PRD" })).code, "UNAVAILABLE");
});

test("2. Session management hides raw tokens, isolates orgs, blocks self-revoke, and fails closed in production", async () => {
  const { authStore, sessionService, owner, foreignOwner } = setupEnv();

  const sa = authStore.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "sa@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  const teacher = authStore.registerDevUser({
    fullName: "Teacher One",
    email: "t1@school.test",
    mobileNumber: "9876543211",
    loginId: "TEACHER01",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(sa.ok, true);
  assert.equal(teacher.ok, true);

  const saToken = authStore.createDevSession(sa.user.id);
  const tToken = authStore.createDevSession(teacher.user.id);

  const listRes = await sessionService.listOrganizationSessions(owner, saToken);
  assert.equal(listRes.ok, true);
  assert.equal(listRes.data.length, 2);

  // Raw tokens must NEVER be present in summary objects
  for (const s of listRes.data) {
    assert.equal("token" in s, false);
    assert.notEqual(s.sessionId, saToken);
    assert.notEqual(s.sessionId, tToken);
  }

  const current = listRes.data.find((s) => s.isCurrent);
  const other = listRes.data.find((s) => !s.isCurrent);
  assert.ok(current && other);

  // Foreign org sees 0 sessions and cannot revoke
  const foreignList = await sessionService.listOrganizationSessions(foreignOwner);
  assert.equal(foreignList.ok, true);
  assert.equal(foreignList.data.length, 0);
  assert.equal((await sessionService.revokeOrganizationSession(foreignOwner, other.sessionId)).code, "NOT_FOUND");

  // Self-revoke blocked
  assert.equal((await sessionService.revokeOrganizationSession(owner, current.sessionId, saToken)).code, "FORBIDDEN");

  // Revoking teacher session succeeds and invalidates cookie lookup
  const revokeRes = await sessionService.revokeOrganizationSession(owner, other.sessionId, saToken);
  assert.equal(revokeRes.ok, true);
  assert.equal(authStore.getDevUserBySessionToken(tToken), null);
  assert.ok(authStore.getDevUserBySessionToken(saToken));

  // Production fails closed
  process.env.NODE_ENV = "production";
  assert.equal((await sessionService.listOrganizationSessions(owner)).code, "UNAVAILABLE");
});

test("3. Central settings, academic years, locked policies, and branch overrides enforce invariants", async () => {
  const { orgService, configService, owner, foreignOwner } = setupEnv();
  // Ensure dev org branches exist
  const branchesRes = await orgService.listOrganizationBranches(owner);
  assert.equal(branchesRes.ok, true);
  const mainBranch = branchesRes.data[0];

  // Central defaults update & strict rejection
  const badCutOff = await configService.updateCentralSettings(owner, {
    educationBoard: "CBSE",
    dateFormat: "DD/MM/YYYY",
    weekStartDay: "Monday",
    attendanceCutOffTime: "25:99",
  });
  assert.equal(badCutOff.code, "VALIDATION");

  const injectOrg = await configService.updateCentralSettings(owner, {
    organizationId: "org-foreign",
    educationBoard: "CBSE",
    dateFormat: "DD/MM/YYYY",
    weekStartDay: "Monday",
    attendanceCutOffTime: "09:30",
  });
  assert.equal(injectOrg.code, "VALIDATION");

  const goodSettings = await configService.updateCentralSettings(owner, {
    educationBoard: "ICSE",
    dateFormat: "YYYY-MM-DD",
    weekStartDay: "Monday",
    attendanceCutOffTime: "09:30",
  });
  assert.equal(goodSettings.ok, true);
  assert.equal(goodSettings.data.currency, "INR");
  assert.equal(goodSettings.data.timezone, "Asia/Kolkata");

  // Academic year date validation & single active year invariant
  const badYear = await configService.createAcademicYear(owner, {
    label: "2027-28",
    startDate: "2028-03-31",
    endDate: "2027-04-01",
  });
  assert.equal(badYear.code, "VALIDATION");

  const newYear = await configService.createAcademicYear(owner, {
    label: "2027-28",
    startDate: "2027-04-01",
    endDate: "2028-03-31",
  });
  assert.equal(newYear.ok, true);
  assert.equal(newYear.data.status, "upcoming");

  const activated = await configService.activateAcademicYear(owner, newYear.data.id);
  assert.equal(activated.ok, true);
  const snap = await configService.getSchoolConfig(owner);
  assert.equal(snap.ok, true);
  assert.equal(snap.data.academicYears.filter((y) => y.status === "active").length, 1);

  // Locked past year cannot be reactivated
  const lockedYear = snap.data.academicYears.find((y) => y.isLocked);
  assert.ok(lockedYear);
  assert.equal((await configService.activateAcademicYear(owner, lockedYear.id)).code, "FORBIDDEN");

  // Mandatory governance policy cannot be unlocked or overridden
  assert.equal(
    (await configService.updateCentralPolicy(owner, {
      key: "security_single_role",
      value: "Attempt unlock",
      isLocked: false,
    })).code,
    "FORBIDDEN",
  );
  assert.equal(
    (await configService.upsertBranchPolicyOverride(owner, {
      branchId: mainBranch.id,
      policyKey: "security_single_role",
      value: "Multi role",
      reason: "Attempt override",
    })).code,
    "FORBIDDEN",
  );

  // Locking an overrideable policy blocks branch overrides
  assert.equal(
    (await configService.updateCentralPolicy(owner, {
      key: "holidays",
      value: "Locked Central Calendar",
      isLocked: true,
    })).ok,
    true,
  );
  assert.equal(
    (await configService.upsertBranchPolicyOverride(owner, {
      branchId: mainBranch.id,
      policyKey: "holidays",
      value: "Local festival day",
      reason: "Attempt override while locked",
    })).code,
    "FORBIDDEN",
  );

  // Unlocking allows own-org branch override, still denies foreign branch
  assert.equal(
    (await configService.updateCentralPolicy(owner, {
      key: "holidays",
      value: "Central Calendar",
      isLocked: false,
    })).ok,
    true,
  );
  const override = await configService.upsertBranchPolicyOverride(owner, {
    branchId: mainBranch.id,
    policyKey: "holidays",
    value: "Local Lucknow Holiday Extension",
    reason: "Regional festival closure",
  });
  assert.equal(override.ok, true);

  assert.equal(
    (await configService.upsertBranchPolicyOverride(owner, {
      branchId: "br-foreign-999",
      policyKey: "holidays",
      value: "Cross-org override",
      reason: "Should fail",
    })).code,
    "NOT_FOUND",
  );
  assert.equal((await configService.getSchoolConfig(foreignOwner)).code, "NOT_FOUND");

  // Production fails closed
  process.env.NODE_ENV = "production";
  assert.equal((await configService.getSchoolConfig(owner)).code, "UNAVAILABLE");
});
