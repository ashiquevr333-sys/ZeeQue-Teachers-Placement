import React from 'react';
import { Database, Moon, Sun, Undo2 } from 'lucide-react';
import type { ViewTab } from '../types/placement';
import { ZeeQueEmblem } from './Graphics';

interface TopBarProps {
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  unverifiedCount: number;
  verifiedCount: number;
  teachersCount: number;
  canUndo: boolean;
  onUndo: () => void;
  onOpenBackup: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  unverifiedCount,
  verifiedCount,
  teachersCount,
  canUndo,
  onUndo,
  onOpenBackup,
  isDark,
  onToggleTheme,
}: TopBarProps) {
  const tabs: { id: ViewTab; label: string; count: number }[] = [
    { id: 'placement', label: 'Placement', count: unverifiedCount },
    { id: 'verified', label: 'Verified', count: verifiedCount },
    { id: 'teachers', label: 'Teachers', count: teachersCount },
  ];

  return (
    <header className="sticky top-0 z-30 no-print bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 md:gap-8">
        {/* Left: Emblem + Brand Title */}
        <div className="flex items-center gap-2.5 shrink-0">
          <ZeeQueEmblem className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
          <span className="text-base sm:text-[17px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            ZeeQue Placement
          </span>
        </div>

        {/* Center: Segmented View Switcher */}
        <nav
          aria-label="Primary workspace views"
          className="hidden md:flex items-center p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200/70 dark:border-slate-700/70 shrink-0"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`ui-transition flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Toolbar Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo last change"
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Undo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={onOpenBackup}
            aria-label="Open workspace backup"
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Backup</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
            className="ui-transition inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile compact view switcher (keeps total header compact on 390px) */}
      <nav
        aria-label="Mobile workspace views"
        className="md:hidden border-t border-slate-200/80 dark:border-slate-800 px-3 py-1.5 flex items-center gap-1 bg-slate-50/90 dark:bg-slate-900/90"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`ui-transition flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">{tab.count}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
