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

function setupEnv(initialUser = null) {
  process.env.NODE_ENV = "development";
  delete globalThis.__admissions;
  delete globalThis.__admissionSeq;
  delete globalThis.__students;
  delete globalThis.__studentSeq;
  delete globalThis.__rollSeqs;
  delete globalThis.__devOrgState;
  delete globalThis.__devSchoolConfigState;

  let currentUser = initialUser;
  const revalidated = [];

  const mocks = {
    "next/cache": {
      cacheLife: () => {},
      cacheTag: () => {},
      updateTag: (tag) => revalidated.push({ type: "tag", value: tag }),
      revalidatePath: (p) => revalidated.push({ type: "path", value: p }),
    },
    "@/lib/auth-session": {
      getCurrentUser: async () => currentUser,
    },
  };

  const cache = new Map();
  const authStore = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const admissionsService = loadTs(
    "src/services/admissions/admissions.service.ts",
    mocks,
    cache,
  );
  const admissionsQueries = loadTs(
    "src/services/admissions/admissions.queries.ts",
    mocks,
    cache,
  );
  const admissionsActions = loadTs(
    "src/app/(dashboard)/admissions/actions.ts",
    mocks,
    cache,
  );
  const dashboardService = loadTs(
    "src/services/dashboard/dashboard.service.ts",
    mocks,
    cache,
  );

  const owner = {
    id: "owner-1",
    name: "School Owner",
    email: "owner@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: authStore.DEV_ORGANIZATION_ID,
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const mainOnlyOwner = {
    ...owner,
    id: "owner-main",
    authorizedBranchIds: ["Main Branch"],
  };

  const foreignOwner = {
    id: "owner-foreign",
    name: "Foreign Owner",
    email: "owner@other.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const sampleAdmission = (overrides = {}) => ({
    branch: "Main Branch",
    enquiryType: "Walk-in",
    childName: "Aarav Sharma",
    parentName: "Rajesh Sharma",
    phone: "9876543210",
    targetClass: "Class 1",
    leadSource: "Website",
    assignedCounselor: "Counselor 1",
    ...overrides,
  });

  const sampleStudent = (overrides = {}) => ({
    name: "Aarav Sharma",
    branch: "Main Branch",
    className: "Class 1",
    section: "A",
    gender: "Male",
    guardians: [{ id: "g-1", name: "Rajesh Sharma", phone: "9876543210" }],
    category: "General",
    status: "active",
    ...overrides,
  });

  return {
    setUser: (u) => {
      currentUser = u;
    },
    revalidated,
    authStore,
    admissionsService,
    admissionsQueries,
    admissionsActions,
    dashboardService,
    owner,
    mainOnlyOwner,
    foreignOwner,
    sampleAdmission,
    sampleStudent,
  };
}

test("1. Production mode fails closed with UNAVAILABLE across all Admissions functions and actions", async () => {
  const {
    setUser,
    admissionsService,
    admissionsQueries,
    admissionsActions,
    owner,
    sampleAdmission,
    sampleStudent,
  } = setupEnv(null);

  const devScope = {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const created = await admissionsService.createAdmission(
    sampleAdmission(),
    devScope,
  );
  assert.equal(created.ok, true);

  setUser(owner);
  process.env.NODE_ENV = "production";

  assert.equal(admissionsQueries.resolveAdmissionScope(owner).code, "UNAVAILABLE");
  assert.equal((await admissionsService.queryAdmissions({}, devScope)).code, "UNAVAILABLE");
  assert.equal((await admissionsService.getAdmissionById(created.data.id, devScope)).code, "UNAVAILABLE");
  assert.equal((await admissionsService.createAdmission(sampleAdmission(), devScope)).code, "UNAVAILABLE");
  assert.equal((await admissionsService.updateAdmission(created.data.id, sampleAdmission(), devScope)).code, "UNAVAILABLE");
  assert.equal(
    (await admissionsService.addAdmissionFollowUp(created.data.id, { note: "Called parent back.", status: "Contacted" }, devScope)).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await admissionsService.updateAdmissionEntranceStatus(created.data.id, "Scheduled", devScope)).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await admissionsService.markAdmissionConverted(created.data.id, "stu-1", devScope)).code,
    "UNAVAILABLE",
  );
  assert.equal((await admissionsService.getAdmissionDashboardMetrics(devScope)).code, "UNAVAILABLE");

  assert.equal((await admissionsActions.saveAdmissionAction(null, sampleAdmission())).code, "UNAVAILABLE");
  assert.equal((await admissionsActions.addFollowUpAction(created.data.id, { note: "Called parent back.", status: "Contacted" })).code, "UNAVAILABLE");
  assert.equal((await admissionsActions.updateEntranceStatusAction(created.data.id, { entranceStatus: "Scheduled" })).code, "UNAVAILABLE");
  assert.equal((await admissionsActions.convertEnquiryAction(created.data.id, sampleStudent())).code, "UNAVAILABLE");
});

