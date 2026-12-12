import {
  CLASS_CODES,
  DIVISION_CODES,
  NEED_TEACHERS_PER_DIVISION,
  SCHOOLS,
  createInitialStudentCounts,
  getDeterministicStudentCount,
  makeDivisionKey,
} from '../data/seedData';
import type {
  AssignmentsMap,
  ClassCode,
  DivisionCode,
  HistoryEntry,
  MarkerCategory,
  PersistedSnapshot,
  PlacementFilter,
  PlacementSort,
  PlacementType,
  RemovedDivisionsMap,
  School,
  SlotArray,
  StudentCountsMap,
  Teacher,
  VerifiedMap,
} from '../types/placement';

export const MAX_HISTORY_STEPS = 20;

export function getMarkerCategory(placementType: PlacementType): MarkerCategory {
  if (!placementType) return 'unmarked';
  if (placementType === 'Working') return 'working';
  if (placementType === 'Rejoining') return 'rejoining';
  if (placementType === 'Transfer') return 'transfer';
  if (placementType.startsWith('RB')) return 'rb';
  return 'unmarked';
}

export function isTeacherMarked(teacher: Teacher): boolean {
  return getMarkerCategory(teacher.placementType) !== 'unmarked';
}

export function getPlacementDisplayLabel(placementType: PlacementType): string {
  if (!placementType) return 'Not marked';
  if (placementType === 'Working') return 'Currently working';
  return placementType;
}

export function getRbBatchFromPlacementType(placementType: PlacementType): string {
  if (placementType === 'RB1 - 2027-28') return 'RB1 - 2027-28';
  if (placementType === 'RB2 - 2027-28') return 'RB2 - 2027-28';
  if (placementType === 'RB3 - 2027-28') return 'RB3 - 2027-28';
  return '';
}

export function getActiveDivisions(
  schoolId: string,
  classCode: ClassCode,
  removedDivisions: RemovedDivisionsMap
): DivisionCode[] {
  return DIVISION_CODES.filter(
    (div) => !removedDivisions[makeDivisionKey(schoolId, classCode, div)]
  );
}

export function getRemovedDivisionsForClass(
  schoolId: string,
  classCode: ClassCode,
  removedDivisions: RemovedDivisionsMap
): DivisionCode[] {
  return DIVISION_CODES.filter(
    (div) => Boolean(removedDivisions[makeDivisionKey(schoolId, classCode, div)])
  );
}

export function getDivisionSlots(
  assignments: AssignmentsMap,
  schoolId: string,
  classCode: ClassCode,
  divisionCode: DivisionCode
): SlotArray {
  const key = makeDivisionKey(schoolId, classCode, divisionCode);
  const existing = assignments[key];
  if (!existing) return [null, null, null];
  return [existing[0] ?? null, existing[1] ?? null, existing[2] ?? null];
}

export function getDivisionStudentCount(
  studentCounts: StudentCountsMap,
  schoolId: string,
  classCode: ClassCode,
  divisionCode: DivisionCode
): number {
  const key = makeDivisionKey(schoolId, classCode, divisionCode);
  const val = studentCounts[key];
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return val;
  }
  return getDeterministicStudentCount(schoolId, classCode, divisionCode);
}

export interface ClassStats {
  classCode: ClassCode;
  activeDivisions: DivisionCode[];
  removedDivisions: DivisionCode[];
  totalDivisions: number;
  fullDivisions: number;
  assignedTeachers: number;
  requiredTeachers: number;
  totalStudents: number;
  isFull: boolean;
}

export function getClassStats(
  schoolId: string,
  classCode: ClassCode,
  assignments: AssignmentsMap,
  removedDivisions: RemovedDivisionsMap,
  studentCounts: StudentCountsMap
): ClassStats {
  const activeDivisions = getActiveDivisions(schoolId, classCode, removedDivisions);
  const removed = getRemovedDivisionsForClass(schoolId, classCode, removedDivisions);
  let fullDivisions = 0;
  let assignedTeachers = 0;
  let totalStudents = 0;

  for (const div of activeDivisions) {
    const slots = getDivisionSlots(assignments, schoolId, classCode, div);
    const filled = slots.filter(Boolean).length;
    assignedTeachers += filled;
    if (filled >= NEED_TEACHERS_PER_DIVISION) {
      fullDivisions += 1;
    }
    totalStudents += getDivisionStudentCount(studentCounts, schoolId, classCode, div);
  }

  const totalDivisions = activeDivisions.length;
  const isFull = totalDivisions > 0 && fullDivisions === totalDivisions;

  return {
    classCode,
    activeDivisions,
    removedDivisions: removed,
    totalDivisions,
    fullDivisions,
    assignedTeachers,
    requiredTeachers: totalDivisions * NEED_TEACHERS_PER_DIVISION,
    totalStudents,
    isFull,
  };
}

