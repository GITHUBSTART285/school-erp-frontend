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

function setupEnv(currentUserRef, extraMocks = {}) {
  process.env.NODE_ENV = "development";
  delete globalThis.__devAuthUsers;
  delete globalThis.__devAuthSessions;
  delete globalThis.__students;
  delete globalThis.__studentSeq;
  delete globalThis.__rollSeqs;
  delete globalThis.__devOrgState;

  const updatedTags = [];
  const revalidatedPaths = [];
  const mocks = {
    "next/cache": {
      updateTag: (tag) => updatedTags.push(tag),
      revalidatePath: (p) => revalidatedPaths.push(p),
    },
    "@/lib/auth-session": {
      getCurrentUser: async () => currentUserRef.current,
    },
    ...extraMocks,
  };
  const cache = new Map();
  const store = loadTs("src/services/dev/dev-auth.store.ts", mocks, cache);
  const studentsService = loadTs(
    "src/services/students/students.service.ts",
    mocks,
    cache,
  );
  const actions = loadTs(
    "src/app/(dashboard)/students/actions.ts",
    mocks,
    cache,
  );
  return { store, studentsService, actions, updatedTags, revalidatedPaths };
}

function makeStudentInput(overrides = {}) {
  return {
    name: "Aarav Sharma",
    branch: "Main Branch",
    className: "Class 5",
    section: "A",
    gender: "Male",
    category: "General",
    status: "active",
    guardians: [{ id: "g-1", name: "Rajesh Sharma", phone: "9876543210" }],
    ...overrides,
  };
}

function makeTransferInput(overrides = {}) {
  return {
    targetBranch: "City Branch",
    transferredAt: "2026-12-01",
    reason: "Parent relocated to City Branch zone.",
    clearance: { fees: true, library: true, inventory: true },
    ...overrides,
  };
}

test("1-3. Active linked STUDENT account syncs branchId, updates active session, preserves profile fields, and revalidates users", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions, updatedTags, revalidatedPaths } =
    setupEnv(userRef);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const sa = store.createDevSuperAdmin({
    fullName: "Super Admin",
    email: "sa@school.test",
    mobileNumber: "9876543210",
    loginId: "SUPERADMIN",
    password: "StrongPassword@1",
  });
  assert.equal(sa.ok, true);
  userRef.current = {
    id: sa.user.id,
    name: sa.user.fullName,
    email: sa.user.email,
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);
  const student = created.data;

  const stuReg = store.registerDevUser({
    fullName: "Aarav Sharma",
    email: "aarav@school.test",
    mobileNumber: "9876543211",
    loginId: "AARAV01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: student.id,
  });
  assert.equal(stuReg.ok, true);
  const beforeUser = store.getDevUserById(
    stuReg.user.id,
    store.DEV_ORGANIZATION_ID,
  );

  // Start an active session before transfer
  const sessionToken = store.createDevSession(stuReg.user.id);
  assert.equal(
    store.getDevUserBySessionToken(sessionToken)?.branchId,
    "Main Branch",
  );

  // Sanitized lookup returns only { id, branchId }
  const linksRes = store.getActiveStudentAccountLinks(
    student.id,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(linksRes.ok, true);
  assert.deepEqual(linksRes.links, [
    { id: stuReg.user.id, branchId: "Main Branch" },
  ]);
  assert.deepEqual(Object.keys(linksRes.links[0]).sort(), ["branchId", "id"]);

  // Transfer via Server Action
  const transferRes = await actions.transferStudentBranchAction(
    student.id,
    makeTransferInput({ targetBranch: "City Branch" }),
  );
  assert.equal(transferRes.ok, true);
  assert.deepEqual(updatedTags, ["students"]);
  assert.deepEqual(revalidatedPaths, ["/settings/users"]);

  // Student updated
  const afterStudentRes = await studentsService.getStudentById(
    student.id,
    scope,
  );
  assert.equal(afterStudentRes.ok, true);
  assert.equal(afterStudentRes.data.branch, "City Branch");
  assert.equal(afterStudentRes.data.transferHistory?.length, 1);

  // Account branchId updated; all other fields preserved
  const afterUser = store.getDevUserById(
    stuReg.user.id,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(afterUser.branchId, "City Branch");
  assert.deepEqual(
    { ...afterUser, branchId: beforeUser.branchId },
    beforeUser,
  );

  // Active session reflects updated branchId immediately
  assert.equal(
    store.getDevUserBySessionToken(sessionToken)?.branchId,
    "City Branch",
  );
});

test("4. Transfer with no linked account succeeds without revalidating /settings/users", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions, updatedTags, revalidatedPaths } =
    setupEnv(userRef);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  userRef.current = {
    id: "sa-1",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);

  const res = await actions.transferStudentBranchAction(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
  );
  assert.equal(res.ok, true);
  assert.deepEqual(updatedTags, ["students"]);
  assert.deepEqual(revalidatedPaths, []);

  const after = await studentsService.getStudentById(created.data.id, scope);
  assert.equal(after.ok, true);
  assert.equal(after.data.branch, "City Branch");
});

test("5. Inactive linked STUDENT account remains unchanged on transfer", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions, revalidatedPaths } =
    setupEnv(userRef);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  userRef.current = {
    id: "sa-1",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);

  const stuReg = store.registerDevUser({
    fullName: "Inactive Student",
    email: "inactive@school.test",
    mobileNumber: "9876543212",
    loginId: "INACT01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: created.data.id,
  });
  assert.equal(stuReg.ok, true);
  assert.equal(
    store.setDevUserActive(stuReg.user.id, false, store.DEV_ORGANIZATION_ID).ok,
    true,
  );

  const res = await actions.transferStudentBranchAction(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
  );
  assert.equal(res.ok, true);
  assert.deepEqual(revalidatedPaths, []);

  const afterUser = store.getDevUserById(
    stuReg.user.id,
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(afterUser.isActive, false);
  assert.equal(afterUser.branchId, "Main Branch");
});

test("6. Duplicate active linked STUDENT accounts return CONFLICT before any mutation", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);
  const student = created.data;

  const u1 = store.registerDevUser({
    fullName: "Dup One",
    email: "dup1@school.test",
    mobileNumber: "9876543213",
    loginId: "DUP01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: student.id,
  });
  const u2 = store.registerDevUser({
    fullName: "Dup Two",
    email: "dup2@school.test",
    mobileNumber: "9876543214",
    loginId: "DUP02",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  assert.equal(u1.ok, true);
  assert.equal(u2.ok, true);

  // Inject duplicate active STUDENT link simulating legacy/corrupted store state
  const dupUser = globalThis.__devAuthUsers.find((u) => u.id === u2.user.id);
  dupUser.roles = ["STUDENT"];
  dupUser.studentId = student.id;

  const cityRollKey = "City Branch::Class 5::A";
  const seqBefore = globalThis.__rollSeqs[cityRollKey] ?? 0;

  const res = await studentsService.transferStudentBranch(
    student.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "CONFLICT");

  // Direct sync helper also returns CONFLICT without modifying either account
  const syncRes = store.syncDevStudentAccountBranch(
    student.id,
    "City Branch",
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(syncRes.ok, false);
  assert.equal(syncRes.code, "CONFLICT");

  const afterStudent = await studentsService.getStudentById(student.id, scope);
  assert.equal(afterStudent.data.branch, "Main Branch");
  assert.equal(afterStudent.data.rollNumber, student.rollNumber);
  assert.equal(afterStudent.data.transferHistory?.length ?? 0, 0);
  assert.equal(globalThis.__rollSeqs[cityRollKey] ?? 0, seqBefore);
  assert.equal(
    store.getDevUserById(u1.user.id, store.DEV_ORGANIZATION_ID)?.branchId,
    "Main Branch",
  );
  assert.equal(
    store.getDevUserById(u2.user.id, store.DEV_ORGANIZATION_ID)?.branchId,
    "Main Branch",
  );
});

test("7. Cross-organization isolation and missing organizationId fail closed", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);

  const devScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    devScope,
  );
  assert.equal(created.ok, true);

  // Create a STUDENT account in org-foreign pointing at the same studentId
  const foreignUser = store.registerDevUser({
    fullName: "Foreign Student Login",
    email: "foreignstu@school.test",
    mobileNumber: "9876543215",
    loginId: "FORSTU01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: created.data.id,
  });
  assert.equal(foreignUser.ok, true);
  const storedForeign = globalThis.__devAuthUsers.find(
    (u) => u.id === foreignUser.user.id,
  );
  storedForeign.organizationId = "org-foreign";

  // Missing/empty orgId returns FORBIDDEN
  for (const badOrg of [undefined, null, "", "   "]) {
    assert.equal(
      store.getActiveStudentAccountLinks(created.data.id, badOrg).code,
      "FORBIDDEN",
    );
    assert.equal(
      store.syncDevStudentAccountBranch(created.data.id, "City Branch", badOrg)
        .code,
      "FORBIDDEN",
    );
  }

  // Foreign-org actor gets NOT_FOUND on student transfer
  assert.equal(
    (
      await studentsService.transferStudentBranch(
        created.data.id,
        makeTransferInput({ targetBranch: "City Branch" }),
        foreignScope,
      )
    ).code,
    "NOT_FOUND",
  );

  // Dev-org transfer succeeds and leaves org-foreign account untouched
  const devTransfer = await studentsService.transferStudentBranch(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    devScope,
  );
  assert.equal(devTransfer.ok, true);
  assert.equal(devTransfer.syncedAccountId, null);
  assert.equal(
    store.getDevUserById(foreignUser.user.id, "org-foreign")?.branchId,
    "Main Branch",
  );
});

