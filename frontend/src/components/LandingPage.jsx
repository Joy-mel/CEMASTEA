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
  Compass,
  FileCheck2,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { BeforeAfterVisual } from './BeforeAfterVisual';

const PHASES = [
  {
    id: 1,
    title: 'Phase 1: Eastern Mau (Active Pilot)',
    subtitle:
      '25 km² active pilot inside the 65,000+ ha reserve, Njoro River Basin patrol integration, and Africa’s Talking SMS dispatch.',
    icon: MapPin,
    cx: 138,
    cy: 152,
    tag: 'Phase 1: Eastern Mau',
  },
  {
    id: 2,
    title: 'Phase 2: Mt. Kenya & Aberdare Ranges',
    subtitle:
      'Expanding model calibration to bamboo and montane closed-canopy zones across Kenya’s central water towers.',
    icon: Clock,
    cx: 274,
    cy: 98,
    tag: 'Phase 2: Mt. Kenya & Aberdare',
  },
  {
    id: 3,
    title: 'Phase 3: Nationwide Community Forest Associations (CFAs)',
    subtitle:
      'Open alert feeds and mobile verification workflows for community scouts, county officers, and EUDR exporters.',
    icon: Users,
    cx: 266,
    cy: 214,
    tag: 'Phase 3: Nationwide CFAs',
  },
];

const TEAM = [
  {
    initials: 'V',
    name: 'Violet',
    role: 'Engineering, Backend Pipeline & ML Lead',
  },
  {
    initials: 'JM',
    name: 'Joy Melvine',
    role: 'Geospatial Data, Frontend Design & ML',
  },
  {
    initials: 'MT',
    name: 'Michelle Tullah',
    role: 'Research & EUDR Compliance Lead',
  },
  {
    initials: 'EO',
    name: 'Esther Oyoo',
    role: 'Business Analyst & Market Strategy',
  },
];

