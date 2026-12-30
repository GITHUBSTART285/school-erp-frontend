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
  delete globalThis.__devOrgState;
  delete globalThis.__devSchoolConfigState;
  delete globalThis.__admissionEnquiries;

  const mocks = {
    "next/cache": {
      cacheLife: () => {},
      cacheTag: () => {},
      revalidateTag: () => {},
    },
  };
  const cache = new Map();
  const authStore = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const dashboardService = loadTs(
    "src/services/dashboard/dashboard.service.ts",
    mocks,
    cache,
  );
  const orgService = loadTs(
    "src/services/organization/organization.service.ts",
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

  const foreignOwner = {
    id: "owner-2",
    name: "Foreign Owner",
    email: "foreign@other.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: "org-foreign",
    authorizedBranchIds: [],
  };

  return { authStore, dashboardService, orgService, owner, foreignOwner };
}

test("1. Organization isolation, role check, and missing organizationId fail closed", async () => {
  const { dashboardService, owner, foreignOwner } = setupEnv();

  assert.equal((await dashboardService.getDashboardSnapshot(null)).code, "UNAUTHENTICATED");
  assert.equal(
    (await dashboardService.getDashboardSnapshot({ ...owner, roles: ["SCHOOL_ADMIN"] })).code,
    "FORBIDDEN",
  );
  assert.equal(
    (await dashboardService.getDashboardSnapshot({ ...owner, organizationId: "" })).code,
    "FORBIDDEN",
  );
  assert.equal(
    (await dashboardService.getDashboardSnapshot(foreignOwner)).code,
    "NOT_FOUND",
  );
});

test("2. Organization-wide active-year view returns all 9 KPIs and 6 analytics structures", async () => {
  const { dashboardService, owner } = setupEnv();

  const res = await dashboardService.getDashboardSnapshot(owner);
  assert.equal(res.ok, true);
  assert.equal(res.data.hasMetrics, true);
  assert.equal(res.data.isDemoData, true);
  assert.equal(res.data.context.isOrganizationWide, true);
  assert.equal(res.data.context.isActiveAcademicYear, true);
  assert.equal(res.data.context.branches.length, 2);
  assert.equal(res.data.context.selectedAcademicYear?.label, "2026-27");

  const keys = res.data.summary.kpis.map((k) => k.key).sort();
  assert.deepEqual(keys, [
    "attendance",
    "enquiries",
    "exams",
    "expenses",
    "fees",
    "pending",
    "staff",
    "students",
    "teachers",
  ]);
  assert.ok(Array.isArray(res.data.charts.branchComparison));
  assert.ok(Array.isArray(res.data.charts.admissionsFunnel));
  assert.ok(Array.isArray(res.data.charts.attendance));
  assert.ok(Array.isArray(res.data.charts.financeCashflow));
  assert.ok(Array.isArray(res.data.charts.exams));
  assert.ok(Array.isArray(res.data.activities));
});

test("3. Unauthorized/foreign branch selection and invalid academic year are rejected", async () => {
  const { dashboardService, owner } = setupEnv();

  const badBranch = await dashboardService.getDashboardSnapshot(owner, {
    branchId: "br-foreign-001",
  });
  assert.equal(badBranch.ok, false);
  assert.equal(badBranch.code, "NOT_FOUND");
  assert.ok(badBranch.context);

  const badYear = await dashboardService.getDashboardSnapshot(owner, {
    academicYearId: "ay-does-not-exist",
  });
  assert.equal(badYear.ok, false);
  assert.equal(badYear.code, "VALIDATION");
  assert.ok(badYear.context);
});

test("4. Valid branch-specific and historical-year selections return honest unavailable metrics", async () => {
  const { dashboardService, orgService, owner } = setupEnv();

  const branchesRes = await orgService.listOrganizationBranches(owner);
  assert.equal(branchesRes.ok, true);
  const firstBranch = branchesRes.data[0];

  const branchView = await dashboardService.getDashboardSnapshot(owner, {
    branchId: firstBranch.id,
  });
  assert.equal(branchView.ok, true);
  assert.equal(branchView.data.context.isOrganizationWide, false);
  assert.equal(branchView.data.context.selectedBranch?.id, firstBranch.id);
  assert.equal(branchView.data.hasMetrics, false);
  assert.equal(branchView.data.summary, null);
  assert.match(branchView.data.unavailableReason, /backend integration/i);

  const orgView = await dashboardService.getDashboardSnapshot(owner);
  const closedYear = orgView.data.context.academicYears.find(
    (y) => y.status === "closed",
  );
  assert.ok(closedYear);

  const historyView = await dashboardService.getDashboardSnapshot(owner, {
    academicYearId: closedYear.id,
  });
  assert.equal(historyView.ok, true);
  assert.equal(historyView.data.context.isActiveAcademicYear, false);
  assert.equal(historyView.data.hasMetrics, false);
  assert.equal(historyView.data.summary, null);
  assert.match(historyView.data.unavailableReason, /2025-26/);
});

