import type {
  ClassCode,
  DivisionCode,
  DivisionKey,
  PersistedSnapshot,
  School,
  StudentCountsMap,
  Teacher,
} from '../types/placement';

export const NEED_TEACHERS_PER_DIVISION = 3;

export const CLASS_CODES: ClassCode[] = ['LZQ', 'MZQ', 'UZQ'];

export const DIVISION_CODES: DivisionCode[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export const SCHOOLS: School[] = [
  { id: '01', number: 1, name: 'Apex ZeeQue Preschool Varam' },
  { id: '02', number: 2, name: 'Markaz ZeeQue Preschool Puthur Panoor' },
  { id: '03', number: 3, name: 'MDI ZeeQue Preschool Kallidukk' },
  { id: '04', number: 4, name: 'Ainul Huda ZeeQue Preschool Keezhmadam' },
  { id: '05', number: 5, name: 'Zahra Garden ZeeQue Preschool Saidarpalli' },
  { id: '06', number: 6, name: 'Zahra Garden ZeeQue Preschool Chengalayi' },
  { id: '07', number: 7, name: 'Markazul Irshadiyya ZeeQue Preschool Palliparamba' },
  { id: '08', number: 8, name: 'Manshau ZeeQue Preschool Mattool' },
  { id: '09', number: 9, name: 'Mujammau ZeeQue Preschool Thrikaripur' },
  { id: '10', number: 10, name: 'Majlis ZeeQue Preschool Uliyil' },
  { id: '11', number: 11, name: 'Mayyalaviyya ZeeQue Preschool Mahe' },
  { id: '12', number: 12, name: 'Minhaj Edu Park ZeeQue Preschool Kuniya' },
  { id: '13', number: 13, name: 'Zahra Park ZeeQue Preschool Old Beach' },
  { id: '14', number: 14, name: 'Roulathul Athfaal Zeeque Preschool Bandiyod' },
  { id: '15', number: 15, name: 'Malhar She Garden ZeeQue Preschool Manjeshwar' },
  { id: '16', number: 16, name: 'Thajul Islam ZeeQue Preschool Edakkad' },
  { id: '17', number: 17, name: 'Zahra Park ZeeQue Preschool Koduvally' },
  { id: '18', number: 18, name: 'MEMS ZeeQue Preschool Karanthur' },
  { id: '19', number: 19, name: 'ZeeQue Preschool Poonoor' },
  { id: '20', number: 20, name: 'MPS ZeeQue Preschool Koyilandy' },
];

const TEACHER_NAMES = [
  'FASEELA.S',
  'FARBEENA',
  'SHINOBIYA K',
  'FARHANA THASNI.PP',
  'FATHIMA REEM SALAM',
  'MUBEENA',
  'NASLEE FATHIMA. M',
  'NEFISATHUL MISRIYA',
  'AYESHA SAFRA M',
  'RAIHANATH',
  'MAFNIDA P P',
  'MASEEHA MN',
  'SHAMEEMA NESRIN',
  'HASNA. K',
  'AFIYA SULTHANA',
  'UMMU HABEEBA. U',
  'SHAHALA PARVEEN',
  'FATHIMA .MF',
  'HAFEEZA',
  'FATHIMATH SAMRATH',
];

const TONES: Teacher['avatarTone'][] = ['indigo', 'emerald', 'amber', 'sky', 'rose', 'violet'];

export const INITIAL_TEACHERS: Teacher[] = TEACHER_NAMES.map((name, idx) => {
  const num = idx + 1;
  const padded = String(num).padStart(3, '0');
  const mobileSuffix = String(421000 + num * 1739).slice(-6);
  return {
    id: `ZQ-${padded}`,
    name,
    admissionNumber: `ADM-27${String(10 + num).padStart(2, '0')}`,
    mobileNumber: `9847${mobileSuffix}`,
    basicBatch: `BB-${2024 + (num % 3)}`,
    teacherType: num % 3 === 0 ? 'Montessori Lead' : 'Pre-Primary Educator',
    rbBatch: '',
    placementType: '',
    placementOption: '',
    lastWorkingClass: '',
    lastWorkingDivision: '',
    lastWorkingSchoolId: '',
    avatarTone: TONES[idx % TONES.length],
  };
});

export const PLACEMENT_OPTION_SUGGESTIONS: string[] = [
  'Any ZeeQue Preschool',
  'Near Home District',
  'Pending Confirmation',
  'Not Opted',
  ...SCHOOLS.map((s) => s.name),
];

export function makeDivisionKey(
  schoolId: string,
  classCode: ClassCode,
  divisionCode: DivisionCode
): DivisionKey {
  return `${schoolId}::${classCode}::${divisionCode}`;
}

export function getDeterministicStudentCount(
  schoolId: string,
  classCode: ClassCode,
  divisionCode: DivisionCode
): number {
  const sIdx = Number(schoolId) || 1;
  const cIdx = CLASS_CODES.indexOf(classCode) + 1;
  const dIdx = DIVISION_CODES.indexOf(divisionCode) + 1;
  // Deterministic spread in range [22, 32]
  const hash = (sIdx * 7 + cIdx * 5 + dIdx * 3) % 11;
  return 22 + hash;
}

export function createInitialStudentCounts(): StudentCountsMap {
  const map: StudentCountsMap = {};
  for (const school of SCHOOLS) {
    for (const classCode of CLASS_CODES) {
      for (const divisionCode of DIVISION_CODES) {
        const key = makeDivisionKey(school.id, classCode, divisionCode);
        map[key] = getDeterministicStudentCount(school.id, classCode, divisionCode);
      }
    }
  }
  return map;
}

export function createInitialSnapshot(): PersistedSnapshot {
  return {
    assignments: {},
    removedDivisions: {},
    studentCounts: createInitialStudentCounts(),
    verifiedSchools: {},
    teachers: INITIAL_TEACHERS.map((t) => ({ ...t })),
  };
}
