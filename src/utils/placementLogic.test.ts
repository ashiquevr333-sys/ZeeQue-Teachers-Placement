import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIVISION_CODES,
  SCHOOLS,
  createInitialSnapshot,
  makeDivisionKey,
} from '../data/seedData';
import {
  autoFillDraftSlots,
  buildTeacherAssignmentIndex,
  filterAndSortSchools,
  generateTeachersCsv,
  generateTeachersTemplateCsv,
  generateVerifiedCsv,
  getClassStats,
  getEligibleTeachersForSlot,
  getGlobalKpis,
  getMarkerCategory,
  getSchoolStats,
  parseAndApplyTeachersCsv,
  parseCsvRows,
  pushHistory,
  validateBackupPayload,
} from './placementLogic';
import type { DivisionCode, SlotArray } from '../types/placement';

test('seed data contains 20 schools and 20 teachers with deterministic student counts 22..32', () => {
  const snap = createInitialSnapshot();
  assert.equal(SCHOOLS.length, 20);
  assert.equal(snap.teachers.length, 20);
  assert.equal(snap.teachers[0].id, 'ZQ-001');
  assert.equal(snap.teachers[19].id, 'ZQ-020');

  for (const val of Object.values(snap.studentCounts)) {
    assert.ok(val >= 22 && val <= 32, `Student count ${val} out of range`);
  }
});

test('getClassStats and getSchoolStats compute active divisions, full status, and readiness accurately', () => {
  const snap = createInitialSnapshot();
  // Remove B..G in school 01 LZQ so only A remains
  for (const div of ['B', 'C', 'D', 'E', 'F', 'G'] as DivisionCode[]) {
    snap.removedDivisions[makeDivisionKey('01', 'LZQ', div)] = true;
  }
  // Assign 3 teachers to 01::LZQ::A
  snap.assignments[makeDivisionKey('01', 'LZQ', 'A')] = ['ZQ-001', 'ZQ-002', 'ZQ-003'];

  const cStats = getClassStats('01', 'LZQ', snap.assignments, snap.removedDivisions, snap.studentCounts);
  assert.equal(cStats.totalDivisions, 1);
  assert.equal(cStats.fullDivisions, 1);
  assert.equal(cStats.assignedTeachers, 3);
  assert.equal(cStats.isFull, true);

  // Teachers are initially unmarked -> school is in_progress and not ready to verify
  const teachersMap = new Map(snap.teachers.map((t) => [t.id, t]));
  let sStats = getSchoolStats(SCHOOLS[0], snap.assignments, snap.removedDivisions, snap.studentCounts, teachersMap);
  assert.equal(sStats.unmarkedAssignedTeachers.length, 3);
  assert.equal(sStats.isReadyToVerify, false);
  assert.equal(sStats.statusBucket, 'in_progress');

  // Mark those 3 teachers
  snap.teachers[0].placementType = 'Working';
  snap.teachers[1].placementType = 'RB1 - 2027-28';
  snap.teachers[2].placementType = 'Rejoining';

  sStats = getSchoolStats(SCHOOLS[0], snap.assignments, snap.removedDivisions, snap.studentCounts, teachersMap);
  assert.equal(sStats.unmarkedAssignedTeachers.length, 0);
  assert.equal(sStats.isReadyToVerify, true);
  assert.equal(sStats.statusBucket, 'ready');
});

test('getEligibleTeachersForSlot excludes teachers assigned in other classes or other draft slots', () => {
  const snap = createInitialSnapshot();
  // Assign ZQ-001 to School 02 LZQ Div A
  snap.assignments[makeDivisionKey('02', 'LZQ', 'A')] = ['ZQ-001', null, null];
  // Assign ZQ-002 to School 01 LZQ Div A slot 0
  snap.assignments[makeDivisionKey('01', 'LZQ', 'A')] = ['ZQ-002', null, null];

  const draftClassSlots: Record<DivisionCode, SlotArray> = {
    A: ['ZQ-002', null, null],
    B: [null, null, null],
    C: [null, null, null],
    D: [null, null, null],
    E: [null, null, null],
    F: [null, null, null],
    G: [null, null, null],
  };
  const draftRemoved = Object.fromEntries(DIVISION_CODES.map((d) => [d, false])) as Record<
    DivisionCode,
    boolean
  >;

  const eligibleForSlot1 = getEligibleTeachersForSlot({
    teachers: snap.teachers,
    assignments: snap.assignments,
    removedDivisions: snap.removedDivisions,
    schoolId: '01',
    classCode: 'LZQ',
    draftClassSlots,
    draftRemoved,
    targetDivision: 'A',
    targetSlotIndex: 1,
  });

  const ids = new Set(eligibleForSlot1.map((t) => t.id));
  assert.equal(ids.has('ZQ-001'), false, 'ZQ-001 is assigned in School 02');
  assert.equal(ids.has('ZQ-002'), false, 'ZQ-002 is already in draft slot 0');
  assert.equal(ids.has('ZQ-003'), true);

  // When editing slot 0 where ZQ-002 sits, ZQ-002 should be eligible
  const eligibleForSlot0 = getEligibleTeachersForSlot({
    teachers: snap.teachers,
    assignments: snap.assignments,
    removedDivisions: snap.removedDivisions,
    schoolId: '01',
    classCode: 'LZQ',
    draftClassSlots,
    draftRemoved,
    targetDivision: 'A',
    targetSlotIndex: 0,
  });
  assert.equal(eligibleForSlot0.some((t) => t.id === 'ZQ-002'), true);
});

