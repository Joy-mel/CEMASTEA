import React, { useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Rectangle,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import {
  ShieldCheck,
  AlertTriangle,
  Download,
  FileText,
  Smartphone,
  Monitor,
  LogOut,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const PIN_ICON = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#14532d;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function PlotMapPicker({ center, onPickCoords }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 13);
  }, [map, center]);

  useMapEvents({
    click(e) {
      onPickCoords(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });
  return null;
}

export function NgoWorkspace({
  user,
  apiBase,
  alerts,
  onSwitchRole,
  onBackToLanding,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('check'); // 'check' | 'reports' | 'subscription'
  const [farmName, setFarmName] = useState('Njoro Coffee Co-op Plot 12');
  const [latInput, setLatInput] = useState('-0.4620');
  const [lngInput, setLngInput] = useState('35.9210');
  const [areaHa, setAreaHa] = useState('1.8');
  const [checking, setChecking] = useState(false);

  const [plots, setPlots] = useState([
    {
      plot_id: 'EUDR-001',
      farm_name: 'Njoro Coffee Co-op Plot 12',
      lat: -0.462,
      lng: 35.921,
      area_ha: 1.8,
      verdict: 'deforestation_free',
      hansen_post_2020_loss: 0,
      recent_canopy_loss: 0,
      ranger_verified_note: 'No post-2020 tree loss detected; outside protected boundary.',
      checked_at: '2026-12-07',
    },
    {
      plot_id: 'EUDR-002',
      farm_name: 'Molo Timber Woodlot B4',
      lat: -0.4715,
      lng: 35.8991,
      area_ha: 2.4,
      verdict: 'risk_flagged',
      hansen_post_2020_loss: 1,
      recent_canopy_loss: 1,
      ranger_verified_note: 'Overlaps Mau loss cluster; pending field ranger verification.',
      checked_at: '2026-12-07',
    },
  ]);

  const [latestResult, setLatestResult] = useState(plots[0]);
  const [subscription, setSubscription] = useState({
    plan_name: 'Conservation NGO Tier',
    annual_price_kes: 40000,
    reports_quota: 50,
    reports_used: 2,
    coverage_km2: 250,
    status: 'Active',
  });

  useEffect(() => {
    if (!apiBase) return;
    let active = true;
    async function loadNgoData() {
      try {
        const [plotsRes, subRes] = await Promise.all([
          fetch(`${apiBase}/api/eudr/plots`),
          fetch(`${apiBase}/api/subscription`),
        ]);
        if (!active) return;
        if (plotsRes.ok) {
          const list = await plotsRes.json();
          if (list.length) {
            setPlots(list);
            setLatestResult(list[0]);
          }
        }
        if (subRes.ok) {
          const subData = await subRes.json();
          if (subData.subscription) setSubscription(subData.subscription);
        }
      } catch {
        // Keep seeded demo fallback
      }
    }
    loadNgoData();
    return () => {
      active = false;
    };
  }, [apiBase]);

  const parsedLat = Number(latInput) || -0.462;
  const parsedLng = Number(lngInput) || 35.921;

  const handleRunCheck = async (e) => {
    e.preventDefault();
    setChecking(true);
    try {
      if (apiBase) {
        const res = await fetch(`${apiBase}/api/eudr/check-plot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            farm_name: farmName,
            lat: parsedLat,
            lng: parsedLng,
            area_ha: Number(areaHa) || 1.8,
            checked_by_user_id: user?.user_id || 'NGO-02',
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setLatestResult(data.plot);
          setPlots((prev) => [data.plot, ...prev]);
          if (data.subscription) setSubscription(data.subscription);
          return;
        }
      }

      // Offline fallback check against loaded Mau polygons
      const nearby = alerts.find((a) => {
        const dLat = Math.abs(a.properties.centroid_lat - parsedLat);
        const dLng = Math.abs(a.properties.centroid_lng - parsedLng);
        return dLat < 0.005 && dLng < 0.005 && a.properties.status !== 'false_alarm';
      });
      const fallbackPlot = {
        plot_id: `EUDR-00${plots.length + 1}`,
        farm_name: farmName,
        lat: parsedLat,
        lng: parsedLng,
        area_ha: Number(areaHa) || 1.8,
        verdict: nearby ? 'risk_flagged' : 'deforestation_free',
        hansen_post_2020_loss: nearby ? 1 : 0,
        recent_canopy_loss: nearby ? 1 : 0,
        ranger_verified_note: nearby
          ? `Near alert #${nearby.properties.polygon_id} (${nearby.properties.sector_name}).`
          : 'Zero post-2020 loss detected near Mau boundary.',
        checked_at: new Date().toISOString().slice(0, 10),
      };
      setLatestResult(fallbackPlot);
      setPlots((prev) => [fallbackPlot, ...prev]);
      setSubscription((s) => ({ ...s, reports_used: s.reports_used + 1 }));
    } finally {
      setChecking(false);
    }
  };

  const handleUpgradePlan = async (planKey, planObj) => {
    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/api/subscription/upgrade`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_key: planKey }),
        });
        if (res.ok) {
          const updated = await res.json();
          setSubscription(updated);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    setSubscription((s) => ({ ...s, ...planObj }));
  };

  const handleExportEudr = (fmt) => {
    if (apiBase) {
      window.open(`${apiBase}/api/reports/export?kind=eudr&fmt=${fmt}`, '_blank');
      return;
    }
    const headers = ['Plot ID', 'Farm / Co-op', 'Lat', 'Lng', 'Verdict', 'Evidence'];
    const rows = plots.map((p) => [
      p.plot_id,
      p.farm_name,
      p.lat,
      p.lng,
      p.verdict,
      `"${p.ranger_verified_note}"`,
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mauwatch_eudr_audit.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const quotaPct = Math.min(
    100,
    Math.round((subscription.reports_used / Math.max(1, subscription.reports_quota)) * 100)
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top NGO Navigation Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="rounded-lg p-0.5 transition hover:bg-slate-50"
          >
            <BrandLogo compact />
          </button>

          <nav className="flex items-center gap-1 sm:gap-3">
            {[
              { id: 'check', label: 'Check a Farm (EUDR)' },
              { id: 'reports', label: `Audit Reports (${plots.length})` },
              { id: 'subscription', label: 'Subscription & Plan' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 px-2.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  activeTab === tab.id
                    ? 'border-mau-deep text-mau-deep'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchRole('ranger')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Smartphone className="h-3.5 w-3.5 text-mau-emerald" />
            <span className="hidden sm:inline">Ranger</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('coordinator')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Monitor className="h-3.5 w-3.5 text-mau-emerald" />
            <span className="hidden sm:inline">Coordinator</span>
          </button>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs md:flex">
            <span className="h-2 w-2 rounded-full bg-mau-emerald" />
            <span className="font-semibold text-slate-800">{user?.name || 'Amina K.'}</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500">{user?.user_id || 'NGO-02'}</span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* TAB 1: CHECK A FARM (EUDR) */}
      {activeTab === 'check' && (
        <main className="mx-auto grid max-w-6xl gap-6 p-4 sm:p-6 lg:grid-cols-12">
          {/* Left 7 cols: Map + Coordinate Form + Verdict */}
          <div className="space-y-4 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="relative h-72 w-full">
                <MapContainer center={[parsedLat, parsedLng]} zoom={13} className="h-full w-full">
                  <TileLayer
                    attribution="Imagery &copy; Esri"
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  />
                  <Rectangle
                    bounds={[
                      [-0.75, 35.4],
                      [-0.25, 36.05],
                    ]}
                    pathOptions={{ color: '#facc15', weight: 2, dashArray: '6 6', fillOpacity: 0.03 }}
                  />
                  <Marker position={[parsedLat, parsedLng]} icon={PIN_ICON}>
                    <Popup>{farmName}</Popup>
                  </Marker>
                  <PlotMapPicker
                    center={[parsedLat, parsedLng]}
                    onPickCoords={(lat, lng) => {
                      setLatInput(String(lat));
                      setLngInput(String(lng));
                    }}
                  />
                </MapContainer>
                <div className="pointer-events-none absolute left-14 top-3 z-[420] rounded-lg bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow">
                  Click anywhere on the map to set farm GPS coordinates
                </div>
              </div>

              <form onSubmit={handleRunCheck} className="border-t border-slate-200 p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-slate-500">Quick demo presets:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFarmName('Njoro Coffee Co-op Plot 12');
                      setLatInput('-0.4620');
                      setLngInput('35.9210');
                    }}
                    className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-mau-deep ring-1 ring-emerald-200"
                  >
                    Clean Buffer Farm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFarmName('Molo Buffer Woodlot B4');
                      setLatInput('-0.47153');
                      setLngInput('35.89908');
                    }}
                    className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200"
                  >
                    Encroached Plot Sample
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-600">
                      Farm / Co-op Name
                    </label>
                    <input
                      type="text"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium outline-none focus:border-mau-deep"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600">Latitude</label>
                    <input
                      type="text"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:border-mau-deep"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600">Longitude</label>
                    <input
                      type="text"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:border-mau-deep"
                    />
                  </div>
                  <div className="flex items-end sm:col-span-3">
                    <button
                      type="submit"
                      disabled={checking}
                      className="w-full rounded-xl bg-mau-deep px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-mau-emerald disabled:opacity-50"
                    >
                      {checking ? 'Checking...' : 'Run Post-2020 Check'}
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Verdict Result Banner */}
            {latestResult && (
              <div
                className={`rounded-2xl border p-5 shadow-sm ${
                  latestResult.verdict === 'deforestation_free'
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-red-200 bg-red-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {latestResult.verdict === 'deforestation_free' ? (
                      <ShieldCheck className="h-8 w-8 text-mau-emerald" />
                    ) : (
                      <AlertTriangle className="h-8 w-8 text-red-600" />
                    )}
                    <div>
                      <div className="text-base font-extrabold text-slate-900">
                        {latestResult.verdict === 'deforestation_free'
                          ? 'DEFORESTATION-FREE (Since Dec 31, 2020)'
                          : 'RISK FLAGGED — Post-2020 Forest Loss Detected'}
                      </div>
                      <div className="text-xs text-slate-600">
                        {latestResult.farm_name} • {latestResult.lat}, {latestResult.lng}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportEudr('html')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-mau-deep" />
                    Download EUDR Audit Report
                  </button>
                </div>

                <div className="mt-4 grid gap-2 border-t border-slate-200/70 pt-3 text-xs sm:grid-cols-3">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-mau-emerald" />
                    <span>
                      2021–2025 Hansen:{' '}
                      <strong>{latestResult.hansen_post_2020_loss ? 'Loss Found' : 'None'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-mau-emerald" />
                    <span>
                      2023–2026 Canopy:{' '}
                      <strong>{latestResult.recent_canopy_loss ? 'Flagged' : 'Clear'}</strong>
                    </span>
                  </div>
                  <div className="text-slate-600">{latestResult.ranger_verified_note}</div>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 cols: Subscription & Quota Card */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900">Subscription &amp; Quota</h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-mau-emerald">
                  {subscription.status}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-xs font-bold text-slate-900">
                  {subscription.plan_name} — KSh {subscription.annual_price_kes.toLocaleString()}/yr
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Covered Zone: Eastern Mau Buffer ({subscription.coverage_km2.toLocaleString()} km²)
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Audit Reports Used</span>
                  <span>
                    {subscription.reports_used} / {subscription.reports_quota}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-mau-deep transition-all"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('subscription')}
                className="mt-4 w-full rounded-xl border border-mau-deep py-2 text-xs font-bold text-mau-deep hover:bg-emerald-50"
              >
                Manage Plan &amp; Exporter Packs
              </button>
            </div>
          </aside>
        </main>
      )}

      {/* TAB 2: EUDR AUDIT REPORTS */}
      {activeTab === 'reports' && (
        <main className="mx-auto max-w-6xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">EUDR Compliance Audit Reports</h1>
              <p className="text-sm text-slate-500">
                Verified farm checks ready for agroforestry donor audits and European export Due Diligence Statements.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleExportEudr('html')}
                className="inline-flex items-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-bold text-white hover:bg-mau-emerald"
              >
                <FileText className="h-4 w-4" />
                Printable EUDR Certificate
              </button>
              <button
                type="button"
                onClick={() => handleExportEudr('csv')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Plot ID</th>
                  <th className="px-4 py-3 font-bold">Farm / Cooperative</th>
                  <th className="px-4 py-3 font-bold">GPS Coordinates</th>
                  <th className="px-4 py-3 font-bold">EUDR Verdict</th>
                  <th className="px-4 py-3 font-bold">Evidence</th>
                  <th className="px-4 py-3 font-bold">Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plots.map((p) => (
                  <tr key={p.plot_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{p.plot_id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{p.farm_name}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {p.lat}, {p.lng}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.verdict === 'deforestation_free'
                            ? 'bg-emerald-50 text-mau-emerald'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {p.verdict === 'deforestation_free' ? 'Deforestation-Free' : 'Risk Flagged'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.ranger_verified_note}</td>
                    <td className="px-4 py-3 text-slate-500">{p.checked_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      )}

      {/* TAB 3: SUBSCRIPTION & COVERAGE PLANS */}
      {activeTab === 'subscription' && (
        <main className="mx-auto max-w-5xl p-4 sm:p-6">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-mau-deep" />
            <h1 className="text-2xl font-extrabold text-slate-900">NGO Subscription &amp; Coverage Plans</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Active organization: <strong>{user?.station_or_org || 'WWF-Kenya / Mau Agroforestry'}</strong> •{' '}
            Quota used: <strong>{subscription.reports_used} / {subscription.reports_quota} reports</strong>
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {[
              {
                key: 'conservation_ngo',
                plan_name: 'Conservation NGO Tier',
                annual_price_kes: 40000,
                reports_quota: 50,
                coverage_km2: 250,
                desc: 'Ideal for Year-1 water tower buffer monitoring and donor verification.',
              },
              {
                key: 'exporter_pack',
                plan_name: 'NGO + Exporter Pack',
                annual_price_kes: 65000,
                reports_quota: 100,
                coverage_km2: 4011,
                desc: 'Adds EUDR compliance audit certificates for coffee & timber cooperatives.',
              },
              {
                key: 'multi_block',
                plan_name: 'Multi-Block NGO Tier',
                annual_price_kes: 120000,
                reports_quota: 200,
                coverage_km2: 4011,
                desc: 'Full Mau Complex coverage + Mt. Kenya & Aberdare expansion support.',
              },
            ].map((tier) => {
              const isCurrent = subscription.plan_name === tier.plan_name;
              return (
                <div
                  key={tier.key}
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${
                    isCurrent ? 'border-mau-deep bg-emerald-50/40 ring-1 ring-mau-deep' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-slate-900">{tier.plan_name}</h3>
                      {isCurrent && (
                        <span className="rounded-full bg-mau-deep px-2 py-0.5 text-[10px] font-bold text-white">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-mau-deep">
                      KSh {tier.annual_price_kes.toLocaleString()}
                      <span className="text-xs font-medium text-slate-500"> / year</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{tier.desc}</p>
                    <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                      <li>• <strong>{tier.reports_quota}</strong> EUDR audit reports / year</li>
                      <li>• <strong>{tier.coverage_km2.toLocaleString()} km²</strong> monitored coverage</li>
                      <li>• Unlimited free CFA ranger SMS verifications</li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => handleUpgradePlan(tier.key, tier)}
                    className="mt-5 w-full rounded-xl bg-mau-deep py-2.5 text-xs font-bold text-white transition hover:bg-mau-emerald disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {isCurrent ? 'Current Plan' : 'Select Plan'}
                  </button>
                </div>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}