test("2. Missing/empty organizationId and allowedBranches fail closed", async () => {
  const { admissionsService, admissionsQueries, owner, sampleAdmission } = setupEnv();

  assert.equal(admissionsQueries.resolveAdmissionScope(null).code, "UNAUTHENTICATED");
  assert.equal(
    admissionsQueries.resolveAdmissionScope({ ...owner, organizationId: "   " }).code,
    "FORBIDDEN",
  );
  assert.equal(
    admissionsQueries.resolveAdmissionScope({ ...owner, authorizedBranchIds: [] }).code,
    "FORBIDDEN",
  );

  const emptyOrg = { organizationId: "", allowedBranches: ["Main Branch"] };
  assert.equal((await admissionsService.queryAdmissions({}, emptyOrg)).code, "FORBIDDEN");
  assert.equal((await admissionsService.createAdmission(sampleAdmission(), emptyOrg)).code, "FORBIDDEN");
  assert.equal((await admissionsService.getAdmissionDashboardMetrics(emptyOrg)).code, "FORBIDDEN");

  const emptyBranches = { organizationId: owner.organizationId, allowedBranches: [] };
  assert.equal((await admissionsService.queryAdmissions({}, emptyBranches)).code, "FORBIDDEN");
  assert.equal((await admissionsService.createAdmission(sampleAdmission(), emptyBranches)).code, "FORBIDDEN");
  assert.equal((await admissionsService.getAdmissionDashboardMetrics(emptyBranches)).code, "FORBIDDEN");
});

test("3. Cross-organization isolation blocks all reads, mutations, metrics, and legacy leaks", async () => {
  const { admissionsService, owner, foreignOwner, sampleAdmission } = setupEnv();

  const orgAScope = {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const orgBScope = {
    organizationId: foreignOwner.organizationId,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  // Seed a legacy untagged record (no organizationId) visible only to DEV_ORGANIZATION_ID.
  globalThis.__admissions.push({
    ...sampleAdmission({ childName: "Legacy Child" }),
    id: "legacy-1",
    enquiryNo: "ENQ-999",
    createdAt: new Date().toISOString(),
  });

  const createdA = await admissionsService.createAdmission(
    sampleAdmission({ childName: "Org A Child" }),
    orgAScope,
  );
  assert.equal(createdA.ok, true);
  assert.equal(createdA.data.organizationId, owner.organizationId);

  const listA = await admissionsService.queryAdmissions({}, orgAScope);
  assert.equal(listA.ok, true);
  assert.equal(listA.data.total, 2);

  const listB = await admissionsService.queryAdmissions({}, orgBScope);
  assert.equal(listB.ok, true);
  assert.equal(listB.data.total, 0);

  // Cross-org reads and mutations must all fail with NOT_FOUND (no existence leak)
  assert.equal((await admissionsService.getAdmissionById(createdA.data.id, orgBScope)).code, "NOT_FOUND");
  assert.equal((await admissionsService.getAdmissionById("legacy-1", orgBScope)).code, "NOT_FOUND");
  assert.equal((await admissionsService.updateAdmission(createdA.data.id, sampleAdmission(), orgBScope)).code, "NOT_FOUND");
  assert.equal(
    (await admissionsService.addAdmissionFollowUp(createdA.data.id, { note: "Unauthorized note.", status: "Contacted" }, orgBScope)).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await admissionsService.updateAdmissionEntranceStatus(createdA.data.id, "Passed", orgBScope)).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await admissionsService.markAdmissionConverted(createdA.data.id, "stu-x", orgBScope)).code,
    "NOT_FOUND",
  );

  const metricsB = await admissionsService.getAdmissionDashboardMetrics(orgBScope);
  assert.equal(metricsB.ok, true);
  assert.equal(metricsB.data.openEnquiries, 0);
  assert.equal(metricsB.data.funnel[0].count, 0);
});