test("8. Unauthorized source or target branch returns FORBIDDEN without mutation", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions } = setupEnv(userRef);

  const fullScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    fullScope,
  );
  assert.equal(created.ok, true);

  const stuReg = store.registerDevUser({
    fullName: "Scoped Student",
    email: "scoped@school.test",
    mobileNumber: "9876543216",
    loginId: "SCOPED01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: created.data.id,
  });
  assert.equal(stuReg.ok, true);

  // Missing target branch authorization
  userRef.current = {
    id: "sa-main",
    name: "Main Only Admin",
    email: "samain@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch"],
  };
  const deniedTarget = await actions.transferStudentBranchAction(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
  );
  assert.equal(deniedTarget.ok, false);
  assert.equal(deniedTarget.code, "FORBIDDEN");

  // Missing source branch authorization
  userRef.current = {
    ...userRef.current,
    id: "sa-city",
    branchId: "City Branch",
    authorizedBranchIds: ["City Branch"],
  };
  const deniedSource = await actions.transferStudentBranchAction(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
  );
  assert.equal(deniedSource.ok, false);
  assert.equal(deniedSource.code, "FORBIDDEN");

  const afterStudent = await studentsService.getStudentById(
    created.data.id,
    fullScope,
  );
  assert.equal(afterStudent.data.branch, "Main Branch");
  assert.equal(afterStudent.data.transferHistory?.length ?? 0, 0);
  assert.equal(
    store.getDevUserById(stuReg.user.id, store.DEV_ORGANIZATION_ID)?.branchId,
    "Main Branch",
  );
});

test("9. Synchronization failure restores original student record and does not reuse consumed roll number", async () => {
  let failSync = true;
  const userRef = { current: null };
  const devStoreMock = {
    DEV_ORGANIZATION_ID: "org-dev-smrgs",
    isDevAuthEnabled: () => process.env.NODE_ENV === "development",
    getActiveStudentAccountLinks: () => ({ ok: true, links: [] }),
    syncDevStudentAccountBranch: () =>
      failSync
        ? {
            ok: false,
            code: "CONFLICT",
            message: "Simulated account sync conflict.",
          }
        : { ok: true, updatedUserId: null },
  };
  const { studentsService } = setupEnv(userRef, {
    "@/services/dev/dev-auth.store": devStoreMock,
  });

  const scope = {
    organizationId: "org-dev-smrgs",
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);
  const original = {
    branch: created.data.branch,
    rollNumber: created.data.rollNumber,
    transferHistory: [...(created.data.transferHistory ?? [])],
  };

  // First transfer fails at sync step -> rolls back student record, roll #1 in City Branch is consumed
  const failed = await studentsService.transferStudentBranch(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "CONFLICT");
  assert.equal(failed.message, "Simulated account sync conflict.");

  const restored = await studentsService.getStudentById(created.data.id, scope);
  assert.equal(restored.ok, true);
  assert.equal(restored.data.branch, original.branch);
  assert.equal(restored.data.rollNumber, original.rollNumber);
  assert.deepEqual(restored.data.transferHistory, original.transferHistory);

  // Subsequent successful transfer does NOT reuse consumed roll #1 in City Branch
  failSync = false;
  const succeeded = await studentsService.transferStudentBranch(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );
  assert.equal(succeeded.ok, true);
  assert.equal(succeeded.student.branch, "City Branch");
  assert.equal(succeeded.student.rollNumber, 2);
  assert.equal(succeeded.student.transferHistory.length, 1);
});

test("10. Production mode fails closed with UNAVAILABLE on transfer and new store helpers", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);

  process.env.NODE_ENV = "production";
  assert.equal(
    store.getActiveStudentAccountLinks(created.data.id, store.DEV_ORGANIZATION_ID)
      .code,
    "UNAVAILABLE",
  );
  assert.equal(
    store.syncDevStudentAccountBranch(
      created.data.id,
      "City Branch",
      store.DEV_ORGANIZATION_ID,
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (
      await studentsService.transferStudentBranch(
        created.data.id,
        makeTransferInput({ targetBranch: "City Branch" }),
        scope,
      )
    ).code,
    "UNAVAILABLE",
  );
});

test("11. Student creation assigns organizationId, legacy untagged records stay DEV-org scoped, and admissionNo/rollNumber remain unique", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const devScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const s1 = await studentsService.createStudent(
    makeStudentInput({ name: "One", branch: "Main Branch" }),
    devScope,
  );
  const s2 = await studentsService.createStudent(
    makeStudentInput({ name: "Two", branch: "Main Branch" }),
    devScope,
  );
  const sForeign = await studentsService.createStudent(
    makeStudentInput({ name: "Foreign", branch: "Main Branch" }),
    foreignScope,
  );
  assert.equal(s1.ok, true);
  assert.equal(s2.ok, true);
  assert.equal(sForeign.ok, true);
  assert.equal(s1.data.organizationId, store.DEV_ORGANIZATION_ID);
  assert.equal(sForeign.data.organizationId, "org-foreign");

  // Admission numbers are unique across all created records (currently global sequence)
  assert.equal(
    new Set([s1.data.admissionNo, s2.data.admissionNo, sForeign.data.admissionNo])
      .size,
    3,
  );

  // Legacy untagged demo record is visible only to DEV_ORGANIZATION_ID
  globalThis.__students.push({
    ...makeStudentInput({ name: "Legacy Untagged", branch: "Main Branch" }),
    id: "legacy-1",
    admissionNo: "ADM-999",
    rollNumber: 99,
    organizationId: undefined,
  });
  assert.equal((await studentsService.getStudentById("legacy-1", devScope)).ok, true);
  assert.equal(
    (await studentsService.getStudentById("legacy-1", foreignScope)).code,
    "NOT_FOUND",
  );
});

test("12. Student update keeps roll number on same class/section, assigns new roll on change, and never reuses withdrawn/archived rolls", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const s1 = await studentsService.createStudent(
    makeStudentInput({ name: "Roll One", className: "Nursery", section: "A" }),
    scope,
  );
  assert.equal(s1.ok, true);
  assert.equal(s1.data.rollNumber, 1);

  // Same class/section edit preserves roll number and admission number
  const sameEdit = await studentsService.updateStudent(
    s1.data.id,
    makeStudentInput({
      name: "Roll One Edited",
      className: "Nursery",
      section: "A",
    }),
    scope,
  );
  assert.equal(sameEdit.ok, true);
  assert.equal(sameEdit.data.rollNumber, 1);
  assert.equal(sameEdit.data.admissionNo, s1.data.admissionNo);

  // Changing class/section assigns a new roll number in target class/section
  const movedEdit = await studentsService.updateStudent(
    s1.data.id,
    makeStudentInput({
      name: "Roll One Moved",
      className: "LKG",
      section: "B",
    }),
    scope,
  );
  assert.equal(movedEdit.ok, true);
  assert.equal(movedEdit.data.rollNumber, 1);

  // Withdraw a second student in LKG-B and archive a third -> next roll must not reuse theirs
  const s2 = await studentsService.createStudent(
    makeStudentInput({ name: "Withdrawn", className: "LKG", section: "B" }),
    scope,
  );
  assert.equal(s2.data.rollNumber, 2);
  assert.equal(
    (
      await studentsService.withdrawStudent(
        s2.data.id,
        { withdrawnAt: "2026-12-01", withdrawalReason: "Family moved away." },
        scope,
      )
    ).ok,
    true,
  );
  const s3 = await studentsService.createStudent(
    makeStudentInput({ name: "Archived", className: "LKG", section: "B" }),
    scope,
  );
  assert.equal(s3.data.rollNumber, 3);
  assert.equal(
    (
      await studentsService.withdrawStudent(
        s3.data.id,
        { withdrawnAt: "2026-12-01", withdrawalReason: "Withdrawn before archive." },
        scope,
      )
    ).ok,
    true,
  );
  assert.equal((await studentsService.deleteStudent(s3.data.id, scope)).ok, true);

  const s4 = await studentsService.createStudent(
    makeStudentInput({ name: "Fresh", className: "LKG", section: "B" }),
    scope,
  );
  assert.equal(s4.data.rollNumber, 4);
});