test("5. Production mode fails closed with UNAVAILABLE and serves no demo metrics", async () => {
  const { dashboardService, owner } = setupEnv();
  process.env.NODE_ENV = "production";

  const prodRes = await dashboardService.getDashboardSnapshot(owner);
  assert.equal(prodRes.ok, false);
  assert.equal(prodRes.code, "UNAVAILABLE");
});

test("6. Branch comparison uses real organization branches with null metrics (no Branch A/B/C fakes)", async () => {
  const { dashboardService, orgService, owner } = setupEnv();

  const branchesRes = await orgService.listOrganizationBranches(owner);
  assert.equal(branchesRes.ok, true);

  // Add a third real branch to verify dynamic sync
  const created = await orgService.createOrganizationBranch(owner, {
    name: "West Wing Campus",
    code: "WEST-01",
    regionId: "reg-dev-north",
    cityId: "city-dev-lucknow",
  });
  assert.equal(created.ok, true);

  const snapshot = await dashboardService.getDashboardSnapshot(owner);
  assert.equal(snapshot.ok, true);
  assert.equal(snapshot.data.hasMetrics, true);

  const comparison = snapshot.data.charts.branchComparison;
  assert.equal(comparison.length, 3);
  assert.deepEqual(
    comparison.map((b) => b.branchName),
    ["Main Campus", "City Campus", "West Wing Campus"],
  );
  assert.deepEqual(
    comparison.map((b) => b.branchCode),
    ["MAIN-01", "CITY-01", "WEST-01"],
  );

  // Verify no fabricated branch names or numeric metrics appear
  for (const row of comparison) {
    assert.equal(row.branchName.startsWith("Branch "), false);
    assert.equal(row.branchId.startsWith("demo-branch-"), false);
    assert.equal(row.students, null);
    assert.equal(row.attendance, null);
    assert.equal(row.feeCollection, null);
  }

  // Recent activity must not contain fake hardcoded Branch A / Branch B names
  for (const activity of snapshot.data.activities) {
    assert.equal(activity.branchName, undefined);
  }
});

test("7. Empty chart states, DEMO DATA indicators, and clean UTF-8 encoding are present", () => {
  const chartsSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/dashboard-charts.tsx"),
    "utf8",
  );
  const overviewSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/overview-row.tsx"),
    "utf8",
  );
  const attendanceSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/attendance-row.tsx"),
    "utf8",
  );
  const infoSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/info-panels.tsx"),
    "utf8",
  );
  const kpiSrc = fs.readFileSync(
    path.join(SRC, "components/organisms/dashboard/kpi-cards.tsx"),
    "utf8",
  );
  const serviceSrc = fs.readFileSync(
    path.join(SRC, "services/dashboard/dashboard.service.ts"),
    "utf8",
  );

  // Empty-array / unavailable states in all 4 charts
  assert.match(chartsSrc, /No attendance trend data/);
  assert.match(chartsSrc, /No fee collection data/);
  assert.match(chartsSrc, /No branches found/);
  assert.match(chartsSrc, /Per-branch comparison metrics unavailable/);
  assert.match(chartsSrc, /No cashflow data/);
  assert.match(chartsSrc, /No exam performance data/);

  // DEMO DATA indicators present
  assert.match(chartsSrc, /DEMO DATA/);
  assert.match(kpiSrc, /DEMO DATA/);
  assert.match(infoSrc, /DEMO DATA/);
  assert.match(overviewSrc, /\(Demo\)/);
  assert.match(attendanceSrc, /\(Demo\)/);

  // No UTF-8 mojibake left in dashboard components or service
  for (const [name, src] of [
    ["dashboard-charts.tsx", chartsSrc],
    ["overview-row.tsx", overviewSrc],
    ["attendance-row.tsx", attendanceSrc],
    ["info-panels.tsx", infoSrc],
    ["dashboard.service.ts", serviceSrc],
  ]) {
    assert.equal(src.includes("â†‘"), false, `Mojibake arrow found in ${name}`);
    assert.equal(src.includes("â†’"), false, `Mojibake right-arrow found in ${name}`);
    assert.equal(src.includes("â‚¹"), false, `Mojibake rupee found in ${name}`);
    assert.equal(src.includes("Â·"), false, `Mojibake middot found in ${name}`);
  }
});