test("4. Branch authorization isolates Main Branch vs City Branch and preserves region/school scope", async () => {
  const { admissionsService, admissionsQueries, owner, mainOnlyOwner, sampleAdmission } = setupEnv();

  const fullScope = {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const mainScope = {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch"],
  };

  const cityEnquiry = await admissionsService.createAdmission(
    sampleAdmission({ branch: "City Branch", childName: "City Child" }),
    fullScope,
  );
  assert.equal(cityEnquiry.ok, true);

  assert.equal(
    (await admissionsService.createAdmission(sampleAdmission({ branch: "City Branch" }), mainScope)).code,
    "FORBIDDEN",
  );
  assert.equal(
    (await admissionsService.queryAdmissions({ branch: "City Branch" }, mainScope)).code,
    "FORBIDDEN",
  );
  assert.equal(
    (await admissionsService.getAdmissionById(cityEnquiry.data.id, mainScope)).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await admissionsService.updateAdmission(cityEnquiry.data.id, sampleAdmission(), mainScope)).code,
    "NOT_FOUND",
  );
  const mainEnquiry = await admissionsService.createAdmission(
    sampleAdmission({ branch: "Main Branch", childName: "Main Child" }),
    mainScope,
  );
  assert.equal(mainEnquiry.ok, true);
  assert.equal(
    (await admissionsService.updateAdmission(mainEnquiry.data.id, sampleAdmission({ branch: "City Branch" }), mainScope)).code,
    "FORBIDDEN",
  );

  const metricsMain = await admissionsService.getAdmissionDashboardMetrics(mainScope);
  assert.equal(metricsMain.ok, true);
  assert.equal(metricsMain.data.openEnquiries, 1);

  // resolveAdmissionScope reuses existing RBAC/region rules
  assert.deepEqual(
    admissionsQueries.resolveAdmissionScope(mainOnlyOwner).data.allowedBranches,
    ["Main Branch"],
  );
  assert.deepEqual(
    admissionsQueries.resolveAdmissionScope({
      id: "reg-1",
      name: "Regional Head",
      email: "reg@school.test",
      roles: ["CITY_REGIONAL_HEAD"],
      organizationId: owner.organizationId,
      assignedRegionIds: ["reg-dev-north"],
    }).data.allowedBranches,
    ["Main Branch"],
  );
  assert.equal(
    admissionsQueries.resolveAdmissionScope({
      id: "reg-empty",
      name: "Regional Head Empty",
      email: "reg-empty@school.test",
      roles: ["CITY_REGIONAL_HEAD"],
      organizationId: owner.organizationId,
      assignedRegionIds: [],
    }).code,
    "FORBIDDEN",
  );
  assert.deepEqual(
    admissionsQueries.resolveAdmissionScope({
      id: "sch-1",
      name: "School Admin",
      email: "sch@school.test",
      roles: ["SCHOOL_ADMIN"],
      organizationId: owner.organizationId,
      branchId: "City Branch",
    }).data.allowedBranches,
    ["City Branch"],
  );
});

test("5. Server actions enforce role, unauthenticated, and conversion authorization", async () => {
  const {
    setUser,
    admissionsActions,
    admissionsService,
    owner,
    mainOnlyOwner,
    foreignOwner,
    sampleAdmission,
    sampleStudent,
  } = setupEnv(null);

  // Unauthenticated
  assert.equal((await admissionsActions.saveAdmissionAction(null, sampleAdmission())).code, "UNAUTHENTICATED");

  // Non-SUPER_GROUP_ADMIN roles must be denied
  for (const role of [
    "CITY_REGIONAL_HEAD",
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "TEACHER",
    "STUDENT",
    "PARENT_GUARDIAN",
  ]) {
    setUser({ ...owner, roles: [role], branchId: "Main Branch", assignedRegionIds: ["reg-dev-north"] });
    assert.equal(
      (await admissionsActions.saveAdmissionAction(null, sampleAdmission())).code,
      "FORBIDDEN",
      `${role} should be denied saveAdmissionAction`,
    );
    assert.equal(
      (await admissionsActions.convertEnquiryAction("enq-1", sampleStudent())).code,
      "FORBIDDEN",
      `${role} should be denied convertEnquiryAction`,
    );
  }

  // Authorized owner creates a Confirmed Main Branch enquiry & a City Branch enquiry
  setUser(owner);
  const saveRes = await admissionsActions.saveAdmissionAction(null, sampleAdmission({ branch: "City Branch" }));
  assert.equal(saveRes.ok, true);
  const list = await admissionsService.queryAdmissions({}, {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch", "City Branch"],
  });
  const cityEnq = list.data.items[0];
  assert.equal(cityEnq.organizationId, owner.organizationId);

  const followRes = await admissionsActions.addFollowUpAction(cityEnq.id, {
    note: "Parent confirmed admission.",
    status: "Confirmed",
  });
  assert.equal(followRes.ok, true);

  const entranceRes = await admissionsActions.updateEntranceStatusAction(cityEnq.id, {
    entranceStatus: "Passed",
  });
  assert.equal(entranceRes.ok, true);

  // Main-only owner cannot convert City Branch enquiry
  setUser(mainOnlyOwner);
  assert.equal(
    (await admissionsActions.convertEnquiryAction(cityEnq.id, sampleStudent({ branch: "City Branch" }))).code,
    "NOT_FOUND",
  );

  // Main-only owner cannot convert a Confirmed Main Branch enquiry into unauthorized City Branch
  assert.equal(
    (await admissionsActions.saveAdmissionAction(null, sampleAdmission({ branch: "Main Branch" }))).ok,
    true,
  );
  const mainList = await admissionsService.queryAdmissions({ branch: "Main Branch" }, {
    organizationId: owner.organizationId,
    allowedBranches: ["Main Branch"],
  });
  const mainEnq = mainList.data.items[0];
  assert.equal(
    (await admissionsActions.addFollowUpAction(mainEnq.id, {
      note: "Parent confirmed Main Branch.",
      status: "Confirmed",
    })).ok,
    true,
  );
  assert.equal(
    (await admissionsActions.convertEnquiryAction(mainEnq.id, sampleStudent({ branch: "City Branch" }))).code,
    "FORBIDDEN",
  );

  // Foreign org owner cannot convert Org A enquiry
  setUser(foreignOwner);
  assert.equal(
    (await admissionsActions.convertEnquiryAction(cityEnq.id, sampleStudent({ branch: "City Branch" }))).code,
    "NOT_FOUND",
  );

  // Full owner cannot convert into unauthorized branch or convert twice
  setUser(owner);
  const convertRes = await admissionsActions.convertEnquiryAction(
    cityEnq.id,
    sampleStudent({ branch: "City Branch" }),
  );
  assert.equal(convertRes.ok, true);

  const duplicateConvert = await admissionsActions.convertEnquiryAction(
    cityEnq.id,
    sampleStudent({ branch: "City Branch" }),
  );
  assert.equal(duplicateConvert.code, "CONFLICT");
});