test("13. Promotion validates class order, blocks Class 12, enforces all-or-nothing, and preserves records", async () => {
  const userRef = { current: null };
  const schema = loadTs("src/schemas/students/student.schema.ts");
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  // Schema enforces strict next class (Nursery -> LKG -> UKG -> Class 1 ... -> Class 12) and blocks Class 12
  assert.equal(
    schema.promoteStudentsSchema.safeParse({
      branch: "Main Branch",
      sourceClassName: "Nursery",
      sourceSection: "A",
      targetClassName: "LKG",
      targetSection: "A",
      studentIds: ["s-1"],
    }).success,
    true,
  );
  assert.equal(
    schema.promoteStudentsSchema.safeParse({
      branch: "Main Branch",
      sourceClassName: "UKG",
      sourceSection: "A",
      targetClassName: "Class 1",
      targetSection: "A",
      studentIds: ["s-1"],
    }).success,
    true,
  );
  assert.equal(
    schema.promoteStudentsSchema.safeParse({
      branch: "Main Branch",
      sourceClassName: "Nursery",
      sourceSection: "A",
      targetClassName: "UKG",
      targetSection: "A",
      studentIds: ["s-1"],
    }).success,
    false,
  );
  assert.equal(
    schema.promoteStudentsSchema.safeParse({
      branch: "Main Branch",
      sourceClassName: "Class 12",
      sourceSection: "A",
      targetClassName: "Class 12",
      targetSection: "A",
      studentIds: ["s-1"],
    }).success,
    false,
  );

  // Create two active students + one inactive student in UKG-A
  const a = await studentsService.createStudent(
    makeStudentInput({ name: "Active A", className: "UKG", section: "A" }),
    scope,
  );
  const b = await studentsService.createStudent(
    makeStudentInput({ name: "Active B", className: "UKG", section: "A" }),
    scope,
  );
  const inactive = await studentsService.createStudent(
    makeStudentInput({
      name: "Inactive C",
      className: "UKG",
      section: "A",
      status: "inactive",
    }),
    scope,
  );
  await studentsService.addStudentDocument(
    a.data.id,
    {
      name: "Birth Certificate",
      fileName: "birth.pdf",
      fileType: "application/pdf",
      fileSize: 1024,
    },
    scope,
  );

  // All-or-nothing: including inactive student aborts whole batch
  const aborted = await studentsService.promoteStudents(
    {
      branch: "Main Branch",
      sourceClassName: "UKG",
      sourceSection: "A",
      targetClassName: "Class 1",
      targetSection: "B",
      studentIds: [a.data.id, inactive.data.id],
    },
    scope,
  );
  assert.equal(aborted.ok, false);
  assert.equal(aborted.code, "VALIDATION");
  assert.equal(
    (await studentsService.getStudentById(a.data.id, scope)).data.className,
    "UKG",
  );

  // Valid batch promotes in old roll order while preserving admissionNo, guardians, and documents
  const promoted = await studentsService.promoteStudents(
    {
      branch: "Main Branch",
      sourceClassName: "UKG",
      sourceSection: "A",
      targetClassName: "Class 1",
      targetSection: "B",
      studentIds: [b.data.id, a.data.id],
    },
    scope,
  );
  assert.equal(promoted.ok, true);
  assert.equal(promoted.count, 2);

  const afterA = (await studentsService.getStudentById(a.data.id, scope)).data;
  const afterB = (await studentsService.getStudentById(b.data.id, scope)).data;
  assert.equal(afterA.className, "Class 1");
  assert.equal(afterA.section, "B");
  assert.equal(afterA.rollNumber, 1);
  assert.equal(afterB.rollNumber, 2);
  assert.equal(afterA.admissionNo, a.data.admissionNo);
  assert.deepEqual(afterA.guardians, a.data.guardians);
  assert.equal(afterA.documents.length, 1);
});

test("14. Withdrawal date validation (IST) and mutation guards", async () => {
  const userRef = { current: null };
  const schema = loadTs("src/schemas/students/student.schema.ts");
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const today = schema.getTodayIsoDate();
  assert.equal(
    schema.withdrawStudentSchema.safeParse({
      withdrawnAt: today,
      withdrawalReason: "Relocation to another city.",
    }).success,
    true,
  );
  assert.equal(
    schema.withdrawStudentSchema.safeParse({
      withdrawnAt: "2026-02-30",
      withdrawalReason: "Invalid calendar date.",
    }).success,
    false,
  );
  assert.equal(
    schema.withdrawStudentSchema.safeParse({
      withdrawnAt: "2099-01-01",
      withdrawalReason: "Future date must fail.",
    }).success,
    false,
  );

  const created = await studentsService.createStudent(
    makeStudentInput({ branch: "Main Branch" }),
    scope,
  );
  const withdrawn = await studentsService.withdrawStudent(
    created.data.id,
    { withdrawnAt: today, withdrawalReason: "Transferred out of school." },
    scope,
  );
  assert.equal(withdrawn.ok, true);

  // Blocks edit, second withdrawal, promotion, transfer, document add/remove
  assert.equal(
    (
      await studentsService.updateStudent(
        created.data.id,
        makeStudentInput({ name: "Cannot Edit" }),
        scope,
      )
    ).code,
    "VALIDATION",
  );
  assert.equal(
    (
      await studentsService.withdrawStudent(
        created.data.id,
        { withdrawnAt: today, withdrawalReason: "Second withdrawal blocked." },
        scope,
      )
    ).code,
    "VALIDATION",
  );
  assert.equal(
    (
      await studentsService.promoteStudents(
        {
          branch: "Main Branch",
          sourceClassName: "Class 5",
          sourceSection: "A",
          targetClassName: "Class 6",
          targetSection: "A",
          studentIds: [created.data.id],
        },
        scope,
      )
    ).code,
    "VALIDATION",
  );
  assert.equal(
    (
      await studentsService.transferStudentBranch(
        created.data.id,
        makeTransferInput({ targetBranch: "City Branch" }),
        scope,
      )
    ).code,
    "VALIDATION",
  );
  assert.equal(
    (
      await studentsService.addStudentDocument(
        created.data.id,
        {
          name: "TC",
          fileName: "tc.pdf",
          fileType: "application/pdf",
          fileSize: 512,
        },
        scope,
      )
    ).code,
    "VALIDATION",
  );
  assert.equal(
    (
      await studentsService.removeStudentDocument(created.data.id, "doc-1", scope)
    ).code,
    "VALIDATION",
  );
});

test("15. Document validation rejects invalid MIME/extension mismatch, empty, and >5 MB files", async () => {
  const schema = loadTs("src/schemas/students/student.schema.ts");
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Birth Cert",
      fileName: "birth.pdf",
      fileType: "application/pdf",
      fileSize: 2048,
    }).success,
    true,
  );
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Mismatch",
      fileName: "photo.jpg",
      fileType: "application/pdf",
      fileSize: 2048,
    }).success,
    false,
  );
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Empty",
      fileName: "empty.pdf",
      fileType: "application/pdf",
      fileSize: 0,
    }).success,
    false,
  );
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Too Big",
      fileName: "big.png",
      fileType: "image/png",
      fileSize: 5 * 1024 * 1024 + 1,
    }).success,
    false,
  );
});

test("16. Guardian search, shared sync, and Parents directory enforce organization and branch isolation", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const mainScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch"],
  };
  const bothScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const sMain = await studentsService.createStudent(
    makeStudentInput({
      name: "Main Child",
      branch: "Main Branch",
      guardians: [{ id: "g-shared", name: "Parent One", phone: "9876543210" }],
    }),
    mainScope,
  );
  const sCity = await studentsService.createStudent(
    makeStudentInput({
      name: "City Child",
      branch: "City Branch",
      guardians: [{ id: "g-shared", name: "Parent One", phone: "9876543210" }],
    }),
    bothScope,
  );
  const sForeign = await studentsService.createStudent(
    makeStudentInput({
      name: "Foreign Child",
      branch: "Main Branch",
      guardians: [{ id: "g-shared", name: "Parent One", phone: "9876543210" }],
    }),
    foreignScope,
  );
  assert.equal(sMain.ok && sCity.ok && sForeign.ok, true);

  // Main-only scope sees only Main Child's guardian entry (never City or Foreign)
  const gMain = await studentsService.searchGuardians("Parent", mainScope);
  assert.equal(gMain.ok, true);
  assert.equal(gMain.data.length, 1);
  assert.equal(gMain.data[0].studentCount, 1);

  const pMain = await studentsService.getParentsList(mainScope);
  assert.equal(pMain.ok, true);
  assert.deepEqual(
    pMain.data[0].children.map((c) => c.id),
    [sMain.data.id],
  );

  // Updating shared guardian from Main-only scope must NOT mutate City or Foreign records
  await studentsService.updateStudent(
    sMain.data.id,
    makeStudentInput({
      name: "Main Child",
      branch: "Main Branch",
      guardians: [{ id: "g-shared", name: "Updated Main Name", phone: "9999999999" }],
    }),
    mainScope,
  );
  assert.equal(
    (await studentsService.getStudentById(sCity.data.id, bothScope)).data
      .guardians[0].name,
    "Parent One",
  );
  assert.equal(
    (await studentsService.getStudentById(sForeign.data.id, foreignScope)).data
      .guardians[0].name,
    "Parent One",
  );
});