test('autoFillDraftSlots prioritizes marked eligible teachers first', () => {
  const snap = createInitialSnapshot();
  // Mark ZQ-005 and ZQ-010, keep ZQ-001..ZQ-004 unmarked
  snap.teachers[4].placementType = 'Working'; // ZQ-005
  snap.teachers[9].placementType = 'Transfer'; // ZQ-010

  const draftClassSlots: Record<DivisionCode, SlotArray> = {
    A: [null, null, null],
    B: [null, null, null],
    C: [null, null, null],
    D: [null, null, null],
    E: [null, null, null],
    F: [null, null, null],
    G: [null, null, null],
  };
  const draftRemoved = Object.fromEntries(
    DIVISION_CODES.map((d) => [d, d !== 'A'])
  ) as Record<DivisionCode, boolean>;

  const { nextSlots, filledCount } = autoFillDraftSlots({
    teachers: snap.teachers,
    assignments: snap.assignments,
    removedDivisions: snap.removedDivisions,
    schoolId: '01',
    classCode: 'LZQ',
    draftClassSlots,
    draftRemoved,
  });

  assert.equal(filledCount, 3);
  assert.equal(nextSlots.A[0], 'ZQ-005');
  assert.equal(nextSlots.A[1], 'ZQ-010');
  assert.equal(nextSlots.A[2], 'ZQ-001');
});

test('pushHistory caps at 20 undo steps and preserves independent snapshots', () => {
  let history: ReturnType<typeof pushHistory> = [];
  const base = createInitialSnapshot();
  for (let i = 1; i <= 25; i++) {
    history = pushHistory(history, `Step ${i}`, base);
  }
  assert.equal(history.length, 20);
  assert.equal(history[0].label, 'Step 6');
  assert.equal(history[19].label, 'Step 25');
});

test('generateVerifiedCsv outputs UTF-8 BOM and exact 17 columns', () => {
  const snap = createInitialSnapshot();
  snap.teachers[0].placementType = 'RB2 - 2027-28';
  snap.teachers[0].rbBatch = 'RB2 - 2027-28';
  snap.teachers[0].placementOption = 'Near Home District';
  snap.assignments[makeDivisionKey('01', 'LZQ', 'A')] = ['ZQ-001', null, null];
  for (const div of ['B', 'C', 'D', 'E', 'F', 'G'] as DivisionCode[]) {
    snap.removedDivisions[makeDivisionKey('01', 'LZQ', div)] = true;
    snap.removedDivisions[makeDivisionKey('01', 'MZQ', div)] = true;
    snap.removedDivisions[makeDivisionKey('01', 'UZQ', div)] = true;
  }
  snap.verifiedSchools['01'] = { verifiedAt: 'Dec 12, 2026', publishedAt: 'Dec 12, 2026' };

  const csv = generateVerifiedCsv(
    ['01'],
    snap.verifiedSchools,
    snap.assignments,
    snap.removedDivisions,
    snap.studentCounts,
    snap.teachers
  );
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.equal(
    lines[0],
    'School,Class,Division,Students,Teacher ID,Admission Number,Teacher,Mobile Number,Basic Batch,Teacher Type,RB Batch,Placement Type,Placement Option,Last Working Class,Last Working Division,Last Working School,Status'
  );
  assert.ok(lines[1].includes('01. Apex ZeeQue Preschool Varam'));
  assert.ok(lines[1].includes('ZQ-001'));
  assert.ok(lines[1].includes('FASEELA.S'));
});

test('validateBackupPayload rejects malformed JSON and accepts valid backup snapshots', () => {
  const invalid = validateBackupPayload({ foo: 'bar' });
  assert.equal(invalid.ok, false);

  const snap = createInitialSnapshot();
  const valid = validateBackupPayload({ version: 1, snapshot: snap });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.snapshot.teachers.length, 20);
  }
});

