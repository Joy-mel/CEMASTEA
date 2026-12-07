import React from 'react';

export function BrandLogo({ subtitle = null, compact = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-mau-deep text-white shadow-sm">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" className="fill-emerald-500/20" />
          <path d="M12 7c-2.5 2-3.5 4.2-3.5 6.2a3.5 3.5 0 0 0 7 0C15.5 11.2 14.5 9 12 7Z" />
          <path d="M12 11v5" />
        </svg>
      </div>
      <div className="leading-tight">
        <span className={`font-bold tracking-tight text-slate-900 ${compact ? 'text-base' : 'text-lg'}`}>
          Mau<span className="text-mau-emerald">Watch</span>
        </span>
        {subtitle && (
          <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