test("17. Registers exclude archived/withdrawn, include active/inactive, filter by branch, and source guards CSV formula injection", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  await studentsService.createStudent(
    makeStudentInput({
      name: "Active Male Gen",
      branch: "Main Branch",
      className: "Nursery",
      section: "A",
      gender: "Male",
      category: "General",
      status: "active",
    }),
    scope,
  );
  await studentsService.createStudent(
    makeStudentInput({
      name: "Inactive Female OBC",
      branch: "Main Branch",
      className: "Nursery",
      section: "A",
      gender: "Female",
      category: "OBC",
      status: "inactive",
    }),
    scope,
  );
  const withdrawn = await studentsService.createStudent(
    makeStudentInput({
      name: "Withdrawn Excluded",
      branch: "Main Branch",
      className: "Nursery",
      section: "A",
      gender: "Male",
      category: "SC",
    }),
    scope,
  );
  await studentsService.withdrawStudent(
    withdrawn.data.id,
    { withdrawnAt: "2026-12-01", withdrawalReason: "Excluded from register." },
    scope,
  );
  const archived = await studentsService.createStudent(
    makeStudentInput({
      name: "Archived Excluded",
      branch: "Main Branch",
      className: "Nursery",
      section: "A",
      gender: "Female",
      category: "ST",
    }),
    scope,
  );
  await studentsService.withdrawStudent(
    archived.data.id,
    { withdrawnAt: "2026-12-01", withdrawalReason: "Withdrawn before archive." },
    scope,
  );
  await studentsService.deleteStudent(archived.data.id, scope);
  await studentsService.createStudent(
    makeStudentInput({
      name: "City EWS",
      branch: "City Branch",
      className: "Nursery",
      section: "A",
      gender: "Female",
      category: "EWS",
    }),
    scope,
  );

  const allRows = await studentsService.getStudentRegisters(undefined, scope);
  assert.equal(allRows.ok, true);
  assert.equal(allRows.data.length, 1);
  assert.equal(allRows.data[0].total, 3);
  assert.equal(allRows.data[0].genders.Male, 1);
  assert.equal(allRows.data[0].genders.Female, 2);
  assert.equal(allRows.data[0].categories.General, 1);
  assert.equal(allRows.data[0].categories.OBC, 1);
  assert.equal(allRows.data[0].categories.EWS, 1);
  assert.equal(allRows.data[0].categories.SC, 0);
  assert.equal(allRows.data[0].categories.ST, 0);

  const mainOnly = await studentsService.getStudentRegisters("Main Branch", scope);
  assert.equal(mainOnly.ok, true);
  assert.equal(mainOnly.data[0].total, 2);

  // Confirm CSV UTF-8 BOM & formula-injection guard in student-registers.tsx
  const regSource = fs.readFileSync(
    path.join(ROOT, "src/components/organisms/students/student-registers.tsx"),
    "utf8",
  );
  assert.equal(regSource.includes("/^[=+\\-@\\t\\r]/"), true);
  assert.equal(regSource.includes("\\uFEFF"), true);
});

test("18. STUDENT account reactivation rejects duplicate link, missing/archived/cross-org student, branch mismatch, unauthorized branch, and prod mode", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const mocks = {
    "next/cache": {
      updateTag: () => {},
      revalidatePath: () => {},
    },
    "@/lib/auth-session": {
      getCurrentUser: async () => userRef.current,
    },
  };
  const cache = new Map();
  const mgmt = loadTs("src/services/users/user-management.service.ts", mocks, cache);
  const userActions = loadTs(
    "src/app/(dashboard)/settings/users/actions.ts",
    mocks,
    cache,
  );

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const actor = {
    id: "sa-1",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };
  userRef.current = actor;

  const s1 = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Reactivate One", branch: "Main Branch" }),
      scope,
    )
  ).data;
  const s2 = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Reactivate Two", branch: "Main Branch" }),
      scope,
    )
  ).data;
  const sForeign = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Foreign Stu", branch: "Main Branch" }),
      foreignScope,
    )
  ).data;

  // 1) Duplicate active STUDENT link -> CONFLICT on both store and service/action
  const u1 = store.registerDevUser({
    fullName: "First Login",
    email: "u1@school.test",
    mobileNumber: "9876543211",
    loginId: "STU_U1",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: s1.id,
  });
  store.setDevUserActive(u1.user.id, false, store.DEV_ORGANIZATION_ID);
  const u2 = store.registerDevUser({
    fullName: "Replacement Login",
    email: "u2@school.test",
    mobileNumber: "9876543212",
    loginId: "STU_U2",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: s1.id,
  });
  assert.equal(u2.ok, true);

  assert.equal(
    store.setDevUserActive(u1.user.id, true, store.DEV_ORGANIZATION_ID).code,
    "CONFLICT",
  );
  assert.equal((await mgmt.setManagedUserActive(actor, u1.user.id, true)).code, "CONFLICT");
  assert.equal((await userActions.setUserActiveAction(u1.user.id, true)).code, "CONFLICT");

  // 2) Student transferred while login was inactive -> branch mismatch VALIDATION
  const uTransfer = store.registerDevUser({
    fullName: "Moved Student Login",
    email: "moved@school.test",
    mobileNumber: "9876543213",
    loginId: "STU_MOVED",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: s2.id,
  });
  store.setDevUserActive(uTransfer.user.id, false, store.DEV_ORGANIZATION_ID);
  assert.equal(
    (
      await studentsService.transferStudentBranch(
        s2.id,
        makeTransferInput({ targetBranch: "City Branch" }),
        scope,
      )
    ).ok,
    true,
  );
  assert.equal(
    (await mgmt.setManagedUserActive(actor, uTransfer.user.id, true)).code,
    "VALIDATION",
  );

  // 3) Unauthorized branch actor -> FORBIDDEN
  const mainOnlyActor = { ...actor, authorizedBranchIds: ["Main Branch"] };
  assert.equal(
    (await mgmt.setManagedUserActive(mainOnlyActor, uTransfer.user.id, true)).code,
    "FORBIDDEN",
  );

  // 4) Archived linked student -> NOT_FOUND
  assert.equal(
    (
      await studentsService.withdrawStudent(
        s2.id,
        { withdrawnAt: "2026-12-01", withdrawalReason: "Withdrawn before archive." },
        scope,
      )
    ).ok,
    true,
  );
  assert.equal((await studentsService.deleteStudent(s2.id, scope)).ok, true);
  assert.equal(
    (await mgmt.setManagedUserActive(actor, uTransfer.user.id, true)).code,
    "NOT_FOUND",
  );

  // 5) Cross-org linked student -> NOT_FOUND
  const uCrossOrg = store.registerDevUser({
    fullName: "Cross Org Login",
    email: "cross@school.test",
    mobileNumber: "9876543214",
    loginId: "STU_CROSS",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: sForeign.id,
  });
  store.setDevUserActive(uCrossOrg.user.id, false, store.DEV_ORGANIZATION_ID);
  assert.equal(
    (await mgmt.setManagedUserActive(actor, uCrossOrg.user.id, true)).code,
    "NOT_FOUND",
  );

  // 6) Valid reactivation after replacement is deactivated succeeds
  store.setDevUserActive(u2.user.id, false, store.DEV_ORGANIZATION_ID);
  const reactivated = await mgmt.setManagedUserActive(actor, u1.user.id, true);
  assert.equal(reactivated.ok, true);
  assert.equal(reactivated.data.isActive, true);

  // 7) Non-STUDENT reactivation still works normally
  const teacher = store.registerDevUser({
    fullName: "Teacher Reactivate",
    email: "treact@school.test",
    mobileNumber: "9876543215",
    loginId: "TREACT",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  store.setDevUserActive(teacher.user.id, false, store.DEV_ORGANIZATION_ID);
  assert.equal(
    (await mgmt.setManagedUserActive(actor, teacher.user.id, true)).ok,
    true,
  );

  // 8) Production mode fails closed with UNAVAILABLE
  process.env.NODE_ENV = "production";
  assert.equal(
    store.setDevUserActive(u2.user.id, true, store.DEV_ORGANIZATION_ID).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await mgmt.setManagedUserActive(actor, u2.user.id, true)).code,
    "UNAVAILABLE",
  );
});

