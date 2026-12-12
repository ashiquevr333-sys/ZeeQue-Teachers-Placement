import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eraser,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  DIVISION_CODES,
  NEED_TEACHERS_PER_DIVISION,
  SCHOOLS,
  makeDivisionKey,
} from '../data/seedData';
import type {
  AssignmentsMap,
  ClassCode,
  DivisionCode,
  MarkerCategory,
  RemovedDivisionsMap,
  School,
  SlotArray,
  StudentCountsMap,
  Teacher,
} from '../types/placement';
import {
  autoFillDraftSlots,
  getDivisionSlots,
  getDivisionStudentCount,
  getEligibleTeachersForSlot,
  getMarkerCategory,
  getPlacementDisplayLabel,
} from '../utils/placementLogic';
import { PlacementTag, TeacherAvatar } from './Graphics';

interface ClassPlacementModalProps {
  school: School;
  classCode: ClassCode;
  teachers: Teacher[];
  assignments: AssignmentsMap;
  removedDivisions: RemovedDivisionsMap;
  studentCounts: StudentCountsMap;
  onSave: (payload: {
    schoolId: string;
    classCode: ClassCode;
    draftSlots: Record<DivisionCode, SlotArray>;
    draftRemoved: Record<DivisionCode, boolean>;
    draftStudents: Record<DivisionCode, number>;
  }) => void;
  onClose: () => void;
}

