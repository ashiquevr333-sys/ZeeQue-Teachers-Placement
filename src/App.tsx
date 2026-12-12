import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIVISION_CODES,
  SCHOOLS,
  createInitialSnapshot,
  makeDivisionKey,
} from './data/seedData';
import type {
  ClassCode,
  DivisionCode,
  HistoryEntry,
  MarkerCategory,
  PersistedSnapshot,
  PlacementType,
  SlotArray,
  Teacher,
  ViewTab,
} from './types/placement';
import {
  buildTeacherAssignmentIndex,
  cloneSnapshot,
  formatShortDate,
  getGlobalKpis,
  getRbBatchFromPlacementType,
  getSchoolStats,
  isTeacherMarked,
  pushHistory,
  validateBackupPayload,
} from './utils/placementLogic';
import { BackupModal } from './components/BackupModal';
import { ClassPlacementModal } from './components/ClassPlacementModal';
import { KpiRow } from './components/KpiRow';
import { PlacementView } from './components/PlacementView';
import { TeachersView } from './components/TeachersView';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { VerifiedView } from './components/VerifiedView';

const STORAGE_KEY = 'zeeque_placement_state_v1';
const THEME_KEY = 'zeeque_placement_theme_v1';

function loadInitialSnapshot(): PersistedSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSnapshot();
    const parsed: unknown = JSON.parse(raw);
    const validated = validateBackupPayload(parsed);
    if (validated.ok) return validated.snapshot;
    return createInitialSnapshot();
  } catch {
    return createInitialSnapshot();
  }
}

function loadInitialTheme(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark';
  } catch {
    return false;
  }
}