test("19. Archival requires withdrawal first, deactivates linked STUDENT login, revokes session, leaves PARENT_GUARDIAN untouched, and preserves history", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions, updatedTags, revalidatedPaths } =
    setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  userRef.current = {
    id: "sa-1",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ name: "Archive Target", branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);
  await studentsService.addStudentDocument(
    created.data.id,
    {
      name: "Birth Cert",
      fileName: "birth.pdf",
      fileType: "application/pdf",
      fileSize: 1024,
    },
    scope,
  );
  await studentsService.transferStudentBranch(
    created.data.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );

  // Active (non-withdrawn) student cannot be archived via service or action
  assert.equal(
    (await studentsService.deleteStudent(created.data.id, scope)).code,
    "VALIDATION",
  );
  assert.equal(
    (await actions.deleteStudentAction(created.data.id)).code,
    "VALIDATION",
  );

  // Inactive (non-withdrawn) student also cannot be archived
  const inactiveStu = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Inactive Non-Withdrawn", status: "inactive" }),
      scope,
    )
  ).data;
  assert.equal(
    (await studentsService.deleteStudent(inactiveStu.id, scope)).code,
    "VALIDATION",
  );

  // Link active STUDENT account + active session + PARENT_GUARDIAN account
  const stuLogin = store.registerDevUser({
    fullName: "Archive Target Login",
    email: "archstu@school.test",
    mobileNumber: "9876543211",
    loginId: "ARCHSTU01",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "City Branch",
    studentId: created.data.id,
  });
  const parentLogin = store.registerDevUser({
    fullName: "Parent Login",
    email: "archpar@school.test",
    mobileNumber: "9876543212",
    loginId: "ARCHPAR01",
    password: "StrongPassword@1",
    roles: ["PARENT_GUARDIAN"],
    branchId: "City Branch",
    linkedStudentIds: [created.data.id],
  });
  assert.equal(stuLogin.ok && parentLogin.ok, true);
  const stuToken = store.createDevSession(stuLogin.user.id);
  assert.ok(store.getDevUserBySessionToken(stuToken));

  // Withdraw first, then snapshot history before archiving
  assert.equal(
    (
      await studentsService.withdrawStudent(
        created.data.id,
        { withdrawnAt: "2026-12-02", withdrawalReason: "Completed transfer out." },
        scope,
      )
    ).ok,
    true,
  );
  const beforeArchive = (
    await studentsService.getStudentById(created.data.id, scope)
  ).data;

  // Archive via server action
  const archivedRes = await actions.deleteStudentAction(created.data.id);
  assert.equal(archivedRes.ok, true);
  assert.equal(updatedTags.includes("students"), true);
  assert.equal(revalidatedPaths.includes("/students"), true);
  assert.equal(revalidatedPaths.includes("/students/archived"), true);
  assert.equal(revalidatedPaths.includes("/settings/users"), true);

  // Student excluded from normal queries, present in archived list with full history
  assert.equal(
    (await studentsService.getStudentById(created.data.id, scope)).code,
    "NOT_FOUND",
  );
  const archivedList = await studentsService.queryArchivedStudents(scope);
  assert.equal(archivedList.ok, true);
  assert.equal(archivedList.data.length, 1);
  const archivedRecord = archivedList.data[0];
  assert.ok(archivedRecord.deletedAt);
  assert.equal(archivedRecord.admissionNo, beforeArchive.admissionNo);
  assert.equal(archivedRecord.rollNumber, beforeArchive.rollNumber);
  assert.deepEqual(archivedRecord.guardians, beforeArchive.guardians);
  assert.deepEqual(archivedRecord.documents, beforeArchive.documents);
  assert.deepEqual(archivedRecord.transferHistory, beforeArchive.transferHistory);
  assert.equal(archivedRecord.withdrawnAt, "2026-12-02");
  assert.equal(archivedRecord.withdrawalReason, "Completed transfer out.");

  // Duplicate archive returns NOT_FOUND
  assert.equal(
    (await studentsService.deleteStudent(created.data.id, scope)).code,
    "NOT_FOUND",
  );

  // Linked STUDENT account is deactivated and session revoked; PARENT_GUARDIAN stays active
  assert.equal(
    store.getDevUserById(stuLogin.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    false,
  );
  assert.equal(store.getDevUserBySessionToken(stuToken), null);
  assert.equal(
    store.getDevUserById(parentLogin.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    true,
  );

  // Restore clears deletedAt, preserves Withdrawn & history, does NOT reactivate STUDENT login
  revalidatedPaths.length = 0;
  const restoredRes = await actions.restoreStudentAction(created.data.id);
  assert.equal(restoredRes.ok, true);
  assert.equal(revalidatedPaths.includes("/students"), true);
  assert.equal(revalidatedPaths.includes("/students/archived"), true);
  assert.equal(revalidatedPaths.includes("/settings/users"), false);

  const afterRestore = (
    await studentsService.getStudentById(created.data.id, scope)
  ).data;
  assert.equal(afterRestore.deletedAt, null);
  assert.equal(afterRestore.withdrawnAt, "2026-12-02");
  assert.equal(afterRestore.withdrawalReason, "Completed transfer out.");
  assert.equal(afterRestore.admissionNo, beforeArchive.admissionNo);
  assert.equal(afterRestore.rollNumber, beforeArchive.rollNumber);
  assert.deepEqual(afterRestore.guardians, beforeArchive.guardians);
  assert.deepEqual(afterRestore.documents, beforeArchive.documents);
  assert.deepEqual(afterRestore.transferHistory, beforeArchive.transferHistory);
  assert.equal(
    store.getDevUserById(stuLogin.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    false,
  );
  assert.equal(
    (await studentsService.queryArchivedStudents(scope)).data.length,
    0,
  );

  // Restoring a non-archived student fails with VALIDATION
  assert.equal(
    (await studentsService.restoreStudent(created.data.id, scope)).code,
    "VALIDATION",
  );
});

test("20. Archive with duplicate active STUDENT links returns CONFLICT before setting deletedAt, and deactivation failure rolls back", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const s = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Dup Archive" }),
      scope,
    )
  ).data;
  await studentsService.withdrawStudent(
    s.id,
    { withdrawnAt: "2026-12-02", withdrawalReason: "Withdrawn for dup test." },
    scope,
  );

  const u1 = store.registerDevUser({
    fullName: "Dup A",
    email: "dupa@school.test",
    mobileNumber: "9876543211",
    loginId: "DUPA",
    password: "StrongPassword@1",
    roles: ["STUDENT"],
    branchId: "Main Branch",
    studentId: s.id,
  });
  const u2 = store.registerDevUser({
    fullName: "Dup B",
    email: "dupb@school.test",
    mobileNumber: "9876543212",
    loginId: "DUPB",
    password: "StrongPassword@1",
    roles: ["TEACHER"],
    branchId: "Main Branch",
  });
  const injected = globalThis.__devAuthUsers.find((u) => u.id === u2.user.id);
  injected.roles = ["STUDENT"];
  injected.studentId = s.id;

  assert.equal(
    (await studentsService.deleteStudent(s.id, scope)).code,
    "CONFLICT",
  );
  assert.equal(
    (await studentsService.getStudentById(s.id, scope)).ok,
    true,
  );
  assert.equal(
    store.getDevUserById(u1.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    true,
  );
  assert.equal(
    store.getDevUserById(u2.user.id, store.DEV_ORGANIZATION_ID)?.isActive,
    true,
  );

  // Deactivation failure rollback test with mock store
  const failEnv = setupEnv(userRef, {
    "@/services/dev/dev-auth.store": {
      DEV_ORGANIZATION_ID: "org-dev-smrgs",
      isDevAuthEnabled: () => process.env.NODE_ENV === "development",
      getActiveStudentAccountLinks: () => ({ ok: true, links: [] }),
      deactivateDevStudentAccount: () => ({
        ok: false,
        code: "CONFLICT",
        message: "Simulated deactivation conflict.",
      }),
    },
  });
  const sRollback = (
    await failEnv.studentsService.createStudent(
      makeStudentInput({ name: "Rollback Archive" }),
      scope,
    )
  ).data;
  await failEnv.studentsService.withdrawStudent(
    sRollback.id,
    { withdrawnAt: "2026-12-02", withdrawalReason: "Rollback test withdraw." },
    scope,
  );
  const failedArchive = await failEnv.studentsService.deleteStudent(
    sRollback.id,
    scope,
  );
  assert.equal(failedArchive.ok, false);
  assert.equal(failedArchive.code, "CONFLICT");
  assert.equal(
    (await failEnv.studentsService.getStudentById(sRollback.id, scope)).data
      .deletedAt,
    undefined,
  );
});