export interface SchoolStats {
  school: School;
  classes: Record<ClassCode, ClassStats>;
  totalActiveDivisions: number;
  fullDivisions: number;
  assignedTeachersCount: number;
  assignedTeacherIds: string[];
  unmarkedAssignedTeachers: Teacher[];
  totalStudents: number;
  progressPercent: number;
  isAllDivisionsFull: boolean;
  isReadyToVerify: boolean;
  statusBucket: 'ready' | 'in_progress' | 'empty';
}

export function getSchoolStats(
  school: School,
  assignments: AssignmentsMap,
  removedDivisions: RemovedDivisionsMap,
  studentCounts: StudentCountsMap,
  teachersById: Map<string, Teacher>
): SchoolStats {
  const classes = {} as Record<ClassCode, ClassStats>;
  let totalActiveDivisions = 0;
  let fullDivisions = 0;
  let assignedTeachersCount = 0;
  let totalStudents = 0;
  const assignedIdsSet = new Set<string>();

  for (const classCode of CLASS_CODES) {
    const cStats = getClassStats(
      school.id,
      classCode,
      assignments,
      removedDivisions,
      studentCounts
    );
    classes[classCode] = cStats;
    totalActiveDivisions += cStats.totalDivisions;
    fullDivisions += cStats.fullDivisions;
    assignedTeachersCount += cStats.assignedTeachers;
    totalStudents += cStats.totalStudents;

    for (const div of cStats.activeDivisions) {
      const slots = getDivisionSlots(assignments, school.id, classCode, div);
      for (const tid of slots) {
        if (tid) assignedIdsSet.add(tid);
      }
    }
  }

  const assignedTeacherIds = Array.from(assignedIdsSet);
  const unmarkedAssignedTeachers: Teacher[] = [];
  for (const tid of assignedTeacherIds) {
    const teacher = teachersById.get(tid);
    if (teacher && !isTeacherMarked(teacher)) {
      unmarkedAssignedTeachers.push(teacher);
    }
  }

  const progressPercent =
    totalActiveDivisions > 0 ? Math.round((fullDivisions / totalActiveDivisions) * 100) : 0;
  const isAllDivisionsFull = totalActiveDivisions > 0 && fullDivisions === totalActiveDivisions;
  const isReadyToVerify = assignedTeachersCount > 0 && unmarkedAssignedTeachers.length === 0;

  let statusBucket: 'ready' | 'in_progress' | 'empty' = 'empty';
  if (assignedTeachersCount === 0) {
    statusBucket = 'empty';
  } else if (isReadyToVerify) {
    statusBucket = 'ready';
  } else {
    statusBucket = 'in_progress';
  }

  return {
    school,
    classes,
    totalActiveDivisions,
    fullDivisions,
    assignedTeachersCount,
    assignedTeacherIds,
    unmarkedAssignedTeachers,
    totalStudents,
    progressPercent,
    isAllDivisionsFull,
    isReadyToVerify,
    statusBucket,
  };
}

export interface TeacherAssignmentLocation {
  schoolId: string;
  schoolName: string;
  classCode: ClassCode;
  divisionCode: DivisionCode;
  slotIndex: number;
}

export function buildTeacherAssignmentIndex(
  assignments: AssignmentsMap,
  removedDivisions: RemovedDivisionsMap
): Map<string, TeacherAssignmentLocation> {
  const index = new Map<string, TeacherAssignmentLocation>();
  const schoolById = new Map(SCHOOLS.map((s) => [s.id, s]));

  for (const school of SCHOOLS) {
    for (const classCode of CLASS_CODES) {
      for (const divisionCode of DIVISION_CODES) {
        const key = makeDivisionKey(school.id, classCode, divisionCode);
        if (removedDivisions[key]) continue;
        const slots = assignments[key];
        if (!slots) continue;
        slots.forEach((tid, slotIndex) => {
          if (tid && !index.has(tid)) {
            index.set(tid, {
              schoolId: school.id,
              schoolName: schoolById.get(school.id)?.name ?? school.name,
              classCode,
              divisionCode,
              slotIndex,
            });
          }
        });
      }
    }
  }
  return index;
}

export interface GlobalKpis {
  totalTeachers: number;
  assignedCount: number;
  assignedPercent: number;
  unassignedCount: number;
  classesFullCount: number;
  totalClassesCount: number;
}