export default function App() {
  const [snapshot, setSnapshot] = useState<PersistedSnapshot>(() => loadInitialSnapshot());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isDark, setIsDark] = useState<boolean>(() => loadInitialTheme());
  const [activeTab, setActiveTab] = useState<ViewTab>('placement');
  const [teachersTabKey, setTeachersTabKey] = useState(0);
  const [teachersInitialMarker, setTeachersInitialMarker] = useState<MarkerCategory>('all');

  const [classModalTarget, setClassModalTarget] = useState<{
    schoolId: string;
    classCode: ClassCode;
  } | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; canUndo: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync dark class on <html> and save theme preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  // Persist workspace snapshot automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [snapshot]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message: string, canUndo = true) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, canUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5500);
  };

  const commitChange = (
    label: string,
    updater: (prev: PersistedSnapshot) => PersistedSnapshot,
    toastMessage?: string
  ) => {
    setSnapshot((prev) => {
      const next = updater(cloneSnapshot(prev));
      setHistory((h) => pushHistory(h, label, prev));
      return next;
    });
    showToast(toastMessage ?? label, true);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const lastEntry = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSnapshot(cloneSnapshot(lastEntry.snapshot));
    showToast(`Undid: ${lastEntry.label}`, history.length > 1);
  };

  // Derived indexes & stats
  const teachersById = useMemo(
    () => new Map(snapshot.teachers.map((t) => [t.id, t])),
    [snapshot.teachers]
  );

  const schoolById = useMemo(() => new Map(SCHOOLS.map((s) => [s.id, s])), []);

  const assignmentIndex = useMemo(
    () => buildTeacherAssignmentIndex(snapshot.assignments, snapshot.removedDivisions),
    [snapshot.assignments, snapshot.removedDivisions]
  );

  const kpis = useMemo(
    () =>
      getGlobalKpis(
        snapshot.teachers,
        snapshot.assignments,
        snapshot.removedDivisions,
        snapshot.studentCounts
      ),
    [
      snapshot.teachers,
      snapshot.assignments,
      snapshot.removedDivisions,
      snapshot.studentCounts,
    ]
  );

  const allSchoolStats = useMemo(
    () =>
      SCHOOLS.map((school) =>
        getSchoolStats(
          school,
          snapshot.assignments,
          snapshot.removedDivisions,
          snapshot.studentCounts,
          teachersById
        )
      ),
    [snapshot.assignments, snapshot.removedDivisions, snapshot.studentCounts, teachersById]
  );

  const unverifiedSchoolStats = useMemo(
    () => allSchoolStats.filter((s) => !snapshot.verifiedSchools[s.school.id]),
    [allSchoolStats, snapshot.verifiedSchools]
  );

  const verifiedSchoolStats = useMemo(
    () => allSchoolStats.filter((s) => Boolean(snapshot.verifiedSchools[s.school.id])),
    [allSchoolStats, snapshot.verifiedSchools]
  );

  const markedTeachersCount = useMemo(
    () => snapshot.teachers.filter((t) => isTeacherMarked(t)).length,
    [snapshot.teachers]
  );

  // Handlers
  const handleSaveClassPlacement = (payload: {
    schoolId: string;
    classCode: ClassCode;
    draftSlots: Record<DivisionCode, SlotArray>;
    draftRemoved: Record<DivisionCode, boolean>;
    draftStudents: Record<DivisionCode, number>;
  }) => {
    const schoolName = schoolById.get(payload.schoolId)?.name ?? payload.schoolId;
    commitChange(
      `Saved ${payload.classCode} placement for ${schoolName}`,
      (next) => {
        for (const div of DIVISION_CODES) {
          const key = makeDivisionKey(payload.schoolId, payload.classCode, div);
          if (payload.draftRemoved[div]) {
            next.removedDivisions[key] = true;
            delete next.assignments[key];
          } else {
            delete next.removedDivisions[key];
            const slots = payload.draftSlots[div];
            if (slots.some(Boolean)) {
              next.assignments[key] = [slots[0], slots[1], slots[2]];
            } else {
              delete next.assignments[key];
            }
          }
          next.studentCounts[key] = payload.draftStudents[div];
        }
        return next;
      },
      `Updated ${payload.classCode} · ${schoolName}`
    );
    setClassModalTarget(null);
  };

  const handleVerifySchool = (schoolId: string) => {
    const schoolName = schoolById.get(schoolId)?.name ?? schoolId;
    const today = formatShortDate(new Date());
    commitChange(
      `Verified ${schoolName}`,
      (next) => {
        next.verifiedSchools[schoolId] = {
          verifiedAt: today,
          publishedAt: null,
        };
        return next;
      },
      `Verified ${schoolId}. ${schoolName}`
    );
  };

  const handleVerifyMultipleSchools = (schoolIds: string[]) => {
    const today = formatShortDate(new Date());
    commitChange(
      `Verified ${schoolIds.length} schools`,
      (next) => {
        for (const id of schoolIds) {
          next.verifiedSchools[id] = {
            verifiedAt: today,
            publishedAt: null,
          };
        }
        return next;
      },
      `Verified ${schoolIds.length} school${schoolIds.length === 1 ? '' : 's'}`
    );
  };

  const handleUnverifySchool = (schoolId: string) => {
    const schoolName = schoolById.get(schoolId)?.name ?? schoolId;
    commitChange(
      `Unverified ${schoolName}`,
      (next) => {
        delete next.verifiedSchools[schoolId];
        return next;
      },
      `Moved ${schoolId}. ${schoolName} back to Placement`
    );
  };

  const handlePublishPending = (schoolIds: string[]) => {
    if (schoolIds.length === 0) return;
    const today = formatShortDate(new Date());
    commitChange(
      `Published ${schoolIds.length} verified school${schoolIds.length === 1 ? '' : 's'}`,
      (next) => {
        for (const id of schoolIds) {
          const existing = next.verifiedSchools[id];
          if (existing) {
            next.verifiedSchools[id] = { ...existing, publishedAt: today };
          }
        }
        return next;
      },
      `Published ${schoolIds.length} school${schoolIds.length === 1 ? '' : 's'} (${today})`
    );
  };

  const handleUpdateTeacher = (
    teacherId: string,
    patch: Partial<Teacher>,
    label: string
  ) => {
    commitChange(
      label,
      (next) => {
        next.teachers = next.teachers.map((t) => (t.id === teacherId ? { ...t, ...patch } : t));
        return next;
      },
      label
    );
  };

  const handleBulkMarkTeachers = (
    teacherIds: string[],
    placementType: PlacementType,
    label: string
  ) => {
    const idSet = new Set(teacherIds);
    const rbBatch = getRbBatchFromPlacementType(placementType);
    commitChange(
      `${label} (${teacherIds.length})`,
      (next) => {
        next.teachers = next.teachers.map((t) =>
          idSet.has(t.id) ? { ...t, placementType, rbBatch } : t
        );
        return next;
      },
      `${label} for ${teacherIds.length} teacher${teacherIds.length === 1 ? '' : 's'}`
    );
  };

  const handleImportTeachers = (nextTeachers: Teacher[], label: string) => {
    commitChange(
      label,
      (next) => ({
        ...next,
        teachers: nextTeachers,
      }),
      label
    );
  };

  const handleRestoreBackup = (restored: PersistedSnapshot) => {
    commitChange(
      'Restored JSON backup',
      () => cloneSnapshot(restored),
      'Workspace restored from JSON backup'
    );
  };

  const handleResetAll = () => {
    commitChange(
      'Reset all placement data',
      () => createInitialSnapshot(),
      'All placement data reset to defaults'
    );
  };

  const handleTabChange = (tab: ViewTab) => {
    if (tab === 'teachers') {
      setTeachersInitialMarker('all');
      setTeachersTabKey((k) => k + 1);
    }
    setActiveTab(tab);
  };

  const handleGoToTeachersUnmarked = () => {
    setTeachersInitialMarker('unmarked');
    setTeachersTabKey((k) => k + 1);
    setActiveTab('teachers');
  };

  const activeModalSchool = classModalTarget
    ? schoolById.get(classModalTarget.schoolId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#F4F6FB] dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-100 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        unverifiedCount={unverifiedSchoolStats.length}
        verifiedCount={verifiedSchoolStats.length}
        teachersCount={snapshot.teachers.length}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onOpenBackup={() => setBackupModalOpen(true)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 space-y-4">
        {activeTab === 'placement' && (
          <>
            <KpiRow kpis={kpis} />
            <PlacementView
              unverifiedSchoolStats={unverifiedSchoolStats}
              totalSchoolsCount={SCHOOLS.length}
              onOpenClassModal={(schoolId, classCode) =>
                setClassModalTarget({ schoolId, classCode })
              }
              onVerifySchool={handleVerifySchool}
              onVerifyMultipleSchools={handleVerifyMultipleSchools}
              onGoToTeachersMark={handleGoToTeachersUnmarked}
              onGoToVerified={() => handleTabChange('verified')}
            />
          </>
        )}

        {activeTab === 'verified' && (
          <VerifiedView
            verifiedSchoolStats={verifiedSchoolStats}
            verifiedMap={snapshot.verifiedSchools}
            assignments={snapshot.assignments}
            removedDivisions={snapshot.removedDivisions}
            studentCounts={snapshot.studentCounts}
            teachers={snapshot.teachers}
            onPublishPending={handlePublishPending}
            onUnverifySchool={handleUnverifySchool}
            onGoToPlacement={() => handleTabChange('placement')}
          />
        )}

        {activeTab === 'teachers' && (
          <TeachersView
            key={teachersTabKey}
            teachers={snapshot.teachers}
            assignmentIndex={assignmentIndex}
            initialMarkerFilter={teachersInitialMarker}
            onUpdateTeacher={handleUpdateTeacher}
            onBulkMarkTeachers={handleBulkMarkTeachers}
            onImportTeachers={handleImportTeachers}
            onNotify={(msg) => showToast(msg, false)}
          />
        )}
      </main>

      {classModalTarget && activeModalSchool && (
        <ClassPlacementModal
          school={activeModalSchool}
          classCode={classModalTarget.classCode}
          teachers={snapshot.teachers}
          assignments={snapshot.assignments}
          removedDivisions={snapshot.removedDivisions}
          studentCounts={snapshot.studentCounts}
          onSave={handleSaveClassPlacement}
          onClose={() => setClassModalTarget(null)}
        />
      )}

      {backupModalOpen && (
        <BackupModal
          assignedCount={kpis.assignedCount}
          verifiedCount={verifiedSchoolStats.length}
          markedCount={markedTeachersCount}
          currentSnapshot={snapshot}
          onRestoreBackup={handleRestoreBackup}
          onResetAll={handleResetAll}
          onClose={() => setBackupModalOpen(false)}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          canUndo={toast.canUndo && history.length > 0}
          onUndo={handleUndo}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