test("21. Archive, archived list, and restore enforce RBAC, org isolation, branch scope, and production UNAVAILABLE", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions } = setupEnv(userRef);
  const devScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const foreignScope = {
    organizationId: "org-foreign",
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const mainOnlyScope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch"],
  };

  const sCity = (
    await studentsService.createStudent(
      makeStudentInput({ name: "City Archived", branch: "City Branch" }),
      devScope,
    )
  ).data;
  await studentsService.withdrawStudent(
    sCity.id,
    { withdrawnAt: "2026-12-02", withdrawalReason: "City withdrawal reason." },
    devScope,
  );
  assert.equal((await studentsService.deleteStudent(sCity.id, devScope)).ok, true);

  // Foreign org and unauthorized branch cannot see or restore
  assert.equal(
    (await studentsService.queryArchivedStudents(foreignScope)).data.length,
    0,
  );
  assert.equal(
    (await studentsService.queryArchivedStudents(mainOnlyScope)).data.length,
    0,
  );
  assert.equal(
    (await studentsService.restoreStudent(sCity.id, foreignScope)).code,
    "NOT_FOUND",
  );
  assert.equal(
    (await studentsService.restoreStudent(sCity.id, mainOnlyScope)).code,
    "FORBIDDEN",
  );

  // Read-only role cannot archive or restore via Server Actions
  userRef.current = {
    id: "teacher-1",
    name: "Teacher",
    email: "t@school.test",
    roles: ["TEACHER"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "City Branch",
    authorizedBranchIds: [],
  };
  assert.equal((await actions.deleteStudentAction(sCity.id)).code, "FORBIDDEN");
  assert.equal((await actions.restoreStudentAction(sCity.id)).code, "FORBIDDEN");

  // Production mode fails closed with UNAVAILABLE
  process.env.NODE_ENV = "production";
  assert.equal(
    store.deactivateDevStudentAccount(sCity.id, store.DEV_ORGANIZATION_ID).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await studentsService.queryArchivedStudents(devScope)).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (await studentsService.restoreStudent(sCity.id, devScope)).code,
    "UNAVAILABLE",
  );
  assert.equal((await actions.deleteStudentAction(sCity.id)).code, "UNAVAILABLE");
  assert.equal((await actions.restoreStudentAction(sCity.id)).code, "UNAVAILABLE");
});

test("22. Duplicate document prevention rejects same normalized name and fileName without modifying existing documents", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const created = await studentsService.createStudent(
    makeStudentInput({ name: "Doc Dup Student", branch: "Main Branch" }),
    scope,
  );
  assert.equal(created.ok, true);
  const studentId = created.data.id;

  // Initial valid document
  const first = await studentsService.addStudentDocument(
    studentId,
    {
      name: "Birth Certificate",
      fileName: "birth-cert.pdf",
      fileType: "application/pdf",
      fileSize: 1024,
    },
    scope,
  );
  assert.equal(first.ok, true);
  const snapshotBefore = [
    ...(await studentsService.getStudentById(studentId, scope)).data.documents,
  ];

  // Exact duplicate rejected
  const exactDup = await studentsService.addStudentDocument(
    studentId,
    {
      name: "Birth Certificate",
      fileName: "birth-cert.pdf",
      fileType: "application/pdf",
      fileSize: 2048,
    },
    scope,
  );
  assert.equal(exactDup.ok, false);
  assert.equal(exactDup.code, "CONFLICT");

  // Case and whitespace variation rejected
  const variantDup = await studentsService.addStudentDocument(
    studentId,
    {
      name: "  birth certificate  ",
      fileName: "  BIRTH-CERT.PDF ",
      fileType: "application/pdf",
      fileSize: 2048,
    },
    scope,
  );
  assert.equal(variantDup.ok, false);
  assert.equal(variantDup.code, "CONFLICT");

  // Rejected duplicates leave existing documents array unchanged
  const afterRejects = (await studentsService.getStudentById(studentId, scope))
    .data.documents;
  assert.deepEqual(afterRejects, snapshotBefore);

  // Same name with different fileName is allowed
  const sameNameDiffFile = await studentsService.addStudentDocument(
    studentId,
    {
      name: "Birth Certificate",
      fileName: "birth-cert-v2.pdf",
      fileType: "application/pdf",
      fileSize: 1024,
    },
    scope,
  );
  assert.equal(sameNameDiffFile.ok, true);

  // Different name with same fileName is allowed
  const diffNameSameFile = await studentsService.addStudentDocument(
    studentId,
    {
      name: "Age Proof",
      fileName: "birth-cert.pdf",
      fileType: "application/pdf",
      fileSize: 1024,
    },
    scope,
  );
  assert.equal(diffNameSameFile.ok, true);

  // Valid new document is added successfully
  const validNew = await studentsService.addStudentDocument(
    studentId,
    {
      name: "Transfer Certificate",
      fileName: "tc.png",
      fileType: "image/png",
      fileSize: 4096,
    },
    scope,
  );
  assert.equal(validNew.ok, true);

  const finalDocs = (await studentsService.getStudentById(studentId, scope))
    .data.documents;
  assert.equal(finalDocs.length, 4);
  assert.equal(new Set(finalDocs.map((d) => d.id)).size, 4);
});

test("23. Document filename security validation rejects slashes, traversal, control chars, whitespace-only, and MIME mismatch", () => {
  const schema = loadTs("src/schemas/students/student.schema.ts");

  // Valid PDF, JPG, JPEG, PNG filenames (including uppercase extensions)
  const validCases = [
    { fileName: "birth-certificate.pdf", fileType: "application/pdf" },
    { fileName: "student_photo.JPG", fileType: "image/jpeg" },
    { fileName: "id card.jpeg", fileType: "image/jpeg" },
    { fileName: "transfer-cert.PNG", fileType: "image/png" },
  ];
  for (const item of validCases) {
    assert.equal(
      schema.studentDocumentMetaSchema.safeParse({
        name: "Valid Document",
        fileName: item.fileName,
        fileType: item.fileType,
        fileSize: 2048,
      }).success,
      true,
      `Expected valid filename to pass: ${item.fileName}`,
    );
  }

  // Forward slash, backslash, path traversal '..', control chars (null/newline/DEL), whitespace-only
  const unsafeNames = [
    "folder/birth.pdf",
    "/birth.pdf",
    "folder\\birth.pdf",
    "\\birth.pdf",
    "../birth.pdf",
    "birth..v2.pdf",
    "birth\0.pdf",
    "birth\n.pdf",
    "birth.pdf\n",
    "\rbirth.pdf",
    "birth\t.pdf",
    "birth\x7f.pdf",
    "   ",
    "",
  ];
  for (const fileName of unsafeNames) {
    assert.equal(
      schema.studentDocumentMetaSchema.safeParse({
        name: "Unsafe Document",
        fileName,
        fileType: "application/pdf",
        fileSize: 2048,
      }).success,
      false,
      `Expected unsafe filename to be rejected: ${JSON.stringify(fileName)}`,
    );
  }

  // MIME and extension mismatch still rejected
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Mismatch Document",
      fileName: "photo.jpg",
      fileType: "application/pdf",
      fileSize: 2048,
    }).success,
    false,
  );
  assert.equal(
    schema.studentDocumentMetaSchema.safeParse({
      name: "Mismatch Document",
      fileName: "scan.pdf",
      fileType: "image/png",
      fileSize: 2048,
    }).success,
    false,
  );
});

test("24. Transfer schema validates clearances, IST calendar dates, and reason length boundaries", () => {
  const schema = loadTs("src/schemas/students/student.schema.ts");
  const today = schema.getTodayIsoDate();

  // Valid baseline
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "Moved",
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    true,
  );
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "a".repeat(200),
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    true,
  );

  // Missing clearance fields
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "Valid transfer reason",
      clearance: { library: true, inventory: true },
    }).success,
    false,
  );
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "Valid transfer reason",
      clearance: { fees: true, inventory: true },
    }).success,
    false,
  );
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "Valid transfer reason",
      clearance: { fees: true, library: true },
    }).success,
    false,
  );

  // Each clearance explicitly false
  for (const key of ["fees", "library", "inventory"]) {
    assert.equal(
      schema.transferBranchSchema.safeParse({
        targetBranch: "City Branch",
        transferredAt: today,
        reason: "Valid transfer reason",
        clearance: { fees: true, library: true, inventory: true, [key]: false },
      }).success,
      false,
      `Expected clearance.${key}=false to be rejected`,
    );
  }

  // Invalid calendar date and future IST date
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: "2026-02-30",
      reason: "Valid transfer reason",
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    false,
  );
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: "2099-01-01",
      reason: "Valid transfer reason",
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    false,
  );

  // Reason shorter than 5 and longer than 200 characters
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "Move",
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    false,
  );
  assert.equal(
    schema.transferBranchSchema.safeParse({
      targetBranch: "City Branch",
      transferredAt: today,
      reason: "a".repeat(201),
      clearance: { fees: true, library: true, inventory: true },
    }).success,
    false,
  );
});