test('getMarkerCategory and KPI/filter helpers behave consistently', () => {
  assert.equal(getMarkerCategory(''), 'unmarked');
  assert.equal(getMarkerCategory('Working'), 'working');
  assert.equal(getMarkerCategory('RB1 - 2027-28'), 'rb');
  assert.equal(getMarkerCategory('Rejoining'), 'rejoining');
  assert.equal(getMarkerCategory('Transfer'), 'transfer');

  const snap = createInitialSnapshot();
  const kpis = getGlobalKpis(snap.teachers, snap.assignments, snap.removedDivisions, snap.studentCounts);
  assert.equal(kpis.totalTeachers, 20);
  assert.equal(kpis.assignedCount, 0);
  assert.equal(kpis.unassignedCount, 20);
  assert.equal(kpis.totalClassesCount, 60);

  const idx = buildTeacherAssignmentIndex(snap.assignments, snap.removedDivisions);
  assert.equal(idx.size, 0);

  const teachersMap = new Map(snap.teachers.map((t) => [t.id, t]));
  const stats = SCHOOLS.map((s) =>
    getSchoolStats(s, snap.assignments, snap.removedDivisions, snap.studentCounts, teachersMap)
  );
  const filtered = filterAndSortSchools(stats, 'Varam', 'all', 'order');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].school.id, '01');
});

test('generateTeachersCsv and generateTeachersTemplateCsv output UTF-8 BOM and valid CSV structure', () => {
  const snap = createInitialSnapshot();
  snap.teachers[0].placementType = 'Working';
  snap.teachers[0].lastWorkingClass = 'LZQ';
  snap.teachers[0].lastWorkingDivision = 'A';
  snap.teachers[0].lastWorkingSchoolId = '01';
  snap.assignments[makeDivisionKey('01', 'LZQ', 'A')] = ['ZQ-001', null, null];

  const idx = buildTeacherAssignmentIndex(snap.assignments, snap.removedDivisions);
  const exported = generateTeachersCsv(snap.teachers, idx);
  assert.ok(exported.startsWith('\uFEFF'));
  const rows = parseCsvRows(exported);
  assert.equal(rows.length, 21);
  assert.equal(rows[0][0], 'Teacher ID');
  assert.equal(rows[1][0], 'ZQ-001');
  assert.equal(rows[1][6], 'Currently working');
  assert.equal(rows[1][10], 'Div A');
  assert.equal(rows[1][12], '01. Apex ZeeQue Preschool Varam');

  const template = generateTeachersTemplateCsv();
  assert.ok(template.startsWith('\uFEFF'));
  const tplRows = parseCsvRows(template);
  assert.equal(tplRows.length, 3);
  assert.equal(tplRows[0][0], 'Teacher ID');
  assert.equal(tplRows[1][0], 'ZQ-001');
  assert.equal(tplRows[2][0], 'ZQ-021');
});

test('parseAndApplyTeachersCsv updates existing teachers, adds new teachers, handles quotes, and rejects bad CSVs', () => {
  const snap = createInitialSnapshot();

  const emptyRes = parseAndApplyTeachersCsv('Teacher ID,Teacher Name\n', snap.teachers);
  assert.equal(emptyRes.ok, false);

  const missingColRes = parseAndApplyTeachersCsv('Foo,Bar\n1,2', snap.teachers);
  assert.equal(missingColRes.ok, false);

  const csvPayload = [
    'Teacher ID,Admission Number,Teacher Name,Mobile Number,Placement Type,Placement Option,Last Working Class,Last Working Division,Last Working School',
    'ZQ-001,ADM-2711,FASEELA.S,9847422739,Currently working,,LZQ,Div A,"01. Apex ZeeQue Preschool Varam"',
    'ZQ-002,ADM-2712,FARBEENA,9847424478,RB1 - 2027-28,"Varam, Kannur",UZQ,C,Markaz ZeeQue Preschool Puthur Panoor',
    'ZQ-021,ADM-2731,NASEERA K,9847551122,Transfer,,MZQ,Div D,03',
  ].join('\r\n');

  const res = parseAndApplyTeachersCsv(`\uFEFF${csvPayload}`, snap.teachers);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.updatedCount, 2);
    assert.equal(res.addedCount, 1);
    assert.equal(res.teachers.length, 21);

    const zq1 = res.teachers.find((t) => t.id === 'ZQ-001');
    assert.equal(zq1?.placementType, 'Working');
    assert.equal(zq1?.lastWorkingClass, 'LZQ');
    assert.equal(zq1?.lastWorkingDivision, 'A');
    assert.equal(zq1?.lastWorkingSchoolId, '01');

    const zq2 = res.teachers.find((t) => t.id === 'ZQ-002');
    assert.equal(zq2?.placementType, 'RB1 - 2027-28');
    assert.equal(zq2?.rbBatch, 'RB1 - 2027-28');
    assert.equal(zq2?.placementOption, 'Varam, Kannur');
    assert.equal(zq2?.lastWorkingClass, 'UZQ');
    assert.equal(zq2?.lastWorkingDivision, 'C');
    assert.equal(zq2?.lastWorkingSchoolId, '02');

    const zq21 = res.teachers.find((t) => t.id === 'ZQ-021');
    assert.equal(zq21?.name, 'NASEERA K');
    assert.equal(zq21?.placementType, 'Transfer');
    assert.equal(zq21?.lastWorkingSchoolId, '03');
  }
});
