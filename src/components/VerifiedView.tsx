import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Printer,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { CLASS_CODES, SCHOOLS } from '../data/seedData';
import type {
  AssignmentsMap,
  RemovedDivisionsMap,
  StudentCountsMap,
  Teacher,
  VerifiedFilter,
  VerifiedMap,
} from '../types/placement';
import {
  generateVerifiedCsv,
  getActiveDivisions,
  getDivisionSlots,
  getDivisionStudentCount,
  getPlacementDisplayLabel,
  type SchoolStats,
} from '../utils/placementLogic';
import { CampusIllustration, PlacementTag, TeacherAvatar } from './Graphics';

interface VerifiedViewProps {
  verifiedSchoolStats: SchoolStats[];
  verifiedMap: VerifiedMap;
  assignments: AssignmentsMap;
  removedDivisions: RemovedDivisionsMap;
  studentCounts: StudentCountsMap;
  teachers: Teacher[];
  onPublishPending: (schoolIds: string[]) => void;
  onUnverifySchool: (schoolId: string) => void;
  onGoToPlacement: () => void;
}

export function VerifiedView({
  verifiedSchoolStats,
  verifiedMap,
  assignments,
  removedDivisions,
  studentCounts,
  teachers,
  onPublishPending,
  onUnverifySchool,
  onGoToPlacement,
}: VerifiedViewProps) {
  const [filter, setFilter] = useState<VerifiedFilter>('all');
  const [search, setSearch] = useState('');
  const [detailSchoolId, setDetailSchoolId] = useState<string | null>(null);
  const [expandedTeacherKey, setExpandedTeacherKey] = useState<string | null>(null);

  const teachersById = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const schoolById = useMemo(() => new Map(SCHOOLS.map((s) => [s.id, s])), [SCHOOLS]);

  const pendingSchoolIds = useMemo(
    () =>
      verifiedSchoolStats
        .filter((s) => !verifiedMap[s.school.id]?.publishedAt)
        .map((s) => s.school.id),
    [verifiedSchoolStats, verifiedMap]
  );

  const visibleSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifiedSchoolStats
      .filter((s) => {
        const rec = verifiedMap[s.school.id];
        if (!rec) return false;
        if (filter === 'published' && !rec.publishedAt) return false;
        if (filter === 'pending' && Boolean(rec.publishedAt)) return false;
        if (q) {
          const text = `${s.school.id}. ${s.school.name}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.school.number - b.school.number);
  }, [verifiedSchoolStats, verifiedMap, filter, search]);

  const handleExportCsv = () => {
    const ids = verifiedSchoolStats.map((s) => s.school.id);
    const csv = generateVerifiedCsv(
      ids,
      verifiedMap,
      assignments,
      removedDivisions,
      studentCounts,
      teachers
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zeeque-verified-placements-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const detailStats = useMemo(
    () => verifiedSchoolStats.find((s) => s.school.id === detailSchoolId) ?? null,
    [verifiedSchoolStats, detailSchoolId]
  );

  if (verifiedSchoolStats.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-8 sm:p-12 text-center flex flex-col items-center justify-center">
        <CampusIllustration variant="empty" className="w-64 h-44 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          No verified schools yet
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md">
          Assign teachers to class divisions and verify schools from the Placement tab to review, export CSV reports, print rosters, and publish.
        </p>
        <button
          type="button"
          onClick={onGoToPlacement}
          className="ui-transition mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span>Go to Placement</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const filterButtons: { id: VerifiedFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'published', label: 'Published' },
    { id: 'pending', label: 'Pending' },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar & Filters */}
      <div className="no-print bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter verified schools by publish status"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70"
          >
            {filterButtons.map((btn) => {
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilter(btn.id)}
                  className={`ui-transition px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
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

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter verified schools..."
              aria-label="Filter verified schools"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={pendingSchoolIds.length === 0}
            onClick={() => onPublishPending(pendingSchoolIds)}
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Publish ({pendingSchoolIds.length})</span>
          </button>
        </div>
      </div>

      {/* Verified School Cards */}
      {visibleSchools.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No verified schools match your filter
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleSchools.map((stats) => {
            const rec = verifiedMap[stats.school.id];
            const isPublished = Boolean(rec?.publishedAt);

            return (
              <article
                key={stats.school.id}
                className="print-break-inside-avoid bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        {stats.school.id}.
                      </span>{' '}
                      {stats.school.name}
                    </h3>
                  </div>

                  <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    LZQ · MZQ · UZQ · {stats.assignedTeachersCount} T · {stats.totalStudents} std
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {isPublished ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Published · {rec.publishedAt}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                      <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Verified · Pending publish</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setExpandedTeacherKey(null);
                      setDetailSchoolId(stats.school.id);
                    }}
                    className="no-print ui-transition inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Print-only Detailed Roster Table */}
      <div className="hidden print:block mt-6 space-y-6">
        <h2 className="text-lg font-bold">ZeeQue Placement — Verified Schools Report</h2>
        {visibleSchools.map((stats) => {
          const rec = verifiedMap[stats.school.id];
          return (
            <div key={stats.school.id} className="print-break-inside-avoid border border-slate-300 rounded-lg p-4">
              <div className="flex justify-between font-bold text-sm mb-2">
                <span>
                  {stats.school.id}. {stats.school.name}
                </span>
                <span>
                  {rec?.publishedAt ? `Published (${rec.publishedAt})` : 'Verified (Pending publish)'}
                </span>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-left">
                    <th className="py-1 pr-2">Class</th>
                    <th className="py-1 pr-2">Div</th>
                    <th className="py-1 pr-2">Students</th>
                    <th className="py-1">Assigned Teachers</th>
                  </tr>
                </thead>
                <tbody>
                  {CLASS_CODES.flatMap((classCode) =>
                    getActiveDivisions(stats.school.id, classCode, removedDivisions).map((div) => {
                      const students = getDivisionStudentCount(
                        studentCounts,
                        stats.school.id,
                        classCode,
                        div
                      );
                      const slots = getDivisionSlots(assignments, stats.school.id, classCode, div);
                      const names = slots
                        .filter((id): id is string => Boolean(id))
                        .map((id) => teachersById.get(id)?.name ?? id)
                        .join(', ');
                      return (
                        <tr key={`${classCode}-${div}`} className="border-b border-slate-200">
                          <td className="py-1 pr-2 font-mono">{classCode}</td>
                          <td className="py-1 pr-2 font-mono">Div {div}</td>
                          <td className="py-1 pr-2 font-mono">{students}</td>
                          <td className="py-1">{names || '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      {/* Verified Detail Modal */}
      {detailStats && (
        <div
          className="fixed inset-0 z-50 no-print flex items-center justify-center p-3 sm:p-6 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verified-detail-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="verified-detail-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
                >
                  {detailStats.school.id}. {detailStats.school.name}
                </h2>
                <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {verifiedMap[detailStats.school.id]?.publishedAt
                    ? `Published · ${verifiedMap[detailStats.school.id]?.publishedAt}`
                    : 'Verified · Pending publish'}{' '}
                  · {detailStats.assignedTeachersCount} teachers · {detailStats.totalStudents} students
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = detailStats.school.id;
                    setDetailSchoolId(null);
                    onUnverifySchool(id);
                  }}
                  className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unverify (move back)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailSchoolId(null)}
                  aria-label="Close detail modal"
                  className="ui-transition inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3">Div</th>
                      <th className="py-2.5 px-3">Students</th>
                      <th className="py-2.5 px-3">Assigned Teachers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {CLASS_CODES.flatMap((classCode) =>
                      getActiveDivisions(
                        detailStats.school.id,
                        classCode,
                        removedDivisions
                      ).map((div) => {
                        const students = getDivisionStudentCount(
                          studentCounts,
                          detailStats.school.id,
                          classCode,
                          div
                        );
                        const slots = getDivisionSlots(
                          assignments,
                          detailStats.school.id,
                          classCode,
                          div
                        ).filter((id): id is string => Boolean(id));

                        return (
                          <tr
                            key={`${classCode}-${div}`}
                            className="bg-white dark:bg-slate-900 align-top"
                          >
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                              {classCode}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              Div {div}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {students}
                            </td>
                            <td className="py-2.5 px-3 space-y-1.5">
                              {slots.length === 0 ? (
                                <span className="text-slate-400">No teachers assigned</span>
                              ) : (
                                slots.map((tid) => {
                                  const t = teachersById.get(tid);
                                  if (!t) return null;
                                  const rowKey = `${classCode}-${div}-${tid}`;
                                  const expanded = expandedTeacherKey === rowKey;
                                  const lastSchool = t.lastWorkingSchoolId
                                    ? schoolById.get(t.lastWorkingSchoolId)?.name
                                    : '';

                                  return (
                                    <div key={tid} className="space-y-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedTeacherKey(expanded ? null : rowKey)
                                        }
                                        aria-expanded={expanded}
                                        className="inline-flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer transition-colors"
                                      >
                                        <TeacherAvatar name={t.name} tone={t.avatarTone} size="sm" />
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                          {t.name}
                                        </span>
                                        <PlacementTag placementType={t.placementType} />
                                        {expanded ? (
                                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                        )}
                                      </button>

                                      {expanded && (
                                        <div className="ml-9 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                          <div>
                                            <span className="text-slate-400">ID / Adm:</span>{' '}
                                            <span className="font-mono">
                                              {t.id} · {t.admissionNumber}
                                            </span>
                                          </div>
                                          <div>
                                            <span className="text-slate-400">Mobile:</span>{' '}
                                            <span className="font-mono">{t.mobileNumber}</span>
                                          </div>
                                          <div>
                                            <span className="text-slate-400">Placement:</span>{' '}
                                            {getPlacementDisplayLabel(t.placementType)}
                                          </div>
                                          <div>
                                            <span className="text-slate-400">Batch / Type:</span>{' '}
                                            {t.basicBatch} · {t.teacherType}
                                          </div>
                                          {t.placementOption && (
                                            <div className="sm:col-span-2">
                                              <span className="text-slate-400">Option:</span>{' '}
                                              {t.placementOption}
                                            </div>
                                          )}
                                          {(t.lastWorkingClass || lastSchool) && (
                                            <div className="sm:col-span-2">
                                              <span className="text-slate-400">Last working:</span>{' '}
                                              {[
                                                t.lastWorkingClass,
                                                t.lastWorkingDivision
                                                  ? `Div ${t.lastWorkingDivision}`
                                                  : '',
                                                lastSchool,
                                              ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })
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
        </div>
      )}
    </div>
  );
}
