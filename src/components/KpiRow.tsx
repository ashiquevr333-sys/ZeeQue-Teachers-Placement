import React from 'react';
import { CheckCircle2, Layers, UserCheck, Users } from 'lucide-react';
import type { GlobalKpis } from '../utils/placementLogic';

interface KpiRowProps {
  kpis: GlobalKpis;
}

export function KpiRow({ kpis }: KpiRowProps) {
  const cards = [
    {
      label: 'Total teachers',
      value: String(kpis.totalTeachers),
      subtitle: 'Roster capacity',
      icon: Users,
      badgeBg: 'bg-indigo-50 dark:bg-indigo-950/60',
      badgeText: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'Assigned',
      value: String(kpis.assignedCount),
      subtitle: `${kpis.assignedPercent}% placed`,
      icon: UserCheck,
      badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
      badgeText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Unassigned',
      value: String(kpis.unassignedCount),
      subtitle: 'Available in pool',
      icon: Layers,
      badgeBg: 'bg-amber-50 dark:bg-amber-950/60',
      badgeText: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Classes full',
      value: `${kpis.classesFullCount}/${kpis.totalClassesCount}`,
      subtitle: 'Across all schools',
      icon: CheckCircle2,
      badgeBg: 'bg-sky-50 dark:bg-sky-950/60',
      badgeText: 'text-sky-600 dark:text-sky-400',
    },
  ];

  return (
    <section
      aria-label="Placement summary metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400">
                {card.label}
              </p>
              <p className="mt-1.5 text-2xl sm:text-[28px] leading-tight font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                {card.value}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {card.subtitle}
              </p>
            </div>
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.badgeBg} ${card.badgeText}`}
              aria-hidden="true"
            >
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </section>
  );
}
