export type ClassCode = 'LZQ' | 'MZQ' | 'UZQ';

export type DivisionCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type PlacementType =
  | ''
  | 'Rejoining'
  | 'Transfer'
  | 'Working'
  | 'RB1 - 2027-28'
  | 'RB2 - 2027-28'
  | 'RB3 - 2027-28';

export type MarkerCategory = 'all' | 'working' | 'rb' | 'rejoining' | 'transfer' | 'unmarked';

export type ViewTab = 'placement' | 'verified' | 'teachers';

export type PlacementFilter = 'all' | 'ready' | 'in_progress' | 'empty';

export type PlacementSort = 'order' | 'most_filled' | 'ready_first';

export type VerifiedFilter = 'all' | 'published' | 'pending';

export type AssignmentFilter = 'all' | 'assigned' | 'unassigned';

export interface School {
  id: string; // "01" .. "20"
  number: number;
  name: string;
}

export interface Teacher {
  id: string; // "ZQ-001" .. "ZQ-020"
  name: string;
  admissionNumber: string;
  mobileNumber: string;
  basicBatch: string;
  teacherType: string;
  rbBatch: string;
  placementType: PlacementType;
  placementOption: string;
  lastWorkingClass: ClassCode | '';
  lastWorkingDivision: DivisionCode | '';
  lastWorkingSchoolId: string; // "" or "01".."20"
  avatarTone: 'indigo' | 'emerald' | 'amber' | 'sky' | 'rose' | 'violet';
}

// Key format: `${schoolId}::${classCode}::${divisionCode}`
export type DivisionKey = string;

// Up to 3 slots (indices 0, 1, 2): string teacherId or null
export type SlotArray = [string | null, string | null, string | null];

export type AssignmentsMap = Record<DivisionKey, SlotArray>;

// Set of removed division keys stored as Record<DivisionKey, true>
export type RemovedDivisionsMap = Record<DivisionKey, boolean>;

// Student counts per division key
export type StudentCountsMap = Record<DivisionKey, number>;

export interface VerifiedSchoolRecord {
  verifiedAt: string;
  publishedAt: string | null; // formatted date string when published, null if pending
}

export type VerifiedMap = Record<string, VerifiedSchoolRecord>;

export interface PersistedSnapshot {
  assignments: AssignmentsMap;
  removedDivisions: RemovedDivisionsMap;
  studentCounts: StudentCountsMap;
  verifiedSchools: VerifiedMap;
  teachers: Teacher[];
}

export interface HistoryEntry {
  label: string;
  snapshot: PersistedSnapshot;
}

export interface ActiveAssignmentLocation {
  schoolId: string;
  schoolName: string;
  classCode: ClassCode;
  divisionCode: DivisionCode;
}