test("25. transferStudentBranch rejects same target branch, inactive student, and archived student without mutation", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  // Same target branch as source branch
  const active = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Same Branch Student", branch: "Main Branch" }),
      scope,
    )
  ).data;
  const sameBranchRes = await studentsService.transferStudentBranch(
    active.id,
    makeTransferInput({ targetBranch: "Main Branch" }),
    scope,
  );
  assert.equal(sameBranchRes.ok, false);
  assert.equal(sameBranchRes.code, "VALIDATION");
  const afterSame = (await studentsService.getStudentById(active.id, scope)).data;
  assert.equal(afterSame.branch, "Main Branch");
  assert.equal(afterSame.rollNumber, active.rollNumber);
  assert.equal(afterSame.transferHistory.length, 0);

  // Inactive student
  const inactive = (
    await studentsService.createStudent(
      makeStudentInput({
        name: "Inactive Transfer",
        branch: "Main Branch",
        status: "inactive",
      }),
      scope,
    )
  ).data;
  const inactiveRes = await studentsService.transferStudentBranch(
    inactive.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );
  assert.equal(inactiveRes.ok, false);
  assert.equal(inactiveRes.code, "VALIDATION");
  const afterInactive = (await studentsService.getStudentById(inactive.id, scope))
    .data;
  assert.equal(afterInactive.branch, "Main Branch");
  assert.equal(afterInactive.rollNumber, inactive.rollNumber);
  assert.equal(afterInactive.transferHistory.length, 0);

  // Archived student (withdrawn then soft-deleted per approved archival policy)
  const archived = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Archived Transfer", branch: "Main Branch" }),
      scope,
    )
  ).data;
  await studentsService.withdrawStudent(
    archived.id,
    { withdrawnAt: "2026-12-01", withdrawalReason: "Withdrawn before archive." },
    scope,
  );
  await studentsService.deleteStudent(archived.id, scope);
  const archivedRes = await studentsService.transferStudentBranch(
    archived.id,
    makeTransferInput({ targetBranch: "City Branch" }),
    scope,
  );
  assert.equal(archivedRes.ok, false);
  assert.equal(archivedRes.code, "VALIDATION");
  const archivedList = (await studentsService.queryArchivedStudents(scope)).data;
  const afterArchived = archivedList.find((s) => s.id === archived.id);
  assert.equal(afterArchived.branch, "Main Branch");
  assert.equal(afterArchived.rollNumber, archived.rollNumber);
  assert.equal(afterArchived.transferHistory.length, 0);
  assert.ok(afterArchived.deletedAt);
});

test("26. transferStudentBranchAction rejects unauthorized roles with FORBIDDEN", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const student = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Role Guard Student", branch: "Main Branch" }),
      scope,
    )
  ).data;

  const deniedRoles = [
    "SCHOOL_ADMIN",
    "PRINCIPAL",
    "TEACHER",
    "ACCOUNTANT",
    "STUDENT",
    "PARENT_GUARDIAN",
  ];
  for (const role of deniedRoles) {
    userRef.current = {
      id: `user-${role}`,
      name: role,
      email: `${role.toLowerCase()}@school.test`,
      roles: [role],
      organizationId: store.DEV_ORGANIZATION_ID,
      branchId: "Main Branch",
      authorizedBranchIds: ["Main Branch", "City Branch"],
      studentId: role === "STUDENT" ? student.id : null,
      linkedStudentIds: role === "PARENT_GUARDIAN" ? [student.id] : [],
    };
    const res = await actions.transferStudentBranchAction(
      student.id,
      makeTransferInput({ targetBranch: "City Branch" }),
    );
    assert.equal(res.ok, false, `Expected ${role} to be rejected`);
    assert.equal(res.code, "FORBIDDEN", `Expected FORBIDDEN for ${role}`);
  }

  const unchanged = (await studentsService.getStudentById(student.id, scope)).data;
  assert.equal(unchanged.branch, "Main Branch");
  assert.equal(unchanged.transferHistory.length, 0);
});

test("27. Multiple sequential transfers preserve ordered history, previous roll numbers, and core student data", async () => {
  const userRef = { current: null };
  const { store, studentsService } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const created = (
    await studentsService.createStudent(
      makeStudentInput({
        name: "Multi Transfer Student",
        branch: "Main Branch",
        category: "OBC",
        guardians: [
          { id: "g-1", name: "Guardian One", phone: "9876543210" },
          { id: "g-2", name: "Guardian Two", phone: "9876543211" },
        ],
      }),
      scope,
    )
  ).data;
  const docRes = await studentsService.addStudentDocument(
    created.id,
    {
      name: "Birth Certificate",
      fileName: "birth-cert.pdf",
      fileType: "application/pdf",
      fileSize: 2048,
    },
    scope,
  );
  assert.equal(docRes.ok, true);
  const initialDocs = [docRes.data];

  // Transfer 1: Main Branch -> City Branch
  const t1 = await studentsService.transferStudentBranch(
    created.id,
    makeTransferInput({
      targetBranch: "City Branch",
      transferredAt: "2026-10-01",
      reason: "First relocation to City Branch.",
    }),
    scope,
  );
  assert.equal(t1.ok, true);
  const rollInCity = t1.student.rollNumber;

  // Transfer 2: City Branch -> Main Branch
  const t2 = await studentsService.transferStudentBranch(
    created.id,
    makeTransferInput({
      targetBranch: "Main Branch",
      transferredAt: "2026-11-15",
      reason: "Returned to Main Branch campus.",
    }),
    scope,
  );
  assert.equal(t2.ok, true);

  const final = (await studentsService.getStudentById(created.id, scope)).data;
  assert.equal(final.branch, "Main Branch");
  assert.equal(final.admissionNo, created.admissionNo);
  assert.equal(final.category, "OBC");
  assert.deepEqual(final.guardians, created.guardians);
  assert.deepEqual(final.documents, initialDocs);
  assert.equal(final.transferHistory.length, 2);

  assert.equal(final.transferHistory[0].fromBranch, "Main Branch");
  assert.equal(final.transferHistory[0].toBranch, "City Branch");
  assert.equal(final.transferHistory[0].transferredAt, "2026-10-01");
  assert.equal(final.transferHistory[0].reason, "First relocation to City Branch.");
  assert.equal(final.transferHistory[0].previousRollNumber, created.rollNumber);

  assert.equal(final.transferHistory[1].fromBranch, "City Branch");
  assert.equal(final.transferHistory[1].toBranch, "Main Branch");
  assert.equal(final.transferHistory[1].transferredAt, "2026-11-15");
  assert.equal(final.transferHistory[1].reason, "Returned to Main Branch campus.");
  assert.equal(final.transferHistory[1].previousRollNumber, rollInCity);
});