export function getGlobalKpis(
  teachers: Teacher[],
  assignments: AssignmentsMap,
  removedDivisions: RemovedDivisionsMap,
  studentCounts: StudentCountsMap
): GlobalKpis {
  const totalTeachers = teachers.length;
  const assignmentIndex = buildTeacherAssignmentIndex(assignments, removedDivisions);
  const assignedCount = teachers.filter((t) => assignmentIndex.has(t.id)).length;
  const unassignedCount = Math.max(0, totalTeachers - assignedCount);
  const assignedPercent = totalTeachers > 0 ? Math.round((assignedCount / totalTeachers) * 100) : 0;

  let classesFullCount = 0;
  const totalClassesCount = SCHOOLS.length * CLASS_CODES.length;
  for (const school of SCHOOLS) {
    for (const classCode of CLASS_CODES) {
      const cStats = getClassStats(
        school.id,
        classCode,
        assignments,
        removedDivisions,
        studentCounts
      );
      if (cStats.isFull) classesFullCount += 1;
    }
  }

  return {
    totalTeachers,
    assignedCount,
    assignedPercent,
    unassignedCount,
    classesFullCount,
    totalClassesCount,
  };
}

export function getEligibleTeachersForSlot(params: {
  teachers: Teacher[];
  assignments: AssignmentsMap;
  removedDivisions: RemovedDivisionsMap;
  schoolId: string;
  classCode: ClassCode;
  draftClassSlots: Record<DivisionCode, SlotArray>;
  draftRemoved: Record<DivisionCode, boolean>;
  targetDivision: DivisionCode;
  targetSlotIndex: number;
}): Teacher[] {
  const {
    teachers,
    assignments,
    removedDivisions,
    schoolId,
    classCode,
    draftClassSlots,
    draftRemoved,
    targetDivision,
    targetSlotIndex,
  } = params;

  const globalIndex = buildTeacherAssignmentIndex(assignments, removedDivisions);

  // Collect teachers already placed in OTHER active draft slots of this class
  const usedInOtherDraftSlots = new Set<string>();
  for (const div of DIVISION_CODES) {
    if (draftRemoved[div]) continue;
    const slots = draftClassSlots[div] ?? [null, null, null];
    slots.forEach((tid, idx) => {
      if (!tid) return;
      if (div === targetDivision && idx === targetSlotIndex) return;
      usedInOtherDraftSlots.add(tid);
    });
  }

  return teachers.filter((t) => {
    if (usedInOtherDraftSlots.has(t.id)) return false;
    const globalLoc = globalIndex.get(t.id);
    // Eligible if unassigned globally OR assigned within this same (schoolId, classCode)
    if (!globalLoc) return true;
    return globalLoc.schoolId === schoolId && globalLoc.classCode === classCode;
  });
}

export function autoFillDraftSlots(params: {
  teachers: Teacher[];
  assignments: AssignmentsMap;
  removedDivisions: RemovedDivisionsMap;
  schoolId: string;
  classCode: ClassCode;
  draftClassSlots: Record<DivisionCode, SlotArray>;
  draftRemoved: Record<DivisionCode, boolean>;
}): { nextSlots: Record<DivisionCode, SlotArray>; filledCount: number } {
  const {
    teachers,
    assignments,
    removedDivisions,
    schoolId,
    classCode,
    draftClassSlots,
    draftRemoved,
  } = params;

  const globalIndex = buildTeacherAssignmentIndex(assignments, removedDivisions);
  const nextSlots: Record<DivisionCode, SlotArray> = { ...draftClassSlots };

  // Teachers already assigned in this draft
  const alreadyInDraft = new Set<string>();
  for (const div of DIVISION_CODES) {
    if (draftRemoved[div]) continue;
    const slots = nextSlots[div] ?? [null, null, null];
    nextSlots[div] = [slots[0], slots[1], slots[2]];
    for (const tid of slots) {
      if (tid) alreadyInDraft.add(tid);
    }
  }

  // Eligible teachers not yet in draft, prioritizing marked teachers first
  const eligiblePool = teachers
    .filter((t) => {
      if (alreadyInDraft.has(t.id)) return false;
      const loc = globalIndex.get(t.id);
      if (!loc) return true;
      return loc.schoolId === schoolId && loc.classCode === classCode;
    })
    .sort((a, b) => {
      const aMarked = isTeacherMarked(a) ? 1 : 0;
      const bMarked = isTeacherMarked(b) ? 1 : 0;
      if (aMarked !== bMarked) return bMarked - aMarked;
      return a.id.localeCompare(b.id);
    });

  let poolIdx = 0;
  let filledCount = 0;

  for (const div of DIVISION_CODES) {
    if (draftRemoved[div]) continue;
    const slots = nextSlots[div];
    for (let i = 0; i < NEED_TEACHERS_PER_DIVISION; i++) {
      if (!slots[i] && poolIdx < eligiblePool.length) {
        slots[i] = eligiblePool[poolIdx].id;
        poolIdx += 1;
        filledCount += 1;
      }
    }
  }

  return { nextSlots, filledCount };
}