export function ClassPlacementModal({
  school,
  classCode,
  teachers,
  assignments,
  removedDivisions,
  studentCounts,
  onSave,
  onClose,
}: ClassPlacementModalProps) {
  const teachersById = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const schoolById = useMemo(() => new Map(SCHOOLS.map((s) => [s.id, s])), [SCHOOLS]);

  // Initialize local draft state for this school + class
  const [draftSlots, setDraftSlots] = useState<Record<DivisionCode, SlotArray>>(() => {
    const out = {} as Record<DivisionCode, SlotArray>;
    for (const div of DIVISION_CODES) {
      out[div] = getDivisionSlots(assignments, school.id, classCode, div);
    }
    return out;
  });

  const [draftRemoved, setDraftRemoved] = useState<Record<DivisionCode, boolean>>(() => {
    const out = {} as Record<DivisionCode, boolean>;
    for (const div of DIVISION_CODES) {
      out[div] = Boolean(removedDivisions[makeDivisionKey(school.id, classCode, div)]);
    }
    return out;
  });

  const [draftStudents, setDraftStudents] = useState<Record<DivisionCode, number>>(() => {
    const out = {} as Record<DivisionCode, number>;
    for (const div of DIVISION_CODES) {
      out[div] = getDivisionStudentCount(studentCounts, school.id, classCode, div);
    }
    return out;
  });

  // Sub-view state for Teacher Picker
  const [pickingSlot, setPickingSlot] = useState<{
    divisionCode: DivisionCode;
    slotIndex: number;
  } | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerFilter, setPickerFilter] = useState<MarkerCategory>('all');

  const activeDivisions = useMemo(
    () => DIVISION_CODES.filter((div) => !draftRemoved[div]),
    [draftRemoved]
  );

  const removedList = useMemo(
    () => DIVISION_CODES.filter((div) => draftRemoved[div]),
    [draftRemoved]
  );

  const fullDivisionsCount = useMemo(
    () =>
      activeDivisions.filter(
        (div) => draftSlots[div].filter(Boolean).length >= NEED_TEACHERS_PER_DIVISION
      ).length,
    [activeDivisions, draftSlots]
  );

  const totalActiveStudents = useMemo(
    () => activeDivisions.reduce((sum, div) => sum + (draftStudents[div] || 0), 0),
    [activeDivisions, draftStudents]
  );

  const isClassFull =
    activeDivisions.length > 0 && fullDivisionsCount === activeDivisions.length;

  const handleAutoFill = () => {
    const { nextSlots } = autoFillDraftSlots({
      teachers,
      assignments,
      removedDivisions,
      schoolId: school.id,
      classCode,
      draftClassSlots: draftSlots,
      draftRemoved,
    });
    setDraftSlots(nextSlots);
  };

  const handleClearSlots = () => {
    setDraftSlots((prev) => {
      const next = { ...prev };
      for (const div of DIVISION_CODES) {
        next[div] = [null, null, null];
      }
      return next;
    });
  };

  const handleRemoveDivision = (div: DivisionCode) => {
    setDraftRemoved((prev) => ({ ...prev, [div]: true }));
    setDraftSlots((prev) => ({ ...prev, [div]: [null, null, null] }));
  };

  const handleRestoreDivision = (div: DivisionCode) => {
    setDraftRemoved((prev) => ({ ...prev, [div]: false }));
  };

  const handleStudentChange = (div: DivisionCode, rawValue: string) => {
    const parsed = parseInt(rawValue, 10);
    const val = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(99, parsed));
    setDraftStudents((prev) => ({ ...prev, [div]: val }));
  };

  // Teacher Picker eligible list
  const eligibleTeachers = useMemo(() => {
    if (!pickingSlot) return [];
    const base = getEligibleTeachersForSlot({
      teachers,
      assignments,
      removedDivisions,
      schoolId: school.id,
      classCode,
      draftClassSlots: draftSlots,
      draftRemoved,
      targetDivision: pickingSlot.divisionCode,
      targetSlotIndex: pickingSlot.slotIndex,
    });

    const q = pickerSearch.trim().toLowerCase();
    return base.filter((t) => {
      const cat = getMarkerCategory(t.placementType);
      if (pickerFilter !== 'all' && cat !== pickerFilter) return false;
      if (!q) return true;
      const lastSchool = t.lastWorkingSchoolId
        ? (schoolById.get(t.lastWorkingSchoolId)?.name ?? '')
        : '';
      const haystack = [
        t.name,
        t.id,
        t.admissionNumber,
        t.placementOption,
        t.placementType,
        getPlacementDisplayLabel(t.placementType),
        t.lastWorkingClass,
        lastSchool,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    pickingSlot,
    teachers,
    assignments,
    removedDivisions,
    school.id,
    classCode,
    draftSlots,
    draftRemoved,
    pickerSearch,
    pickerFilter,
    schoolById,
  ]);

  const currentSlotTeacherId = pickingSlot
    ? draftSlots[pickingSlot.divisionCode][pickingSlot.slotIndex]
    : null;

  const handleSelectTeacher = (teacherId: string | null) => {
    if (!pickingSlot) return;
    setDraftSlots((prev) => {
      const current = [...prev[pickingSlot.divisionCode]] as SlotArray;
      current[pickingSlot.slotIndex] = teacherId;
      return { ...prev, [pickingSlot.divisionCode]: current };
    });
    setPickingSlot(null);
    setPickerSearch('');
    setPickerFilter('all');
  };

  const pickerFilterPills: { id: MarkerCategory; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'working', label: 'Working' },
    { id: 'rb', label: 'RB' },
    { id: 'rejoining', label: 'Rejoining' },
    { id: 'transfer', label: 'Transfer' },
    { id: 'unmarked', label: 'Unmarked' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="min-w-0">
            {pickingSlot ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPickingSlot(null);
                    setPickerSearch('');
                    setPickerFilter('all');
                  }}
                  aria-label="Back to divisions"
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h2
                    id="class-modal-title"
                    className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
                  >
                    Select Teacher · Division {pickingSlot.divisionCode} (Slot{' '}
                    {pickingSlot.slotIndex + 1})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {school.id}. {school.name} · {classCode} ·{' '}
                    {draftStudents[pickingSlot.divisionCode]} students
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="class-modal-title"
                    className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
                  >
                    {school.id}. {school.name}
                  </h2>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                    {classCode}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>
                    {fullDivisionsCount}/{activeDivisions.length} divisions full
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      isClassFull
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-rose-600 dark:text-rose-400 font-semibold'
                    }
                  >
                    {isClassFull ? 'Full' : 'Not full'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{totalActiveStudents} students</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!pickingSlot && (
              <button
                type="button"
                onClick={() =>
                  onSave({
                    schoolId: school.id,
                    classCode,
                    draftSlots,
                    draftRemoved,
                    draftStudents,
                  })
                }
                className="ui-transition inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Save</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {pickingSlot ? (
          /* TEACHER PICKER SUB-VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search name, ID, adm no, option, status, last school..."
                  aria-label="Search eligible teachers"
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {currentSlotTeacherId && (
                <button
                  type="button"
                  onClick={() => handleSelectTeacher(null)}
                  className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear this slot</span>
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div
              role="group"
              aria-label="Filter eligible teachers by marker"
              className="flex flex-wrap items-center gap-1.5"
            >
              {pickerFilterPills.map((pill) => {
                const active = pickerFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setPickerFilter(pill.id)}
                    className={`ui-transition px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Eligible Teachers List */}
            {eligibleTeachers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No eligible teachers found
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  All other teachers may already be assigned elsewhere or filtered out.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {eligibleTeachers.map((teacher) => {
                  const isCurrent = teacher.id === currentSlotTeacherId;
                  const lastSchoolName = teacher.lastWorkingSchoolId
                    ? schoolById.get(teacher.lastWorkingSchoolId)?.name
                    : '';
                  return (
                    <button
                      key={teacher.id}
                      type="button"
                      onClick={() => handleSelectTeacher(teacher.id)}
                      className={`ui-transition w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer ${
                        isCurrent
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <TeacherAvatar name={teacher.name} tone={teacher.avatarTone} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {teacher.name}
                            </span>
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              ({teacher.admissionNumber})
                            </span>
                            <PlacementTag placementType={teacher.placementType} />
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono">{teacher.id}</span>
                            {teacher.placementOption && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Option: {teacher.placementOption}</span>
                              </>
                            )}
                            {(teacher.lastWorkingClass || lastSchoolName) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  Last:{' '}
                                  {[
                                    teacher.lastWorkingClass,
                                    teacher.lastWorkingDivision
                                      ? `Div ${teacher.lastWorkingDivision}`
                                      : '',
                                    lastSchoolName,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap shrink-0">
                        {isCurrent ? 'Selected' : 'Assign'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* CLASS DIVISIONS VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Smart Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFill}
                  className="ui-transition inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="w-4 h-4" aria-hidden="true" />
                  <span>Auto-fill empty slots</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSlots}
                  className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
                >
                  <Eraser className="w-4 h-4" aria-hidden="true" />
                  <span>Clear slots</span>
                </button>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Prioritizes marked eligible teachers first
              </span>
            </div>

            {/* Active Divisions */}
            {activeDivisions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  All divisions in {classCode} are removed
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Click any chip below to restore a division.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeDivisions.map((div) => {
                  const slots = draftSlots[div];
                  const filledCount = slots.filter(Boolean).length;
                  const studentVal = draftStudents[div];
                  const divFull = filledCount >= NEED_TEACHERS_PER_DIVISION;

                  return (
                    <section
                      key={div}
                      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 sm:p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            Division {div}
                          </h3>
                          <span
                            className={`font-mono text-xs tabular-nums font-semibold ${
                              divFull
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {filledCount} / {NEED_TEACHERS_PER_DIVISION} teachers
                          </span>

                          {/* Editable inline student count */}
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={studentVal}
                              onChange={(e) => handleStudentChange(div, e.target.value)}
                              aria-label={`Division ${div} student count`}
                              className="w-14 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs tabular-nums font-semibold text-slate-900 dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <span>students</span>
                          </label>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveDivision(div)}
                          aria-label={`Remove Division ${div}`}
                          className="ui-transition inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove division</span>
                        </button>
                      </div>

                      {/* 3 Teacher Slots */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {slots.map((teacherId, slotIdx) => {
                          const teacher = teacherId ? teachersById.get(teacherId) : null;

                          if (!teacher) {
                            return (
                              <button
                                key={slotIdx}
                                type="button"
                                onClick={() =>
                                  setPickingSlot({ divisionCode: div, slotIndex: slotIdx })
                                }
                                className="ui-transition flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 text-left cursor-pointer group"
                              >
                                <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/60 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 flex items-center justify-center shrink-0">
                                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                </span>
                                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                                  Select teacher {slotIdx + 1}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              onClick={() =>
                                setPickingSlot({ divisionCode: div, slotIndex: slotIdx })
                              }
                              className="ui-transition flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-600 text-left cursor-pointer shadow-2xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <TeacherAvatar
                                  name={teacher.name}
                                  tone={teacher.avatarTone}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {teacher.name}
                                  </p>
                                  <div className="mt-0.5 flex items-center gap-1.5">
                                    <PlacementTag placementType={teacher.placementType} />
                                  </div>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}

            {/* Removed Divisions Tray */}
            {removedList.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Removed divisions (click to restore)
                </p>
                <div className="flex flex-wrap gap-2">
                  {removedList.map((div) => (
                    <button
                      key={div}
                      type="button"
                      onClick={() => handleRestoreDivision(div)}
                      className="ui-transition inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:border-indigo-300 dark:hover:border-indigo-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer font-mono tabular-nums"
                    >
                      <Plus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>
                        Division {div} · {draftStudents[div]} std
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