test("28. CITY_REGIONAL_HEAD enforces assignedRegionIds, blocks cross-region transfers (SUPER_GROUP_ADMIN only), allows intra-region transfers, and persists region assignments safely", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions } = setupEnv(userRef);
  const mocks = {
    "next/cache": {
      updateTag: () => {},
      revalidatePath: () => {},
    },
    "@/lib/auth-session": {
      getCurrentUser: async () => userRef.current,
    },
  };
  const cache = new Map();
  const queries = loadTs(
    "src/services/students/students.queries.ts",
    mocks,
    cache,
  );
  const mgmt = loadTs(
    "src/services/users/user-management.service.ts",
    mocks,
    cache,
  );
  const regSchema = loadTs(
    "src/schemas/users/register-user.schema.ts",
    mocks,
    cache,
  );
  const orgStore = loadTs(
    "src/services/dev/dev-organization.store.ts",
    mocks,
    cache,
  );

  // Trigger seed state
  assert.equal(orgStore.listDevRegions(store.DEV_ORGANIZATION_ID).length, 2);
  assert.equal(orgStore.listDevBranches(store.DEV_ORGANIZATION_ID).length, 2);

  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };
  const student = (
    await studentsService.createStudent(
      makeStudentInput({ name: "Regional Transfer Student", branch: "Main Branch" }),
      scope,
    )
  ).data;

  // 1) Missing / undefined / empty assignedRegionIds fails closed
  for (const emptyRegions of [undefined, []]) {
    const regionalHead = {
      id: "regional-empty",
      name: "Regional Head",
      email: "regional@school.test",
      roles: ["CITY_REGIONAL_HEAD"],
      organizationId: store.DEV_ORGANIZATION_ID,
      branchId: null,
      authorizedBranchIds: [],
      assignedRegionIds: emptyRegions,
    };
    assert.deepEqual(queries.getAuthorizedStudentBranches(regionalHead), []);
    assert.equal(queries.resolveStudentScope(regionalHead).code, "FORBIDDEN");
    userRef.current = regionalHead;
    assert.equal(
      (
        await actions.transferStudentBranchAction(
          student.id,
          makeTransferInput({ targetBranch: "City Branch" }),
        )
      ).code,
      "FORBIDDEN",
    );
  }

  // 2) Single-region head (reg-dev-north) sees only Main Branch and cannot transfer to Central (City Branch)
  const northHead = {
    id: "regional-north",
    name: "North Regional Head",
    email: "north@school.test",
    roles: ["CITY_REGIONAL_HEAD"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: null,
    authorizedBranchIds: [],
    assignedRegionIds: ["reg-dev-north"],
  };
  assert.deepEqual(queries.getAuthorizedStudentBranches(northHead), [
    "Main Branch",
  ]);
  userRef.current = northHead;
  assert.equal(
    (
      await actions.transferStudentBranchAction(
        student.id,
        makeTransferInput({ targetBranch: "City Branch" }),
      )
    ).code,
    "FORBIDDEN",
  );

  // 3) Multi-region head (North + Central) can view BOTH branches, yet cross-region transfer is SUPER_GROUP_ADMIN only
  const bothRegionsHead = {
    ...northHead,
    id: "regional-both",
    assignedRegionIds: ["reg-dev-north", "reg-dev-central"],
  };
  assert.deepEqual(queries.getAuthorizedStudentBranches(bothRegionsHead), [
    "Main Branch",
    "City Branch",
  ]);
  assert.equal(
    queries.canRegionalHeadTransferBetween(
      bothRegionsHead,
      "Main Branch",
      "City Branch",
    ),
    false,
  );
  userRef.current = bothRegionsHead;
  assert.equal(
    (
      await actions.transferStudentBranchAction(
        student.id,
        makeTransferInput({ targetBranch: "City Branch" }),
      )
    ).code,
    "FORBIDDEN",
  );

  // 4) Foreign-org regional head fails closed even with dev region IDs
  const foreignHead = {
    ...northHead,
    id: "regional-foreign",
    organizationId: "org-foreign",
  };
  assert.deepEqual(queries.getAuthorizedStudentBranches(foreignHead), []);

  // 5) Intra-region transfer by CITY_REGIONAL_HEAD succeeds when both branches share an assigned region
  const br2 = globalThis.__devOrgState.branches.find(
    (b) => b.id === "br-dev-002",
  );
  const originalBr2Region = br2.regionId;
  br2.regionId = "reg-dev-north";
  userRef.current = northHead;
  const intraRes = await actions.transferStudentBranchAction(
    student.id,
    makeTransferInput({
      targetBranch: "City Branch",
      transferredAt: "2026-12-01",
      reason: "Intra-region transfer approved.",
    }),
  );
  assert.equal(intraRes.ok, true);
  assert.equal(
    (await studentsService.getStudentById(student.id, scope)).data.branch,
    "City Branch",
  );
  // Restore region topology
  br2.regionId = originalBr2Region;

  // 6) SUPER_GROUP_ADMIN can still approve cross-region transfer (City [Central] -> Main [North])
  const superAdmin = {
    id: "sa-1",
    name: "Super Admin",
    email: "sa@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };
  userRef.current = superAdmin;
  const crossBySuper = await actions.transferStudentBranchAction(
    student.id,
    makeTransferInput({
      targetBranch: "Main Branch",
      transferredAt: "2026-12-02",
      reason: "Cross-region transfer by super admin.",
    }),
  );
  assert.equal(crossBySuper.ok, true);

  // 7) assignedRegionIds persistence, org validation, non-role rejection, and role-change clearing
  assert.equal(
    regSchema.registerUserSchema.safeParse({
      fullName: "Teacher Bad Region",
      email: "treg@school.test",
      mobileNumber: "9876543210",
      loginId: "TREG01",
      password: "StrongPassword@1",
      confirmPassword: "StrongPassword@1",
      roles: ["TEACHER"],
      branchId: "Main Branch",
      assignedRegionIds: ["reg-dev-north"],
    }).success,
    false,
  );
  assert.equal(
    (
      await mgmt.validateAssignedRegions(superAdmin, {
        roles: ["CITY_REGIONAL_HEAD"],
        assignedRegionIds: ["nonexistent-region"],
      })
    ).code,
    "NOT_FOUND",
  );
  const regUser = store.registerDevUser({
    fullName: "North Regional User",
    email: "nreg@school.test",
    mobileNumber: "9876543219",
    loginId: "NREG01",
    password: "StrongPassword@1",
    roles: ["CITY_REGIONAL_HEAD"],
    branchId: "Main Branch",
    assignedRegionIds: ["reg-dev-north", " reg-dev-north "],
  });
  assert.equal(regUser.ok, true);
  assert.deepEqual(regUser.user.assignedRegionIds, ["reg-dev-north"]);
  const sessionToken = store.createDevSession(regUser.user.id);
  assert.deepEqual(
    store.getDevUserBySessionToken(sessionToken)?.assignedRegionIds,
    ["reg-dev-north"],
  );

  // Changing role away from CITY_REGIONAL_HEAD clears assignedRegionIds
  const demoted = store.updateDevUser(
    regUser.user.id,
    {
      fullName: "Now Principal",
      email: "nreg@school.test",
      mobileNumber: "9876543219",
      loginId: "NREG01",
      roles: ["PRINCIPAL"],
      branchId: "Main Branch",
    },
    store.DEV_ORGANIZATION_ID,
  );
  assert.equal(demoted.ok, true);
  assert.deepEqual(demoted.user.assignedRegionIds, []);
});

test("29. Transfer audit details record exact roll numbers and authenticated actor ID, ignore client spoof, keep legacy records valid, and survive lifecycle", async () => {
  const userRef = { current: null };
  const { store, studentsService, actions } = setupEnv(userRef);
  const scope = {
    organizationId: store.DEV_ORGANIZATION_ID,
    allowedBranches: ["Main Branch", "City Branch"],
  };

  const created = (
    await studentsService.createStudent(
      makeStudentInput({
        name: "Audit History Student",
        branch: "Main Branch",
        className: "Class 5",
        section: "A",
      }),
      scope,
    )
  ).data;

  // Seed a legacy transfer history record without newRollNumber / approvedBy
  const legacyRecord = {
    id: "legacy-transfer-1",
    fromBranch: "City Branch",
    toBranch: "Main Branch",
    transferredAt: "2026-09-01",
    reason: "Legacy transfer record.",
    previousRollNumber: 7,
  };
  const storedIdx = globalThis.__students.findIndex((s) => s.id === created.id);
  globalThis.__students[storedIdx] = {
    ...globalThis.__students[storedIdx],
    transferHistory: [legacyRecord],
  };

  // Authenticated actor with distinct stable ID and display name
  userRef.current = {
    id: "usr-stable-admin-id",
    name: "Display Name Should Not Be Stored",
    email: "admin@school.test",
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: store.DEV_ORGANIZATION_ID,
    branchId: "Main Branch",
    authorizedBranchIds: ["Main Branch", "City Branch"],
  };

  // Client attempts to spoof approvedBy in raw input
  const res = await actions.transferStudentBranchAction(created.id, {
    ...makeTransferInput({
      targetBranch: "City Branch",
      transferredAt: "2026-12-01",
      reason: "Relocated with audit trail.",
    }),
    approvedBy: "spoofed-client-id",
  });
  assert.equal(res.ok, true);

  const afterTransfer = (
    await studentsService.getStudentById(created.id, scope)
  ).data;
  assert.equal(afterTransfer.transferHistory.length, 2);

  // Legacy record stays valid and untouched without optional fields
  assert.deepEqual(afterTransfer.transferHistory[0], legacyRecord);
  assert.equal(afterTransfer.transferHistory[0].newRollNumber, undefined);
  assert.equal(afterTransfer.transferHistory[0].approvedBy, undefined);

  // New transfer record captures exact previousRollNumber, newRollNumber, and stable user ID
  const latest = afterTransfer.transferHistory[1];
  assert.equal(latest.previousRollNumber, created.rollNumber);
  assert.equal(latest.newRollNumber, afterTransfer.rollNumber);
  assert.equal(latest.approvedBy, "usr-stable-admin-id");
  assert.notEqual(latest.approvedBy, "Display Name Should Not Be Stored");
  assert.notEqual(latest.approvedBy, "spoofed-client-id");

  // Survives update
  assert.equal(
    (
      await studentsService.updateStudent(
        created.id,
        makeStudentInput({
          name: "Audit History Student Updated",
          branch: "City Branch",
          className: "Class 5",
          section: "A",
        }),
        scope,
      )
    ).ok,
    true,
  );
  assert.deepEqual(
    (await studentsService.getStudentById(created.id, scope)).data
      .transferHistory[1],
    latest,
  );

  // Survives promotion
  assert.equal(
    (
      await studentsService.promoteStudents(
        {
          branch: "City Branch",
          sourceClassName: "Class 5",
          sourceSection: "A",
          targetClassName: "Class 6",
          targetSection: "A",
          studentIds: [created.id],
        },
        scope,
      )
    ).ok,
    true,
  );
  assert.deepEqual(
    (await studentsService.getStudentById(created.id, scope)).data
      .transferHistory[1],
    latest,
  );

  // Survives withdrawal
  assert.equal(
    (
      await studentsService.withdrawStudent(
        created.id,
        { withdrawnAt: "2026-12-02", withdrawalReason: "Withdrawn after audit." },
        scope,
      )
    ).ok,
    true,
  );
  assert.deepEqual(
    (await studentsService.getStudentById(created.id, scope)).data
      .transferHistory[1],
    latest,
  );

  // Survives soft-delete archive
  assert.equal((await studentsService.deleteStudent(created.id, scope)).ok, true);
  const archived = (await studentsService.queryArchivedStudents(scope)).data.find(
    (s) => s.id === created.id,
  );
  assert.deepEqual(archived.transferHistory[1], latest);

  // Survives restore
  assert.equal((await studentsService.restoreStudent(created.id, scope)).ok, true);
  const restored = (await studentsService.getStudentById(created.id, scope)).data;
  assert.deepEqual(restored.transferHistory[0], legacyRecord);
  assert.deepEqual(restored.transferHistory[1], latest);
});
