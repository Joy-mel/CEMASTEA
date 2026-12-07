import React, { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

/**
 * Interactive Before/After satellite canopy preview card used on the Landing Page.
 * Renders crisp local SVG forest/clearing scenes so the demo works reliably even offline.
 */
export function BeforeAfterVisual() {
  const containerRef = useRef(null);
  const [splitPct, setSplitPct] = useState(52);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(12, Math.min(88, pct)));
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-200/60">
      <div className="mb-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <span className="h-2 w-2 rounded-full bg-mau-emerald" />
          Eastern Mau Sector • #MAU-01
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-700 ring-1 ring-amber-200">
          89% AI Confidence
        </span>
      </div>

      <div
        ref={containerRef}
        onPointerDown={(e) => {
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
        className="relative h-64 w-full cursor-ew-resize select-none overflow-hidden rounded-xl border border-slate-200 bg-emerald-950 touch-none"
      >
        {/* AFTER layer (2026) - shows forest clearing scar */}
        <svg viewBox="0 0 600 320" className="absolute inset-0 h-full w-full object-cover" preserveAspectRatio="none">
          <defs>
            <linearGradient id="afterSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a2f" />
              <stop offset="100%" stopColor="#143322" />
            </linearGradient>
            <radialGradient id="clearingSoil" cx="55%" cy="56%" r="36%">
              <stop offset="0%" stopColor="#9a5b32" />
              <stop offset="58%" stopColor="#7c4b2b" />
              <stop offset="100%" stopColor="#264d32" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="600" height="320" fill="url(#afterSky)" />
          {/* Dense canopy texture clusters */}
          <g fill="#1b4d2e" opacity="0.88">
            <circle cx="70" cy="70" r="55" /><circle cx="150" cy="50" r="65" /><circle cx="240" cy="80" r="55" />
            <circle cx="340" cy="55" r="70" /><circle cx="450" cy="70" r="65" /><circle cx="545" cy="85" r="60" />
            <circle cx="95" cy="255" r="75" /><circle cx="205" cy="270" r="68" /><circle cx="495" cy="255" r="75" />
            <circle cx="565" cy="200" r="65" /><circle cx="45" cy="180" r="60" />
          </g>
          <g fill="#23643b" opacity="0.72">
            <circle cx="120" cy="110" r="42" /><circle cx="215" cy="115" r="38" /><circle cx="420" cy="120" r="48" />
            <circle cx="515" cy="150" r="46" /><circle cx="155" cy="235" r="48" /><circle cx="435" cy="245" r="45" />
          </g>
          {/* Cleared patch */}
          <ellipse cx="335" cy="182" rx="145" ry="72" fill="url(#clearingSoil)" />
          <path
            d="M245,165 L322,142 L408,162 L416,204 L344,225 L258,210 Z"
            fill="#8d5634"
            opacity="0.82"
          />
          {/* Access tracks & felled logs */}
          <path d="M262,186 Q315,172 390,190" stroke="#b97a52" strokeWidth="3" fill="none" opacity="0.8" />
          <path d="M312,150 Q332,182 325,216" stroke="#b97a52" strokeWidth="2.5" fill="none" opacity="0.7" />
          {/* Flagged AI detection outline */}
          <polygon
            points="250,164 326,144 402,163 408,202 342,222 260,208"
            fill="rgba(220,38,38,0.18)"
            stroke="#ef4444"
            strokeWidth="2.2"
            strokeDasharray="6 4"
          />
        </svg>

        {/* BEFORE layer (2023) - clipped to left of divider */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <svg viewBox="0 0 600 320" className="h-full w-full object-cover" preserveAspectRatio="none">
            <rect width="600" height="320" fill="#133d24" />
            <g fill="#195230">
              <circle cx="70" cy="70" r="60" /><circle cx="155" cy="60" r="68" /><circle cx="245" cy="85" r="64" />
              <circle cx="335" cy="75" r="72" /><circle cx="435" cy="75" r="68" /><circle cx="535" cy="85" r="65" />
              <circle cx="95" cy="175" r="72" /><circle cx="195" cy="175" r="74" /><circle cx="305" cy="175" r="82" />
              <circle cx="410" cy="180" r="75" /><circle cx="520" cy="180" r="72" />
              <circle cx="85" cy="265" r="70" /><circle cx="195" cy="268" r="72" /><circle cx="315" cy="270" r="75" />
              <circle cx="435" cy="265" r="72" /><circle cx="535" cy="265" r="70" />
            </g>
            <g fill="#226f41" opacity="0.7">
              <circle cx="120" cy="115" r="44" /><circle cx="265" cy="145" r="48" /><circle cx="345" cy="185" r="52" />
              <circle cx="285" cy="215" r="42" /><circle cx="395" cy="145" r="46" /><circle cx="185" cy="220" r="44" />
            </g>
            <g fill="#2d8650" opacity="0.45">
              <circle cx="315" cy="160" r="28" /><circle cx="240" cy="185" r="30" /><circle cx="375" cy="205" r="28" />
            </g>
          </svg>
        </div>

        {/* Date badges */}
        <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          Before • 2023
        </span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-red-600/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
          After • 2026
        </span>

        {/* Divider line & handle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-mau-deep shadow-md">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono text-[11px] text-slate-600">
          -0.4832° S, 35.9145° E • 2.4 ha flagged
        </span>
        <span>Drag slider to inspect canopy change</span>
      </div>
    </div>
  );
}
