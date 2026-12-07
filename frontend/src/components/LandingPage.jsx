import React, { useState } from 'react';
import {
  Satellite,
  Cpu,
  ClipboardCheck,
  ShieldCheck,
  ArrowRight,
  MapPin,
  Clock,
  Users,
  MessageSquare,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { BeforeAfterVisual } from './BeforeAfterVisual';

const PHASES = [
  {
    id: 1,
    title: 'Phase 1: Eastern Mau (Active Pilot)',
    subtitle:
      '25 km² active Sentinel-2 & Sentinel-1 monitoring, Njoro River Basin patrol integration, and Africa’s Talking SMS dispatch.',
    icon: MapPin,
    cx: 138,
    cy: 152,
    tag: 'Phase 1: Eastern Mau',
  },
  {
    id: 2,
    title: 'Phase 2: Mt. Kenya & Aberdare Ranges',
    subtitle:
      'Expanding U-Net domain calibration to bamboo and montane closed-canopy zones across central water towers.',
    icon: Clock,
    cx: 274,
    cy: 98,
    tag: 'Phase 2: Mt. Kenya & Aberdare',
  },
  {
    id: 3,
    title: 'Phase 3: Nationwide Community Forest Associations (CFAs)',
    subtitle:
      'Open alert feeds and mobile ground-verification workflows for community scouts and county conservation officers.',
    icon: Users,
    cx: 266,
    cy: 214,
    tag: 'Phase 3: Nationwide CFAs',
  },
];

export function LandingPage({ onExploreDemo, onOpenLogin }) {
  const [activePhase, setActivePhase] = useState(1);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-mau-deep">
              How It Works
            </a>
            <a href="#scaling" className="transition hover:text-mau-deep">
              Coverage &amp; Scaling
            </a>
            <a href="#responsible-ai" className="transition hover:text-mau-deep">
              Responsible AI
            </a>
          </nav>
          <button
            onClick={onOpenLogin}
            className="inline-flex items-center gap-2 rounded-lg bg-mau-deep px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
          >
            <ShieldCheck className="h-4 w-4" />
            Ranger / Officer Login
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-mau-emerald ring-1 ring-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Eastern Mau Forest • Active Pilot
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Early Satellite Intelligence for Kenya&apos;s Water Towers
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              MauWatch combines 4 satellite layers (Sentinel-2, Sentinel-1 radar, GFW, and Hansen) with AI
              change detection to alert local rangers via SMS—and deliver Dec 31, 2020 EUDR deforestation-free
              audit reports for conservation NGOs and Kenyan exporters.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                onClick={onExploreDemo}
                className="inline-flex items-center gap-2 rounded-xl bg-mau-deep px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
              >
                Explore Live Demo Map
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-mau-deep hover:text-mau-deep"
              >
                <MessageSquare className="h-4 w-4 text-mau-emerald" />
                Log In via SMS OTP
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <BeforeAfterVisual />
          </div>
        </div>
      </section>

      {/* How MauWatch Works */}
      <section id="how-it-works" className="border-t border-slate-100 bg-mau-surface py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How MauWatch Works
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              From orbital pass to ground truth in three transparent steps designed for low-bandwidth forest
              stations.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <Satellite className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">1. 4-Sensor Satellite Scan</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Free 10 m Sentinel-2 optical photos, cloud-piercing Sentinel-1 radar, GFW, and Hansen
                compare 2020–2026 baselines across the Mau Forest Complex.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">2. AI Alert &amp; Station Dispatch</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                When satellites agree trees disappeared, station coordinators dispatch verified sector rangers
                via Africa&apos;s Talking SMS with exact GPS directions.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">3. Ranger Proof &amp; NGO EUDR Reports</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Free CFA rangers verify what happened on the ground, while Conservation &amp; Agroforestry NGOs
                pay for verified EUDR audit reports for buffer-zone farms.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Protecting 12 Major Rivers & Scaling Nationwide */}
      <section id="scaling" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Protecting 12 Major Rivers &amp; Scaling Nationwide
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                The Mau Forest Complex is Kenya&apos;s largest closed-canopy water tower, feeding 12 major
                rivers including the Njoro and Mara. MauWatch scales from a focused pilot to all major
                highland catchments.
              </p>

              <div className="mt-6 space-y-3">
                {PHASES.map((phase) => {
                  const Icon = phase.icon;
                  const isActive = activePhase === phase.id;
                  return (
                    <button
                      key={phase.id}
                      type="button"
                      onClick={() => setActivePhase(phase.id)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        isActive
                          ? 'border-mau-emerald bg-emerald-50/70 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isActive ? 'text-mau-deep' : 'text-slate-400'
                          }`}
                        />
                        <div>
                          <div className="text-sm font-bold text-slate-900">{phase.title}</div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{phase.subtitle}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">Kenya Water Towers Expansion Map</span>
                  <span className="font-medium text-slate-500">3-Phase Rollout</span>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                  <svg viewBox="0 0 400 280" className="h-64 w-full">
                    {/* Grid lines */}
                    <g stroke="#e2e8f0" strokeWidth="1">
                      <line x1="0" y1="70" x2="400" y2="70" />
                      <line x1="0" y1="140" x2="400" y2="140" />
                      <line x1="0" y1="210" x2="400" y2="210" />
                      <line x1="100" y1="0" x2="100" y2="280" />
                      <line x1="200" y1="0" x2="200" y2="280" />
                      <line x1="300" y1="0" x2="300" y2="280" />
                    </g>

                    {/* Catchment basin zone */}
                    <ellipse
                      cx="210"
                      cy="145"
                      rx="115"
                      ry="82"
                      fill="#e2ece6"
                      stroke="#cbd5e1"
                      strokeWidth="1.2"
                    />

                    {/* River flow lines */}
                    <path
                      d="M138,152 L98,255"
                      stroke="#15803d"
                      strokeWidth="1.8"
                      strokeDasharray="4 4"
                    />
                    <path
                      d="M138,152 L175,255"
                      stroke="#15803d"
                      strokeWidth="1.8"
                      strokeDasharray="4 4"
                    />
                    <text x="64" y="266" className="fill-slate-500 text-[9px] font-medium">
                      Mara River Basin
                    </text>
                    <text x="164" y="266" className="fill-slate-500 text-[9px] font-medium">
                      Njoro River
                    </text>

                    {/* Phase nodes */}
                    {PHASES.map((phase) => {
                      const isActive = activePhase === phase.id;
                      return (
                        <g
                          key={phase.id}
                          onClick={() => setActivePhase(phase.id)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={phase.cx}
                            cy={phase.cy}
                            r={isActive ? 16 : 12}
                            fill={isActive ? '#dcfce7' : '#ffffff'}
                            stroke={isActive ? '#14532d' : '#64748b'}
                            strokeWidth={isActive ? 2 : 1.5}
                            strokeDasharray={phase.id === 1 ? undefined : '3 2'}
                          />
                          <circle
                            cx={phase.cx}
                            cy={phase.cy}
                            r={4.5}
                            fill={isActive ? '#15803d' : '#94a3b8'}
                          />
                          <g transform={`translate(${phase.cx - 56}, ${phase.cy - 36})`}>
                            <rect
                              width="116"
                              height="20"
                              rx="6"
                              fill={isActive ? '#14532d' : '#ffffff'}
                              stroke={isActive ? '#14532d' : '#cbd5e1'}
                            />
                            <text
                              x="58"
                              y="13"
                              textAnchor="middle"
                              className={`text-[9px] font-semibold ${
                                isActive ? 'fill-white' : 'fill-slate-700'
                              }`}
                            >
                              {phase.tag}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Responsible AI Guardrail Banner */}
          <div
            id="responsible-ai"
            className="mt-14 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-7"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-mau-deep shadow-sm ring-1 ring-emerald-200">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Responsible AI &amp; Human Verification Guardrail
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">
                  Satellite alerts identify <strong>possible</strong> tree-cover loss to guide human
                  verification—never automated blame. Every flagged polygon remains provisional until a trained
                  field ranger confirms ground truth on site.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>MauWatch • Sentinel-2, Sentinel-1 SAR &amp; Africa&apos;s Talking Conservation Pilot</span>
          <span>Eastern Mau Forest, Kenya</span>
        </div>
      </footer>
    </div>
  );
}