export function filterAndSortSchools(
  schoolStatsList: SchoolStats[],
  search: string,
  filter: PlacementFilter,
  sort: PlacementSort
): SchoolStats[] {
  const q = search.trim().toLowerCase();
  const filtered = schoolStatsList.filter((item) => {
    if (q) {
      const padded = String(item.school.number).padStart(2, '0');
      const matchesQuery =
        item.school.name.toLowerCase().includes(q) ||
        padded.includes(q) ||
        `${padded}. ${item.school.name}`.toLowerCase().includes(q);
      if (!matchesQuery) return false;
    }

    if (filter === 'ready') return item.statusBucket === 'ready';
    if (filter === 'in_progress') return item.statusBucket === 'in_progress';
    if (filter === 'empty') return item.statusBucket === 'empty';
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'most_filled') {
    sorted.sort((a, b) => {
      if (b.assignedTeachersCount !== a.assignedTeachersCount) {
        return b.assignedTeachersCount - a.assignedTeachersCount;
      }
      if (b.fullDivisions !== a.fullDivisions) {
        return b.fullDivisions - a.fullDivisions;
      }
      return a.school.number - b.school.number;
    });
  } else if (sort === 'ready_first') {
    const rank = { ready: 0, in_progress: 1, empty: 2 };
    sorted.sort((a, b) => {
      if (rank[a.statusBucket] !== rank[b.statusBucket]) {
        return rank[a.statusBucket] - rank[b.statusBucket];
      }
      if (b.assignedTeachersCount !== a.assignedTeachersCount) {
        return b.assignedTeachersCount - a.assignedTeachersCount;
      }
      return a.school.number - b.school.number;
    });
  } else {
    sorted.sort((a, b) => a.school.number - b.school.number);
  }

  return sorted;
}

export function filterTeachers(params: {
  teachers: Teacher[];
  markerCategory: MarkerCategory;
  assignmentFilter: 'all' | 'assigned' | 'unassigned';
  search: string;
  assignmentIndex: Map<string, TeacherAssignmentLocation>;
  schoolById: Map<string, School>;
}): Teacher[] {
  const { teachers, markerCategory, assignmentFilter, search, assignmentIndex, schoolById } = params;
  const q = search.trim().toLowerCase();

  return teachers.filter((teacher) => {
    const cat = getMarkerCategory(teacher.placementType);
    if (markerCategory !== 'all' && cat !== markerCategory) return false;

    const assignedLoc = assignmentIndex.get(teacher.id);
    if (assignmentFilter === 'assigned' && !assignedLoc) return false;
    if (assignmentFilter === 'unassigned' && assignedLoc) return false;

    if (q) {
      const lastSchoolName = teacher.lastWorkingSchoolId
        ? (schoolById.get(teacher.lastWorkingSchoolId)?.name ?? '')
        : '';
      const haystack = [
        teacher.id,
        teacher.admissionNumber,
        teacher.name,
        teacher.mobileNumber,
        teacher.placementOption,
        teacher.placementType,
        getPlacementDisplayLabel(teacher.placementType),
        teacher.lastWorkingClass,
        teacher.lastWorkingDivision,
        lastSchoolName,
        assignedLoc?.schoolName ?? '',
        assignedLoc?.classCode ?? '',
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function cloneSnapshot(snapshot: PersistedSnapshot): PersistedSnapshot {
  return {
    assignments: Object.fromEntries(
      Object.entries(snapshot.assignments).map(([k, v]) => [k, [v[0], v[1], v[2]] as SlotArray])
    ),
    removedDivisions: { ...snapshot.removedDivisions },
    studentCounts: { ...snapshot.studentCounts },
    verifiedSchools: Object.fromEntries(
      Object.entries(snapshot.verifiedSchools).map(([k, v]) => [k, { ...v }])
    ),
    teachers: snapshot.teachers.map((t) => ({ ...t })),
  };
}

export function pushHistory(
  history: HistoryEntry[],
  label: string,
  previousSnapshot: PersistedSnapshot
): HistoryEntry[] {
  const entry: HistoryEntry = {
    label,
    snapshot: cloneSnapshot(previousSnapshot),
  };
  const next = [...history, entry];
  if (next.length > MAX_HISTORY_STEPS) {
    return next.slice(next.length - MAX_HISTORY_STEPS);
  }
  return next;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateVerifiedCsv(
  verifiedSchoolIds: string[],
  verifiedMap: VerifiedMap,
  assignments: AssignmentsMap,
  removedDivisions: RemovedDivisionsMap,
  studentCounts: StudentCountsMap,
  teachers: Teacher[]
): string {
  const headers = [
    'School',
    'Class',
    'Division',
    'Students',
    'Teacher ID',
    'Admission Number',
    'Teacher',
    'Mobile Number',
    'Basic Batch',
    'Teacher Type',
    'RB Batch',
    'Placement Type',
    'Placement Option',
    'Last Working Class',
    'Last Working Division',
    'Last Working School',
    'Status',
  ];

  const schoolById = new Map(SCHOOLS.map((s) => [s.id, s]));
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  const sortedSchoolIds = [...verifiedSchoolIds].sort((a, b) => Number(a) - Number(b));

  for (const schoolId of sortedSchoolIds) {
    const school = schoolById.get(schoolId);
    const vRecord = verifiedMap[schoolId];
    if (!school || !vRecord) continue;

    const statusText = vRecord.publishedAt
      ? `Published (${vRecord.publishedAt})`
      : 'Verified (Pending publish)';

    for (const classCode of CLASS_CODES) {
      const activeDivisions = getActiveDivisions(schoolId, classCode, removedDivisions);
      for (const divisionCode of activeDivisions) {
        const students = getDivisionStudentCount(studentCounts, schoolId, classCode, divisionCode);
        const slots = getDivisionSlots(assignments, schoolId, classCode, divisionCode);
        const assignedIds = slots.filter((id): id is string => Boolean(id));

        if (assignedIds.length === 0) {
          rows.push(
            [
              `${school.id}. ${school.name}`,
              classCode,
              `Division ${divisionCode}`,
              students,
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              statusText,
            ]
              .map(escapeCsvCell)
              .join(',')
          );
        } else {
          for (const tid of assignedIds) {
            const t = teacherById.get(tid);
            const lastSchoolName = t?.lastWorkingSchoolId
              ? (schoolById.get(t.lastWorkingSchoolId)?.name ?? '')
              : '';
            rows.push(
              [
                `${school.id}. ${school.name}`,
                classCode,
                `Division ${divisionCode}`,
                students,
                t?.id ?? tid,
                t?.admissionNumber ?? '',
                t?.name ?? '',
                t?.mobileNumber ?? '',
                t?.basicBatch ?? '',
                t?.teacherType ?? '',
                t?.rbBatch ?? '',
                t ? getPlacementDisplayLabel(t.placementType) : '',
                t?.placementOption ?? '',
                t?.lastWorkingClass ?? '',
                t?.lastWorkingDivision ? `Div ${t.lastWorkingDivision}` : '',
                lastSchoolName,
                statusText,
              ]
                .map(escapeCsvCell)
                .join(',')
            );
          }
        }
      }
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export function validateBackupPayload(
  raw: unknown
): { ok: true; snapshot: PersistedSnapshot } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Backup file must contain a valid JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  const data = (obj.snapshot && typeof obj.snapshot === 'object' ? obj.snapshot : obj) as Record<
    string,
    unknown
  >;

  if (!data.assignments || typeof data.assignments !== 'object' || Array.isArray(data.assignments)) {
    return { ok: false, error: 'Missing or invalid "assignments" map in backup JSON.' };
  }
  if (
    !data.removedDivisions ||
    typeof data.removedDivisions !== 'object' ||
    Array.isArray(data.removedDivisions)
  ) {
    return { ok: false, error: 'Missing or invalid "removedDivisions" map in backup JSON.' };
  }
  if (
    !data.verifiedSchools ||
    typeof data.verifiedSchools !== 'object' ||
    Array.isArray(data.verifiedSchools)
  ) {
    return { ok: false, error: 'Missing or invalid "verifiedSchools" map in backup JSON.' };
  }
  if (!Array.isArray(data.teachers) || data.teachers.length === 0) {
    return { ok: false, error: 'Missing or empty "teachers" array in backup JSON.' };
  }

  for (const item of data.teachers) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Invalid teacher entry found in backup.' };
    }
    const t = item as Record<string, unknown>;
    if (typeof t.id !== 'string' || typeof t.name !== 'string') {
      return { ok: false, error: 'Each teacher entry must have valid "id" and "name" strings.' };
    }
  }

  const defaultStudents = createInitialStudentCounts();
  const rawStudents =
    data.studentCounts && typeof data.studentCounts === 'object' && !Array.isArray(data.studentCounts)
      ? (data.studentCounts as Record<string, unknown>)
      : {};

  const studentCounts: StudentCountsMap = { ...defaultStudents };
  for (const [k, v] of Object.entries(rawStudents)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      studentCounts[k] = Math.round(v);
    }
  }

  const assignments: AssignmentsMap = {};
  for (const [k, v] of Object.entries(data.assignments as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      assignments[k] = [
        typeof v[0] === 'string' ? v[0] : null,
        typeof v[1] === 'string' ? v[1] : null,
        typeof v[2] === 'string' ? v[2] : null,
      ];
    }
  }

  const removedDivisions: RemovedDivisionsMap = {};
  for (const [k, v] of Object.entries(data.removedDivisions as Record<string, unknown>)) {
    if (v === true) removedDivisions[k] = true;
  }

  const verifiedSchools: VerifiedMap = {};
  for (const [k, v] of Object.entries(data.verifiedSchools as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      verifiedSchools[k] = {
        verifiedAt: typeof rec.verifiedAt === 'string' ? rec.verifiedAt : formatShortDate(new Date()),
        publishedAt: typeof rec.publishedAt === 'string' ? rec.publishedAt : null,
      };
    }
  }

  const teachers: Teacher[] = (data.teachers as Teacher[]).map((t, idx) => ({
    id: t.id,
    name: t.name,
    admissionNumber: typeof t.admissionNumber === 'string' ? t.admissionNumber : `ADM-27${11 + idx}`,
    mobileNumber: typeof t.mobileNumber === 'string' ? t.mobileNumber : '',
    basicBatch: typeof t.basicBatch === 'string' ? t.basicBatch : 'BB-2025',
    teacherType: typeof t.teacherType === 'string' ? t.teacherType : 'Pre-Primary Educator',
    rbBatch: typeof t.rbBatch === 'string' ? t.rbBatch : '',
    placementType: (t.placementType as PlacementType) ?? '',
    placementOption: typeof t.placementOption === 'string' ? t.placementOption : '',
    lastWorkingClass: (t.lastWorkingClass as ClassCode | '') ?? '',
    lastWorkingDivision: (t.lastWorkingDivision as DivisionCode | '') ?? '',
    lastWorkingSchoolId: typeof t.lastWorkingSchoolId === 'string' ? t.lastWorkingSchoolId : '',
    avatarTone: t.avatarTone ?? 'indigo',
  }));

  return {
    ok: true,
    snapshot: {
      assignments,
      removedDivisions,
      studentCounts,
      verifiedSchools,
      teachers,
    },
  };
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const AVATAR_TONES: Teacher['avatarTone'][] = [
  'indigo',
  'emerald',
  'amber',
  'sky',
  'rose',
  'violet',
];

export function generateTeachersCsv(
  teachers: Teacher[],
  assignmentIndex: Map<string, TeacherAssignmentLocation>
): string {
  const headers = [
    'Teacher ID',
    'Admission Number',
    'Teacher Name',
    'Mobile Number',
    'Basic Batch',
    'Teacher Type',
    'Placement Type',
    'RB Batch',
    'Placement Option',
    'Last Working Class',
    'Last Working Division',
    'Last Working School',
    'Assigned to School',
    'Assigned to Class',
    'Assigned to Division',
  ];

  const schoolById = new Map(SCHOOLS.map((s) => [s.id, s]));
  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const t of teachers) {
    const lastSchool = t.lastWorkingSchoolId ? schoolById.get(t.lastWorkingSchoolId) : undefined;
    const assignedLoc = assignmentIndex.get(t.id);

    rows.push(
      [
        t.id,
        t.admissionNumber,
        t.name,
        t.mobileNumber,
        t.basicBatch,
        t.teacherType,
        getPlacementDisplayLabel(t.placementType),
        t.rbBatch,
        t.placementOption,
        t.lastWorkingClass,
        t.lastWorkingDivision ? `Div ${t.lastWorkingDivision}` : '',
        lastSchool ? `${lastSchool.id}. ${lastSchool.name}` : '',
        assignedLoc ? `${assignedLoc.schoolId}. ${assignedLoc.schoolName}` : '',
        assignedLoc ? assignedLoc.classCode : '',
        assignedLoc ? `Div ${assignedLoc.divisionCode}` : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export function generateTeachersTemplateCsv(): string {
  const headers = [
    'Teacher ID',
    'Admission Number',
    'Teacher Name',
    'Mobile Number',
    'Basic Batch',
    'Teacher Type',
    'Placement Type',
    'Placement Option',
    'Last Working Class',
    'Last Working Division',
    'Last Working School',
  ];

  const sampleRows = [
    [
      'ZQ-001',
      'ADM-2711',
      'FASEELA.S',
      '9847422739',
      'BB-2025',
      'Pre-Primary Educator',
      'Currently working',
      '',
      'LZQ',
      'Div A',
      '01. Apex ZeeQue Preschool Varam',
    ],
    [
      'ZQ-021',
      'ADM-2731',
      'NASEERA K',
      '9847551122',
      'BB-2026',
      'Montessori Lead',
      'RB1 - 2027-28',
      'Near Home District',
      'MZQ',
      'Div B',
      '02. Markaz ZeeQue Preschool Puthur Panoor',
    ],
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function normalizePlacementTypeValue(raw: string): PlacementType {
  const val = raw.trim().toLowerCase();
  if (!val || val === 'not marked' || val === 'unmarked' || val === '—' || val === '-') {
    return '';
  }
  if (val === 'working' || val === 'currently working') return 'Working';
  if (val === 'rejoining') return 'Rejoining';
  if (val === 'transfer') return 'Transfer';
  if (val === 'rb1' || val === 'rb1 - 2027-28' || val.startsWith('rb1')) return 'RB1 - 2027-28';
  if (val === 'rb2' || val === 'rb2 - 2027-28' || val.startsWith('rb2')) return 'RB2 - 2027-28';
  if (val === 'rb3' || val === 'rb3 - 2027-28' || val.startsWith('rb3')) return 'RB3 - 2027-28';
  return '';
}

function normalizeClassCodeValue(raw: string): ClassCode | '' {
  const val = raw.trim().toUpperCase();
  if (val === 'LZQ' || val === 'MZQ' || val === 'UZQ') return val;
  return '';
}

function normalizeDivisionCodeValue(raw: string): DivisionCode | '' {
  const val = raw
    .trim()
    .toUpperCase()
    .replace(/^DIVISION\s+/, '')
    .replace(/^DIV\s+/, '')
    .trim();
  if (DIVISION_CODES.includes(val as DivisionCode)) {
    return val as DivisionCode;
  }
  return '';
}

function normalizeSchoolIdValue(raw: string): string {
  const val = raw.trim();
  if (!val || val === '—' || val === '-' || val.toLowerCase() === 'select school...') {
    return '';
  }
  const prefixMatch = val.match(/^(\d{1,2})(?:\.|\s|$)/);
  if (prefixMatch) {
    const padded = prefixMatch[1].padStart(2, '0');
    if (SCHOOLS.some((s) => s.id === padded)) return padded;
  }
  const lower = val.toLowerCase();
  const exact = SCHOOLS.find((s) => s.name.toLowerCase() === lower);
  if (exact) return exact.id;
  const partial = SCHOOLS.find(
    (s) => s.name.toLowerCase().includes(lower) || lower.includes(s.name.toLowerCase())
  );
  return partial ? partial.id : '';
}

function getNextTeacherId(existingTeachers: Teacher[]): string {
  let maxNum = existingTeachers.length;
  for (const t of existingTeachers) {
    const match = t.id.match(/^ZQ-(\d+)$/i);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `ZQ-${String(maxNum + 1).padStart(3, '0')}`;
}

export type TeacherCsvImportResult =
  | {
      ok: true;
      teachers: Teacher[];
      updatedCount: number;
      addedCount: number;
      skippedCount: number;
    }
  | { ok: false; error: string };

export function parseAndApplyTeachersCsv(
  csvText: string,
  existingTeachers: Teacher[]
): TeacherCsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      error: 'CSV file must contain a header row and at least one teacher row.',
    };
  }

  const headerMap = new Map<string, number>();
  rows[0].forEach((header, idx) => {
    const key = header.trim().toLowerCase().replace(/\s+/g, ' ');
    if (key && !headerMap.has(key)) {
      headerMap.set(key, idx);
    }
  });

  const findCol = (...aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = headerMap.get(alias);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const colId = findCol('teacher id', 'id');
  const colAdm = findCol('admission number', 'admission no', 'adm no', 'adm');
  const colName = findCol('teacher name', 'name', 'teacher');
  const colMobile = findCol('mobile number', 'mobile', 'phone');
  const colBasicBatch = findCol('basic batch');
  const colTeacherType = findCol('teacher type');
  const colPlacementType = findCol('placement type', 'marker');
  const colRbBatch = findCol('rb batch');
  const colPlacementOption = findCol('placement option', 'option');
  const colLastClass = findCol('last working class');
  const colLastDivision = findCol('last working division');
  const colLastSchool = findCol('last working school', 'last working school name');

  if (colId === -1 && colAdm === -1 && colName === -1) {
    return {
      ok: false,
      error:
        'Missing identity column. Include "Teacher ID", "Admission Number", or "Teacher Name" in the CSV header.',
    };
  }

  const nextTeachers = existingTeachers.map((t) => ({ ...t }));
  const byIdIndex = new Map<string, number>();
  const byAdmIndex = new Map<string, number>();

  nextTeachers.forEach((t, idx) => {
    if (t.id) byIdIndex.set(t.id.toUpperCase(), idx);
    if (t.admissionNumber) byAdmIndex.set(t.admissionNumber.toUpperCase(), idx);
  });

  let updatedCount = 0;
  let addedCount = 0;
  let skippedCount = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const readCell = (idx: number): string => (idx >= 0 && idx < row.length ? row[idx].trim() : '');

    const rawId = readCell(colId);
    const rawAdm = readCell(colAdm);
    const rawName = readCell(colName);

    let matchIdx: number | undefined =
      rawId ? byIdIndex.get(rawId.toUpperCase()) : undefined;
    if (matchIdx === undefined && rawAdm) {
      matchIdx = byAdmIndex.get(rawAdm.toUpperCase());
    }

    if (matchIdx !== undefined) {
      const target = { ...nextTeachers[matchIdx] };
      if (colAdm !== -1 && rawAdm) target.admissionNumber = rawAdm;
      if (colName !== -1 && rawName) target.name = rawName;
      if (colMobile !== -1 && readCell(colMobile)) target.mobileNumber = readCell(colMobile);
      if (colBasicBatch !== -1 && readCell(colBasicBatch)) target.basicBatch = readCell(colBasicBatch);
      if (colTeacherType !== -1 && readCell(colTeacherType)) target.teacherType = readCell(colTeacherType);

      if (colPlacementType !== -1) {
        const pt = normalizePlacementTypeValue(readCell(colPlacementType));
        target.placementType = pt;
        target.rbBatch = getRbBatchFromPlacementType(pt);
      } else if (colRbBatch !== -1) {
        const ptFromRb = normalizePlacementTypeValue(readCell(colRbBatch));
        if (ptFromRb) {
          target.placementType = ptFromRb;
          target.rbBatch = getRbBatchFromPlacementType(ptFromRb);
        }
      }

      if (colPlacementOption !== -1) target.placementOption = readCell(colPlacementOption);
      if (colLastClass !== -1) target.lastWorkingClass = normalizeClassCodeValue(readCell(colLastClass));
      if (colLastDivision !== -1) {
        target.lastWorkingDivision = normalizeDivisionCodeValue(readCell(colLastDivision));
      }
      if (colLastSchool !== -1) {
        target.lastWorkingSchoolId = normalizeSchoolIdValue(readCell(colLastSchool));
      }

      nextTeachers[matchIdx] = target;
      updatedCount += 1;
    } else {
      if (!rawName) {
        skippedCount += 1;
        continue;
      }

      const newId = rawId || getNextTeacherId(nextTeachers);
      const newAdm =
        rawAdm || `ADM-${2711 + nextTeachers.length}`;
      const pt =
        colPlacementType !== -1
          ? normalizePlacementTypeValue(readCell(colPlacementType))
          : colRbBatch !== -1
            ? normalizePlacementTypeValue(readCell(colRbBatch))
            : '';

      const newTeacher: Teacher = {
        id: newId,
        name: rawName,
        admissionNumber: newAdm,
        mobileNumber: colMobile !== -1 ? readCell(colMobile) : '',
        basicBatch: (colBasicBatch !== -1 ? readCell(colBasicBatch) : '') || 'BB-2025',
        teacherType:
          (colTeacherType !== -1 ? readCell(colTeacherType) : '') || 'Pre-Primary Educator',
        placementType: pt,
        rbBatch: getRbBatchFromPlacementType(pt),
        placementOption: colPlacementOption !== -1 ? readCell(colPlacementOption) : '',
        lastWorkingClass:
          colLastClass !== -1 ? normalizeClassCodeValue(readCell(colLastClass)) : '',
        lastWorkingDivision:
          colLastDivision !== -1 ? normalizeDivisionCodeValue(readCell(colLastDivision)) : '',
        lastWorkingSchoolId:
          colLastSchool !== -1 ? normalizeSchoolIdValue(readCell(colLastSchool)) : '',
        avatarTone: AVATAR_TONES[nextTeachers.length % AVATAR_TONES.length],
      };

      const insertedIdx = nextTeachers.length;
      nextTeachers.push(newTeacher);
      byIdIndex.set(newTeacher.id.toUpperCase(), insertedIdx);
      byAdmIndex.set(newTeacher.admissionNumber.toUpperCase(), insertedIdx);
      addedCount += 1;
    }
  }

  if (updatedCount === 0 && addedCount === 0) {
    return {
      ok: false,
      error: 'No valid teacher rows were found to import. Check Teacher ID / Teacher Name columns.',
    };
  }

  return {
    ok: true,
    teachers: nextTeachers,
    updatedCount,
    addedCount,
    skippedCount,
  };
}