export function LandingPage({ onExploreDemo, onOpenLogin }) {
  const [activePhase, setActivePhase] = useState(1);
  const [showMethodology, setShowMethodology] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#problem" className="transition hover:text-mau-deep">
              The Problem
            </a>
            <a href="#how-it-works" className="transition hover:text-mau-deep">
              How It Works
            </a>
            <a href="#who-its-for" className="transition hover:text-mau-deep">
              Who It&apos;s For
            </a>
            <a href="#scaling" className="transition hover:text-mau-deep">
              Roadmap
            </a>
            <a href="#team" className="transition hover:text-mau-deep">
              Team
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
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 lg:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-mau-emerald ring-1 ring-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Eastern Mau Forest • Active Pilot
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
              Guard the canopy. Prove deforestation-free land.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              MauWatch combines 10 m satellite change checks with Africa&apos;s Talking SMS alerts so
              Eastern Mau rangers can stop illegal clearing early and NGOs can generate ground-verified
              EUDR audit reports.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                onClick={onExploreDemo}
                className="inline-flex items-center gap-2 rounded-xl bg-mau-deep px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
              >
                Explore Live Map
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-mau-deep hover:text-mau-deep"
              >
                <MessageSquare className="h-4 w-4 text-mau-emerald" />
                Ranger SMS Login
              </button>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Free for rangers &amp; CFAs. Satellite flags guide field checks—every alert is verified on the ground.
            </p>
          </div>

          <div className="lg:col-span-6">
            <BeforeAfterVisual />
          </div>
        </div>
      </section>

      {/* Deep Forest-Green Problem Banner */}
      <section id="problem" className="bg-mau-deep py-14 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
              The Problem
            </div>
            <div className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
              10,570 ha
            </div>
            <p className="mt-2 text-sm leading-relaxed text-emerald-100">
              of Mau Forest cover lost between 2001 and 2020.
            </p>
            <p className="mt-2 text-xs text-emerald-200/80">Source: TEEB AgriFood Mau Study</p>
          </div>

          <div className="border-t border-emerald-700/70 pt-6 lg:col-span-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Foot patrols can&apos;t cover 65,000 hectares—and raw satellite maps aren&apos;t proof.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100 sm:text-base">
              Illegal clearing in Eastern Mau often goes unnoticed until water catchments feeding 12
              major rivers are damaged. Meanwhile, 55% of Kenya&apos;s coffee (€215M/year across
              800,000 farming households) exports to the EU—where shipments without ground-verified
              proof of zero post-December 2020 deforestation face border rejection starting December 30,
              2026.
            </p>
            <div className="mt-5 border-t border-emerald-700/70 pt-4">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                Built for Two Sides of the Forest
              </div>
              <p className="mt-1 text-xs leading-relaxed text-emerald-100 sm:text-sm">
                Frontline CFA rangers and station coordinators protecting Eastern Mau (free), plus
                conservation NGOs and exporters proving EUDR deforestation-free land (subscription &amp;
                audit reports).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How MauWatch Works */}
      <section id="how-it-works" className="bg-mau-surface py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How MauWatch Works
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
              From orbital pass to ground truth in three transparent steps designed for low-bandwidth
              forest stations.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <Satellite className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">1. 4-Sensor Satellite Scan</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                10 m Sentinel-2 optical imagery (5-day revisit capability), cloud-piercing Sentinel-1
                radar, GFW, and Hansen GFC compare 2020–2026 baselines across Eastern Mau.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                2. AI Detection &amp; SMS Dispatch
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Our U-Net and multi-sensor consensus flag canopy loss polygons and route GPS
                coordinates to assigned rangers via Africa&apos;s Talking SMS.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-mau-emerald">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                3. Ranger Ground Verification
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Patrol rangers confirm the cause on site—illegal clearing, fire/natural loss, or false
                alarm—creating timestamped EUDR-ready audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Who It's For */}
      <section id="who-its-for" className="border-t border-slate-100 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Who It&apos;s For
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                <Compass className="h-5 w-5 text-mau-emerald" />
                For Rangers &amp; Station Officers
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Stop blind patrols across 65,000 hectares. Receive instant SMS coordinates, assign
                verified sector rangers, and log ground truth in seconds—free for local CFAs and forest
                stations.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                <FileCheck2 className="h-5 w-5 text-mau-emerald" />
                For NGOs &amp; Exporters (EUDR)
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Screen smallholder farm plots against our December 31, 2020 baseline and ranger
                confirmations, and download audit-ready EUDR reports (KSh 40,000/yr NGO tier or KSh
                5,000/report).
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center text-xs text-slate-700 sm:text-sm">
            <ShieldCheck className="h-4 w-4 shrink-0 text-mau-deep" />
            <span>
              <strong>Human-Verified Alerts:</strong> Satellite flags guide field checks—every alert is
              confirmed by a ranger on site, never automated blame.
            </span>
          </div>
        </div>
      </section>

      {/* Protecting 12 Major Rivers & Scaling Nationwide */}
      <section id="scaling" className="border-t border-slate-100 bg-mau-surface py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Protecting 12 Major Rivers &amp; Scaling Nationwide
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                The Mau Forest Complex is Kenya&apos;s largest closed-canopy water tower, feeding 12
                major rivers including the Njoro and Mara. MauWatch scales from a focused pilot to all
                major highland catchments.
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
                          ? 'border-mau-emerald bg-emerald-50/80 shadow-sm'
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
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {phase.subtitle}
                          </p>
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
                    <g stroke="#e2e8f0" strokeWidth="1">
                      <line x1="0" y1="70" x2="400" y2="70" />
                      <line x1="0" y1="140" x2="400" y2="140" />
                      <line x1="0" y1="210" x2="400" y2="210" />
                      <line x1="100" y1="0" x2="100" y2="280" />
                      <line x1="200" y1="0" x2="200" y2="280" />
                      <line x1="300" y1="0" x2="300" y2="280" />
                    </g>

                    <ellipse
                      cx="210"
                      cy="145"
                      rx="115"
                      ry="82"
                      fill="#e2ece6"
                      stroke="#cbd5e1"
                      strokeWidth="1.2"
                    />

                    <path d="M138,152 L98,255" stroke="#15803d" strokeWidth="1.8" strokeDasharray="4 4" />
                    <path d="M138,152 L175,255" stroke="#15803d" strokeWidth="1.8" strokeDasharray="4 4" />
                    <text x="64" y="266" className="fill-slate-500 text-[9px] font-medium">
                      Mara River Basin
                    </text>
                    <text x="164" y="266" className="fill-slate-500 text-[9px] font-medium">
                      Njoro River
                    </text>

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
        </div>
      </section>

      {/* The Team: Built in Nairobi */}
      <section id="team" className="border-t border-slate-100 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-mau-emerald">
            The Team
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Built in Nairobi.
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            CEMASTEA • kood/Garage48 Empowering Women Kenya Hackathon
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {TEAM.map((member) => (
              <div
                key={member.name}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-extrabold text-mau-deep ring-1 ring-emerald-200">
                  {member.initials}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{member.name}</div>
                  <div className="text-xs text-slate-500">{member.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>MauWatch • Eastern Mau Forest Conservation &amp; EUDR Pilot</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onExploreDemo}
              className="font-semibold text-slate-700 hover:text-mau-deep"
            >
              Live Map
            </button>
            <button
              type="button"
              onClick={() => setShowMethodology(true)}
              className="font-semibold text-mau-deep underline hover:text-mau-emerald"
            >
              Technical Methodology
            </button>
          </div>
        </div>
      </footer>

      {/* Technical Methodology Modal */}
      {showMethodology && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Technical Methodology</h3>
              <button
                type="button"
                onClick={() => setShowMethodology(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
              <p>
                <strong className="text-slate-900">4-Sensor Pipeline:</strong> Combines 10 m
                Sentinel-2 optical composites (Jan–Mar 2023 vs. Jan–Mar 2026), custom dual-pol
                Sentinel-1 SAR radar, GFW Integrated Alerts, and Hansen GFC v1.13 (`lossyear &gt; 20`
                for post-Dec 31, 2020 EUDR screening).
              </p>
              <p>
                <strong className="text-slate-900">AI &amp; Consensus Validation:</strong> Uses a
                pre-trained U-Net ResNet-50 (`silentone0725/deforestation-monitor`) + `dNDVI` fused
                with 2-of-3 multi-sensor consensus across 61,161 post-2020 loss pixels in Mau.
              </p>
              <p>
                <strong className="text-slate-900">Persistence &amp; SMS:</strong> FastAPI + SQLite
                stores verified ranger rosters, Africa&apos;s Talking SMS dispatch logs, ground-truth
                confirmations, and NGO EUDR audit reports.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