test("6. Dashboard metrics are tenant/branch scoped and unscoped global 'use cache' is removed", async () => {
  const { admissionsService, dashboardService, owner, mainOnlyOwner, sampleAdmission } = setupEnv();

  await admissionsService.createAdmission(
    sampleAdmission({ branch: "Main Branch", childName: "Main Child" }),
    { organizationId: owner.organizationId, allowedBranches: ["Main Branch", "City Branch"] },
  );
  await admissionsService.createAdmission(
    sampleAdmission({ branch: "City Branch", childName: "City Child" }),
    { organizationId: owner.organizationId, allowedBranches: ["Main Branch", "City Branch"] },
  );

  // Full owner sees both enquiries
  const fullSnap = await dashboardService.getDashboardSnapshot(owner);
  assert.equal(fullSnap.ok, true);
  assert.equal(fullSnap.data.summary.kpis.find((k) => k.key === "enquiries")?.value, "2");
  assert.equal(fullSnap.data.charts.admissionsFunnel[0]?.count, 2);

  // Main-only owner sees only Main Branch enquiry
  const mainSnap = await dashboardService.getDashboardSnapshot(mainOnlyOwner);
  assert.equal(mainSnap.ok, true);
  assert.equal(mainSnap.data.summary.kpis.find((k) => k.key === "enquiries")?.value, "1");
  assert.equal(mainSnap.data.charts.admissionsFunnel[0]?.count, 1);

  // Unscoped summary/charts calls do NOT read global admissions records
  const unscopedSummary = await dashboardService.getDashboardSummary();
  assert.equal(unscopedSummary.data.kpis.find((k) => k.key === "enquiries")?.value, "—");
  const unscopedCharts = await dashboardService.getDashboardCharts();
  assert.deepEqual(unscopedCharts.data.admissionsFunnel, []);

  // Source-level assertions: no unscoped "use cache" and stale TODO removed
  const queriesSrc = fs.readFileSync(
    path.join(SRC, "services/admissions/admissions.queries.ts"),
    "utf8",
  );
  const dashboardSrc = fs.readFileSync(
    path.join(SRC, "services/dashboard/dashboard.service.ts"),
    "utf8",
  );
  const actionsSrc = fs.readFileSync(
    path.join(SRC, "app/(dashboard)/admissions/actions.ts"),
    "utf8",
  );

  assert.equal(/^\s*"use cache"/m.test(queriesSrc), false, "admissions.queries.ts must not use global 'use cache'");
  assert.equal(/^\s*"use cache"/m.test(dashboardSrc), false, "dashboard.service.ts must not use global 'use cache'");
  assert.equal(actionsSrc.includes("TODO (auth step)"), false, "Stale TODO should be removed from admissions/actions.ts");
});
