import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  CLASS_CODES,
  DIVISION_CODES,
  PLACEMENT_OPTION_SUGGESTIONS,
  SCHOOLS,
} from '../data/seedData';
import type {
  AssignmentFilter,
  ClassCode,
  DivisionCode,
  MarkerCategory,
  PlacementType,
  Teacher,
} from '../types/placement';
import {
  filterTeachers,
  generateTeachersCsv,
  generateTeachersTemplateCsv,
  getMarkerCategory,
  getRbBatchFromPlacementType,
  parseAndApplyTeachersCsv,
  type TeacherAssignmentLocation,
} from '../utils/placementLogic';
import { TeacherAvatar } from './Graphics';

interface TeachersViewProps {
  teachers: Teacher[];
  assignmentIndex: Map<string, TeacherAssignmentLocation>;
  initialMarkerFilter?: MarkerCategory;
  onUpdateTeacher: (teacherId: string, patch: Partial<Teacher>, label: string) => void;
  onBulkMarkTeachers: (teacherIds: string[], placementType: PlacementType, label: string) => void;
  onImportTeachers: (nextTeachers: Teacher[], label: string) => void;
  onNotify: (message: string) => void;
}

function triggerCsvDownload(csvContent: string, filename: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function TeachersView({
  teachers,
  assignmentIndex,
  initialMarkerFilter = 'all',
  onUpdateTeacher,
  onBulkMarkTeachers,
  onImportTeachers,
  onNotify,
}: TeachersViewProps) {
  const [markerFilter, setMarkerFilter] = useState<MarkerCategory>(initialMarkerFilter);
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const schoolById = useMemo(() => new Map(SCHOOLS.map((s) => [s.id, s])), []);

  const markerCounts = useMemo(() => {
    const counts: Record<MarkerCategory, number> = {
      all: teachers.length,
      working: 0,
      rb: 0,
      rejoining: 0,
      transfer: 0,
      unmarked: 0,
    };
    for (const t of teachers) {
      counts[getMarkerCategory(t.placementType)] += 1;
    }
    return counts;
  }, [teachers]);

  const filteredTeachers = useMemo(
    () =>
      filterTeachers({
        teachers,
        markerCategory: markerFilter,
        assignmentFilter,
        search,
        assignmentIndex,
        schoolById,
      }),
    [teachers, markerFilter, assignmentFilter, search, assignmentIndex, schoolById]
  );

  const isRbView = markerFilter === 'rb';
  const hasActiveFilters =
    markerFilter !== 'all' || assignmentFilter !== 'all' || search.trim().length > 0;

  const visibleIds = useMemo(() => filteredTeachers.map((t) => t.id), [filteredTeachers]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of visibleIds) next.delete(id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of visibleIds) next.add(id);
        return next;
      });
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkAction = (placementType: PlacementType, label: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    onBulkMarkTeachers(ids, placementType, label);
    setSelectedIds(new Set());
  };

  const handleDownloadTemplate = () => {
    setImportError(null);
    const csv = generateTeachersTemplateCsv();
    triggerCsvDownload(csv, 'zeeque-teachers-import-template.csv');
    onNotify('Downloaded teachers CSV import template');
  };

  const handleExportCsv = () => {
    setImportError(null);
    const targetList = hasActiveFilters ? filteredTeachers : teachers;
    const csv = generateTeachersCsv(targetList, assignmentIndex);
    const today = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(csv, `zeeque-teachers-${today}.csv`);
    onNotify(
      `Exported ${targetList.length} teacher${targetList.length === 1 ? '' : 's'} to CSV`
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndApplyTeachersCsv(text, teachers);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }

      setImportError(null);
      setSelectedIds(new Set());

      const parts: string[] = [];
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} updated`);
      if (result.addedCount > 0) parts.push(`${result.addedCount} added`);
      const summary = `Imported CSV: ${parts.join(', ')}`;
      onImportTeachers(result.teachers, summary);
    } catch {
      setImportError('Unable to read the selected CSV file.');
    }
  };

  const markerPills: { id: MarkerCategory; label: string }[] = [
    { id: 'all', label: 'All markers' },
    { id: 'working', label: 'Working' },
    { id: 'rb', label: 'RB completed' },
    { id: 'rejoining', label: 'Rejoining' },
    { id: 'transfer', label: 'Transfer' },
    { id: 'unmarked', label: 'Not marked' },
  ];

  const assignmentPills: { id: AssignmentFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'assigned', label: 'Assigned' },
    { id: 'unassigned', label: 'Unassigned' },
  ];

  return (
    <div className="space-y-3">
      <datalist id="placement-option-suggestions">
        {PLACEMENT_OPTION_SUGGESTIONS.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleImportFile}
        aria-label="Import teachers CSV file"
        className="hidden"
      />

      {/* Top Filter & CSV Tools Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-3 sm:p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Marker Category Pills */}
          <div
            role="group"
            aria-label="Filter teachers by marker category"
            className="flex flex-wrap items-center gap-1.5"
          >
            {markerPills.map((pill) => {
              const active = markerFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setMarkerFilter(pill.id)}
                  className={`ui-transition inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {markerCounts[pill.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Assignment Filter Pills + Search + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter teachers by assignment status"
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70"
            >
              {assignmentPills.map((pill) => {
                const active = assignmentFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setAssignmentFilter(pill.id)}
                    className={`ui-transition px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, mobile..."
                aria-label="Search teachers"
                className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setMarkerFilter('all');
                  setAssignmentFilter('all');
                  setSearch('');
                }}
                className="ui-transition inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Utility & CSV Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
            <span>
              Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredTeachers.length}</span> of{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">{teachers.length}</span> teachers
            </span>
            {isRbView && (
              <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                RB view: Admission & Option editable
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="ui-transition inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>Import Template</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ui-transition inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="ui-transition inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Inline Import Validation Alert */}
        {importError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{importError}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportError(null)}
              aria-label="Dismiss import error"
              className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/80">
            <span className="text-xs font-semibold text-indigo-950 dark:text-indigo-200 font-mono tabular-nums">
              {selectedIds.size} selected
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleBulkAction('Working', 'Marked Working')}
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark Working
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('RB1 - 2027-28', 'Marked RB1')}
                className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark RB1
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('RB2 - 2027-28', 'Marked RB2')}
                className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark RB2
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('Rejoining', 'Marked Rejoining')}
                className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark Rejoining
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('Transfer', 'Marked Transfer')}
                className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark Transfer
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('', 'Cleared teacher marks')}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Clear mark
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Viewport-Fit Sticky Teacher Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto lg:max-h-[calc(100vh-230px)] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700/80">
              <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2 pl-3.5 pr-2 w-9">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible teachers"
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>
                {isRbView ? (
                  <>
                    <th className="py-2 px-2 whitespace-nowrap">Admission number</th>
                    <th className="py-2 px-2 whitespace-nowrap">Teacher Name</th>
                    <th className="py-2 px-2 whitespace-nowrap">Mobile Number</th>
                    <th className="py-2 px-2 whitespace-nowrap">Placement Type</th>
                    <th className="py-2 px-2 whitespace-nowrap">Placement option</th>
                  </>
                ) : (
                  <>
                    <th className="py-2 px-2 whitespace-nowrap">Teacher ID</th>
                    <th className="py-2 px-2 whitespace-nowrap">Teacher Name</th>
                    <th className="py-2 px-2 whitespace-nowrap">Mobile Number</th>
                    <th className="py-2 px-2 whitespace-nowrap">Placement Type</th>
                    <th className="py-2 px-2 whitespace-nowrap">Last Working Class</th>
                    <th className="py-2 px-2 whitespace-nowrap">Last Working Division</th>
                    <th className="py-2 px-2 whitespace-nowrap">Last Working School Name</th>
                  </>
                )}
                <th className="py-2 px-2 whitespace-nowrap">Assigned to School</th>
                <th className="py-2 px-2 whitespace-nowrap">Assigned to Class</th>
                <th className="py-2 pl-2 pr-3.5 whitespace-nowrap">Assigned to Division</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td
                    colSpan={isRbView ? 9 : 11}
                    className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No teachers match the current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => {
                  const isChecked = selectedIds.has(teacher.id);
                  const assignedLoc = assignmentIndex.get(teacher.id);

                  return (
                    <tr
                      key={teacher.id}
                      className={`ui-transition ${
                        isChecked
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-1.5 pl-3.5 pr-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(teacher.id)}
                          aria-label={`Select ${teacher.name}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>

                      {isRbView ? (
                        /* RB VIEW: Admission number editable input */
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={teacher.admissionNumber}
                            onChange={(e) =>
                              onUpdateTeacher(
                                teacher.id,
                                { admissionNumber: e.target.value },
                                `Updated ${teacher.name} admission number`
                              )
                            }
                            aria-label={`Admission number for ${teacher.name}`}
                            className="w-28 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                      ) : (
                        /* STANDARD VIEW: Teacher ID */
                        <td className="py-1.5 px-2 font-mono font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {teacher.id}
                        </td>
                      )}

                      {/* Teacher Name with tone-coded avatar */}
                      <td className="py-1.5 px-2">
                        <div className="flex items-center gap-2 min-w-[136px]">
                          <TeacherAvatar name={teacher.name} tone={teacher.avatarTone} size="sm" />
                          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[160px] xl:max-w-[210px]">
                            {teacher.name}
                          </span>
                        </div>
                      </td>

                      {/* Mobile Number */}
                      <td className="py-1.5 px-2 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {teacher.mobileNumber}
                      </td>

                      {/* Placement Type Unified Select */}
                      <td className="py-1.5 px-2">
                        <select
                          value={teacher.placementType}
                          onChange={(e) => {
                            const val = e.target.value as PlacementType;
                            onUpdateTeacher(
                              teacher.id,
                              {
                                placementType: val,
                                rbBatch: getRbBatchFromPlacementType(val),
                              },
                              `Updated ${teacher.name} placement type`
                            );
                          }}
                          aria-label={`Placement type for ${teacher.name}`}
                          className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                        >
                          <option value="">Not marked</option>
                          <option value="Rejoining">Rejoining</option>
                          <option value="Transfer">Transfer</option>
                          <option value="Working">Currently working</option>
                          <option value="RB1 - 2027-28">RB1 - 2027-28</option>
                          <option value="RB2 - 2027-28">RB2 - 2027-28</option>
                          <option value="RB3 - 2027-28">RB3 - 2027-28</option>
                        </select>
                      </td>

                      {isRbView ? (
                        /* RB VIEW: Placement option with datalist */
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            list="placement-option-suggestions"
                            value={teacher.placementOption}
                            onChange={(e) =>
                              onUpdateTeacher(
                                teacher.id,
                                { placementOption: e.target.value },
                                `Updated ${teacher.name} placement option`
                              )
                            }
                            placeholder="Select or type option..."
                            aria-label={`Placement option for ${teacher.name}`}
                            className="w-48 xl:w-64 h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                      ) : (
                        /* STANDARD VIEW: Last Working Class, Division, School */
                        <>
                          <td className="py-1.5 px-2">
                            <select
                              value={teacher.lastWorkingClass}
                              onChange={(e) =>
                                onUpdateTeacher(
                                  teacher.id,
                                  { lastWorkingClass: e.target.value as ClassCode | '' },
                                  `Updated ${teacher.name} last working class`
                                )
                              }
                              aria-label={`Last working class for ${teacher.name}`}
                              className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                            >
                              <option value="">—</option>
                              {CLASS_CODES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-1.5 px-2">
                            <select
                              value={teacher.lastWorkingDivision}
                              onChange={(e) =>
                                onUpdateTeacher(
                                  teacher.id,
                                  { lastWorkingDivision: e.target.value as DivisionCode | '' },
                                  `Updated ${teacher.name} last working division`
                                )
                              }
                              aria-label={`Last working division for ${teacher.name}`}
                              className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                            >
                              <option value="">—</option>
                              {DIVISION_CODES.map((d) => (
                                <option key={d} value={d}>
                                  Div {d}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-1.5 px-2">
                            <select
                              value={teacher.lastWorkingSchoolId}
                              onChange={(e) =>
                                onUpdateTeacher(
                                  teacher.id,
                                  { lastWorkingSchoolId: e.target.value },
                                  `Updated ${teacher.name} last working school`
                                )
                              }
                              aria-label={`Last working school for ${teacher.name}`}
                              className="w-36 xl:w-44 2xl:w-64 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer truncate"
                            >
                              <option value="">Select school...</option>
                              {SCHOOLS.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.id}. {s.name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </>
                      )}

                      {/* Assigned to School / Class / Division */}
                      <td className="py-1.5 px-2 max-w-[150px] xl:max-w-[180px] 2xl:max-w-[260px] truncate text-slate-700 dark:text-slate-300">
                        {assignedLoc ? (
                          <span title={assignedLoc.schoolName}>
                            <span className="font-mono text-indigo-600 dark:text-indigo-400">
                              {assignedLoc.schoolId}.
                            </span>{' '}
                            {assignedLoc.schoolName}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {assignedLoc ? assignedLoc.classCode : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-1.5 pl-2 pr-3.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {assignedLoc ? (
                          `Div ${assignedLoc.divisionCode}`
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
