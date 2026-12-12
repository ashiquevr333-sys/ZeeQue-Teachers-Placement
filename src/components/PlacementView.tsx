import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { CLASS_CODES } from '../data/seedData';
import type {
  ClassCode,
  PlacementFilter,
  PlacementSort,
} from '../types/placement';
import { filterAndSortSchools, type SchoolStats } from '../utils/placementLogic';
import { CampusIllustration } from './Graphics';

interface PlacementViewProps {
  unverifiedSchoolStats: SchoolStats[];
  totalSchoolsCount: number;
  onOpenClassModal: (schoolId: string, classCode: ClassCode) => void;
  onVerifySchool: (schoolId: string) => void;
  onVerifyMultipleSchools: (schoolIds: string[]) => void;
  onGoToTeachersMark: () => void;
  onGoToVerified: () => void;
}

export function PlacementView({
  unverifiedSchoolStats,
  totalSchoolsCount,
  onOpenClassModal,
  onVerifySchool,
  onVerifyMultipleSchools,
  onGoToTeachersMark,
  onGoToVerified,
}: PlacementViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PlacementFilter>('all');
  const [sort, setSort] = useState<PlacementSort>('order');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [alertBySchool, setAlertBySchool] = useState<Record<string, string>>({});

  const visibleSchools = useMemo(
    () => filterAndSortSchools(unverifiedSchoolStats, search, filter, sort),
    [unverifiedSchoolStats, search, filter, sort]
  );

  const readySchoolsInView = useMemo(
    () => visibleSchools.filter((s) => s.isReadyToVerify),
    [visibleSchools]
  );

  const visibleIds = useMemo(() => visibleSchools.map((s) => s.school.id), [visibleSchools]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const selectedCount = selectedIds.size;

  const toggleSelectSchool = (schoolId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(schoolId)) {
        next.delete(schoolId);
      } else {
        next.add(schoolId);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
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

  const handleSelectReady = () => {
    setSelectedIds(new Set(readySchoolsInView.map((s) => s.school.id)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleVerifySingle = (stats: SchoolStats) => {
    if (stats.assignedTeachersCount === 0) {
      setAlertBySchool((prev) => ({
        ...prev,
        [stats.school.id]: 'Assign at least one teacher before verifying this school.',
      }));
      return;
    }
    if (stats.unmarkedAssignedTeachers.length > 0) {
      const names = stats.unmarkedAssignedTeachers.map((t) => t.name).join(', ');
      setAlertBySchool((prev) => ({
        ...prev,
        [stats.school.id]: `Unmarked assigned teachers: ${names}`,
      }));
      return;
    }
    setAlertBySchool((prev) => {
      const next = { ...prev };
      delete next[stats.school.id];
      return next;
    });
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(stats.school.id);
      return next;
    });
    onVerifySchool(stats.school.id);
  };

  const handleBulkVerify = () => {
    const selectedStats = unverifiedSchoolStats.filter((s) => selectedIds.has(s.school.id));
    const validIds: string[] = [];
    const nextAlerts: Record<string, string> = {};

    for (const st of selectedStats) {
      if (st.assignedTeachersCount === 0) {
        nextAlerts[st.school.id] = 'Assign at least one teacher before verifying this school.';
      } else if (st.unmarkedAssignedTeachers.length > 0) {
        nextAlerts[st.school.id] = `Unmarked assigned teachers: ${st.unmarkedAssignedTeachers
          .map((t) => t.name)
          .join(', ')}`;
      } else {
        validIds.push(st.school.id);
      }
    }

    if (Object.keys(nextAlerts).length > 0) {
      setAlertBySchool((prev) => ({ ...prev, ...nextAlerts }));
    }

    if (validIds.length > 0) {
      onVerifyMultipleSchools(validIds);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of validIds) next.delete(id);
        return next;
      });
    }
  };

  // All 20 schools verified completion state
  if (unverifiedSchoolStats.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-8 sm:p-12 text-center flex flex-col items-center justify-center">
        <CampusIllustration variant="complete" className="w-64 h-44 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          All {totalSchoolsCount} schools have been verified
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md">
          Every ZeeQue preschool campus is verified and ready for review, CSV export, printing, and publishing.
        </p>
        <button
          type="button"
          onClick={onGoToVerified}
          className="ui-transition mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span>View Verified Schools</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const filterButtons: { id: PlacementFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'ready', label: 'Ready' },
    { id: 'in_progress', label: 'In progress' },
    { id: 'empty', label: 'Empty' },
  ];

  return (
    <div className="space-y-4">
      {/* Helper & Control Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Each division (A–G) needs 3 teachers. Select a class to assign teachers, then verify each school.
          </p>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {visibleSchools.length} of {unverifiedSchoolStats.length} schools
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter schools..."
                aria-label="Filter schools"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800"
              />
            </div>

            {/* Filter Segmented Control */}
            <div
              role="group"
              aria-label="Filter schools by placement status"
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70"
            >
              {filterButtons.map((btn) => {
                const active = filter === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setFilter(btn.id)}
                    className={`ui-transition px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {/* Sort Dropdown */}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="sr-only">Sort schools</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as PlacementSort)}
                aria-label="Sort schools"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="order">Order: 01–20</option>
                <option value="most_filled">Most filled</option>
                <option value="ready_first">Ready first</option>
              </select>
            </label>
          </div>

          {/* Select all checkbox */}
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap shrink-0 self-end lg:self-auto">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={handleToggleSelectAll}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <span>Select all</span>
          </label>
        </div>

        {/* Bulk Verification Bar */}
        {selectedCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/80">
            <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold text-indigo-950 dark:text-indigo-200">
              <span className="font-mono tabular-nums">{selectedCount} selected</span>
              <button
                type="button"
                onClick={handleSelectReady}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                Select ready ({readySchoolsInView.length})
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
            <button
              type="button"
              onClick={handleBulkVerify}
              className="ui-transition inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-xs whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Verify Selected ({selectedCount})</span>
            </button>
          </div>
        )}
      </div>

      {/* Empty Search/Filter Result */}
      {visibleSchools.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No schools match your current filters
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing the search query or switching to the All filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilter('all');
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        /* School Cards Grid (1-4 columns) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {visibleSchools.map((stats) => {
            const { school } = stats;
            const isSelected = selectedIds.has(school.id);
            const inlineAlert = alertBySchool[school.id];
            const progressWidth = `${Math.min(100, Math.max(0, stats.progressPercent))}%`;

            return (
              <article
                key={school.id}
                className={`ui-transition bg-white dark:bg-slate-900 rounded-2xl border shadow-xs p-4 flex flex-col justify-between gap-3.5 ${
                  isSelected
                    ? 'border-indigo-500 ring-1 ring-indigo-500/30 dark:border-indigo-400'
                    : 'border-slate-200/90 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400">
                            {school.id}.
                          </span>{' '}
                          {school.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs tabular-nums font-semibold text-slate-600 dark:text-slate-300">
                        {stats.fullDivisions}/{stats.totalActiveDivisions}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectSchool(school.id)}
                        aria-label={`Select ${school.id}. ${school.name}`}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div
                    className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={stats.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${school.name} division completion`}
                  >
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                      style={{ width: progressWidth }}
                    />
                  </div>

                  {/* Class Rows (LZQ, MZQ, UZQ) */}
                  <div className="space-y-1.5">
                    {CLASS_CODES.map((classCode) => {
                      const cStats = stats.classes[classCode];
                      return (
                        <button
                          key={classCode}
                          type="button"
                          onClick={() => onOpenClassModal(school.id, classCode)}
                          className="ui-transition w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-indigo-50/60 dark:hover:bg-slate-800 hover:border-indigo-200 dark:hover:border-indigo-700/70 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 w-8 shrink-0">
                              {classCode}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                              {cStats.fullDivisions}/{cStats.totalDivisions} div · {cStats.assignedTeachers} T
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {cStats.isFull ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Full</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                <span>Needs staff</span>
                                <ChevronRight
                                  className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Readiness Hint, Inline Validation Alert & Verify Button */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                  {inlineAlert && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-800/80 text-xs text-rose-700 dark:text-rose-300"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{inlineAlert}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs min-w-0">
                      {stats.assignedTeachersCount === 0 ? (
                        <span className="text-slate-500 dark:text-slate-400">
                          No teachers assigned
                        </span>
                      ) : stats.unmarkedAssignedTeachers.length > 0 ? (
                        <span className="text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono tabular-nums">
                            {stats.unmarkedAssignedTeachers.length} unmarked
                          </span>
                          <button
                            type="button"
                            onClick={onGoToTeachersMark}
                            className="underline underline-offset-2 font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 cursor-pointer"
                          >
                            Mark now
                          </button>
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums">
                          All {stats.assignedTeachersCount} marked · Ready
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleVerifySingle(stats)}
                      className={`ui-transition px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        stats.isReadyToVerify
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      Verify
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
