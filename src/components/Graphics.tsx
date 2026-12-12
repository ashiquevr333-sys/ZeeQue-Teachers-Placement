import React from 'react';
import type { PlacementType, Teacher } from '../types/placement';

export function ZeeQueEmblem({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" className="fill-indigo-600 dark:fill-indigo-500" />
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        stroke="white"
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />
      {/* Stylized architectural preschool arch & Z-crest */}
      <path
        d="M11 27.5V17.5C11 12.8056 14.8056 9 19.5 9H20.5C25.1944 9 29 12.8056 29 17.5V27.5"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M13.5 15.5H26.5L14 26.5H26.5"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27.5" cy="12" r="2.5" className="fill-emerald-300" />
    </svg>
  );
}

export function CampusIllustration({
  variant = 'empty',
  className = 'w-64 h-44',
}: {
  variant?: 'empty' | 'complete';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 320 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soft atmospheric backdrop */}
      <ellipse
        cx="160"
        cy="172"
        rx="126"
        ry="14"
        className="fill-slate-200/70 dark:fill-slate-800/80"
      />
      <circle
        cx="160"
        cy="96"
        r="76"
        className={
          variant === 'complete'
            ? 'fill-emerald-50 dark:fill-emerald-950/30'
            : 'fill-indigo-50 dark:fill-indigo-950/30'
        }
      />

      {/* Sun / Halo */}
      <circle
        cx="236"
        cy="54"
        r="16"
        className={
          variant === 'complete'
            ? 'fill-emerald-200/80 dark:fill-emerald-700/40'
            : 'fill-amber-200/80 dark:fill-amber-600/30'
        }
      />
      <circle
        cx="236"
        cy="54"
        r="9"
        className={
          variant === 'complete'
            ? 'fill-emerald-400 dark:fill-emerald-400/80'
            : 'fill-amber-400 dark:fill-amber-400/80'
        }
      />

      {/* Clouds */}
      <path
        d="M66 64C66 59.5817 69.5817 56 74 56C75.15 56 76.24 56.24 77.23 56.68C78.89 53.32 82.34 51 86.35 51C91.95 51 96.5 55.55 96.5 61.15C96.5 61.44 96.49 61.73 96.46 62.01C98.98 62.55 100.85 64.79 100.85 67.47C100.85 70.52 98.37 73 95.32 73H73.5C69.36 73 66 69.64 66 65.5V64Z"
        className="fill-white dark:fill-slate-800"
      />

      {/* Left & Right Trees */}
      <rect x="64" y="138" width="6" height="28" rx="3" className="fill-slate-400 dark:fill-slate-600" />
      <circle cx="67" cy="126" r="18" className="fill-emerald-500/85 dark:fill-emerald-600/70" />
      <circle cx="57" cy="133" r="12" className="fill-emerald-400/85 dark:fill-emerald-500/70" />

      <rect x="250" y="140" width="6" height="26" rx="3" className="fill-slate-400 dark:fill-slate-600" />
      <circle cx="253" cy="128" r="16" className="fill-emerald-500/80 dark:fill-emerald-600/65" />

      {/* School Building Wings */}
      <rect
        x="84"
        y="116"
        width="152"
        height="52"
        rx="6"
        className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="2"
      />
      {/* Roofs on wings */}
      <path
        d="M78 118L102 98H218L242 118H78Z"
        className="fill-indigo-600 dark:fill-indigo-500"
      />

      {/* Center Pavilion */}
      <rect
        x="126"
        y="86"
        width="68"
        height="82"
        rx="6"
        className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="2"
      />
      <path
        d="M118 88L160 58L202 88H118Z"
        className="fill-indigo-700 dark:fill-indigo-600"
      />

      {/* Clock / Crest on Center Gable */}
      <circle
        cx="160"
        cy="78"
        r="7"
        className="fill-indigo-50 dark:fill-slate-800 stroke-indigo-300 dark:stroke-indigo-400"
        strokeWidth="1.5"
      />
      <path
        d="M160 74.5V78L162.5 79.5"
        className="stroke-indigo-600 dark:stroke-indigo-300"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Windows Left Wing */}
      <rect x="96" y="128" width="16" height="18" rx="3" className="fill-sky-100 dark:fill-sky-950/70 stroke-sky-300 dark:stroke-sky-700" strokeWidth="1.2" />
      {/* Windows Right Wing */}
      <rect x="208" y="128" width="16" height="18" rx="3" className="fill-sky-100 dark:fill-sky-950/70 stroke-sky-300 dark:stroke-sky-700" strokeWidth="1.2" />

      {/* Upper Center Windows */}
      <rect x="139" y="100" width="16" height="16" rx="3" className="fill-sky-100 dark:fill-sky-950/70 stroke-sky-300 dark:stroke-sky-700" strokeWidth="1.2" />
      <rect x="165" y="100" width="16" height="16" rx="3" className="fill-sky-100 dark:fill-sky-950/70 stroke-sky-300 dark:stroke-sky-700" strokeWidth="1.2" />

      {/* Arched Entrance Door */}
      <path
        d="M148 168V142C148 135.373 153.373 130 160 130C166.627 130 172 135.373 172 142V168H148Z"
        className="fill-indigo-100 dark:fill-indigo-950/80 stroke-indigo-400 dark:stroke-indigo-600"
        strokeWidth="1.6"
      />

      {/* Verification Badge Overlay */}
      {variant === 'complete' ? (
        <g transform="translate(216, 86)">
          <circle cx="18" cy="18" r="18" className="fill-emerald-500" />
          <circle cx="18" cy="18" r="18" stroke="white" strokeWidth="2.5" />
          <path
            d="M11.5 18.5L16 23L25 13.5"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <g transform="translate(218, 90)">
          <rect
            x="0"
            y="0"
            width="32"
            height="32"
            rx="10"
            className="fill-indigo-600 dark:fill-indigo-500"
            stroke="white"
            strokeWidth="2.5"
          />
          <path
            d="M10 16H22M16 10V22"
            stroke="white"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

const AVATAR_TONE_CLASSES: Record<Teacher['avatarTone'], string> = {
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-800/70',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/70',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/70',
};

export function getTeacherInitials(name: string): string {
  const cleaned = name.replace(/[.]/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TeacherAvatar({
  name,
  tone,
  size = 'md',
}: {
  name: string;
  tone: Teacher['avatarTone'];
  size?: 'sm' | 'md';
}) {
  const sizeClass = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-xs';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg border font-semibold shrink-0 select-none ${sizeClass} ${AVATAR_TONE_CLASSES[tone]}`}
      aria-hidden="true"
    >
      {getTeacherInitials(name)}
    </span>
  );
}

export function PlacementTag({ placementType }: { placementType: PlacementType }) {
  if (!placementType) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
        Not marked
      </span>
    );
  }
  if (placementType === 'Rejoining') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80 whitespace-nowrap">
        Rejoining
      </span>
    );
  }
  if (placementType === 'Transfer') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80 whitespace-nowrap">
        Transfer
      </span>
    );
  }
  if (placementType === 'Working') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80 whitespace-nowrap">
        Working
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/80 whitespace-nowrap">
      {placementType.split(' ')[0]}
    </span>
  );
}
