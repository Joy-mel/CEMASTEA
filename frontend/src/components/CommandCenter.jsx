import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Polygon,
  GeoJSON,
  Tooltip,
  Rectangle,
  useMap,
} from 'react-leaflet';
import {
  Calendar,
  ChevronDown,
  MessageSquare,
  CheckCircle2,
  Flame,
  XCircle,
  MoveHorizontal,
  Smartphone,
  LogOut,
  Info,
  Crosshair,
  Send,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { STUDY_SITES, STATUS_META } from '../data/sites';

function getFeatureColor(props) {
  if (props.status === 'confirmed_clearing') return '#16a34a';
  if (props.status === 'natural_fire') return '#f59e0b';
  if (props.status === 'false_alarm') return '#64748b';
  return props.confidence_score >= 0.85 ? '#dc2626' : '#d97706';
}

function formatCoords(lat, lng) {
  const latDir = lat < 0 ? 'S' : 'N';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

/** Keeps the "Before" comparison MapContainer locked in sync with the interactive "After" map. */
function MapController({ site, focusTarget, onSyncView }) {
  const map = useMap();

  useEffect(() => {
    const sync = () => {
      onSyncView(map.getCenter(), map.getZoom());
    };
    map.on('move zoom moveend zoomend', sync);
    sync();
    return () => {
      map.off('move zoom moveend zoomend', sync);
    };
  }, [map, onSyncView]);

  useEffect(() => {
    map.flyTo(site.center, site.zoom, { duration: 0.7 });
  }, [map, site]);

  useEffect(() => {
    if (focusTarget) {
      map.flyTo(focusTarget, 15, { duration: 0.6 });
    }
  }, [map, focusTarget]);

  return null;
}

function BeforeMapFollower({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, zoom, { animate: false });
    }
  }, [map, center, zoom]);
  return null;
}

export function CommandCenter({
  user,
  alerts,
  metrics,
  ndviLayer,
  hansenLayer,
  selectedId,
  onSelectAlert,
  onUpdateStatus,
  onDispatchSms,
  onSwitchToRanger,
  onBackToLanding,
  onLogout,
}) {
  const [siteKey, setSiteKey] = useState('kenya_mau');
  const [splitPct, setSplitPct] = useState(34);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [showAiAlerts, setShowAiAlerts] = useState(true);
  const [showNdvi, setShowNdvi] = useState(false);
  const [showHansen, setShowHansen] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [smsToast, setSmsToast] = useState(null);
  const [syncCenter, setSyncCenter] = useState(STUDY_SITES.kenya_mau.center);
  const [syncZoom, setSyncZoom] = useState(STUDY_SITES.kenya_mau.zoom);
  const [focusTarget, setFocusTarget] = useState(null);

  const mapWrapperRef = useRef(null);
  const activeSite = STUDY_SITES[siteKey];

  const selectedFeature = useMemo(() => {
    return alerts.find((f) => f.properties.polygon_id === selectedId) || alerts[0] || null;
  }, [alerts, selectedId]);

  const pendingCount = useMemo(
    () => alerts.filter((f) => f.properties.status === 'unverified').length,
    [alerts]
  );

  const totalFlaggedHa = useMemo(
    () =>
      alerts
        .filter((f) => f.properties.status !== 'false_alarm')
        .reduce((acc, f) => acc + f.properties.area_ha, 0)
        .toFixed(1),
    [alerts]
  );

  const handleSyncView = useMemo(
    () => (center, zoom) => {
      setSyncCenter([center.lat, center.lng]);
      setSyncZoom(zoom);
    },
    []
  );

  const updateSplitFromClientX = (clientX) => {
    if (!mapWrapperRef.current) return;
    const rect = mapWrapperRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, pct)));
  };

  const handleSendSms = () => {
    if (!selectedFeature) return;
    const { polygon_id, area_ha, centroid_lat, centroid_lng, catchment } = selectedFeature.properties;
    onDispatchSms(polygon_id);
    setSmsToast({
      id: polygon_id,
      to: user?.phone || '+254 712 884 210',
      text: `MauWatch ALERT #${polygon_id}: ${area_ha} ha possible clearing in ${catchment}. GPS: ${centroid_lat.toFixed(
        4
      )}, ${centroid_lng.toFixed(4)}. Open Field View to verify.`,
    });
  };

  const siteBounds = useMemo(() => {
    const [minLng, minLat, maxLng, maxLat] = activeSite.bbox;
    return [
      [minLat, minLng],
      [maxLat, maxLng],
    ];
  }, [activeSite]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Top Header Bar */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToLanding}
            className="rounded-lg p-0.5 transition hover:bg-slate-50"
            title="Return to Public Landing Page"
          >
            <BrandLogo compact />
          </button>

          {/* Study Site Selector */}
          <div className="relative">
            <select
              aria-label="Study site"
              value={siteKey}
              onChange={(e) => {
                setSiteKey(e.target.value);
                setFocusTarget(null);
              }}
              className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-8 text-xs font-semibold text-slate-800 outline-none transition hover:border-slate-300 focus:border-mau-deep"
            >
              {Object.values(STUDY_SITES).map((site) => (
                <option key={site.id} value={site.id}>
                  {site.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          </div>

          {/* Date Comparison Pill */}
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-mau-deep ring-1 ring-emerald-200">
            <Calendar className="h-3.5 w-3.5" />
            <span>{metrics?.date_window || 'Jan–Mar 2023 vs. Jan–Mar 2026'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowMethodology((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
          >
            <Info className="h-3.5 w-3.5 text-mau-emerald" />
            <span className="hidden sm:inline">Model &amp; Ethics</span>
          </button>

          {/* Demo Role Switcher */}
          <button
            type="button"
            onClick={onSwitchToRanger}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-mau-deep transition hover:bg-emerald-100"
            title="Preview Mobile Field Ranger View"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Field Ranger View</span>
          </button>

          {/* Officer Profile Badge */}
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs sm:flex">
            <span className="h-2 w-2 rounded-full bg-mau-emerald" />
            <span className="font-semibold text-slate-800">{user?.name || 'Wanjiku Kamau'}</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500">{user?.roleLabel || 'Station Coordinator'}</span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Methodology & Model Contract Banner (collapsible) */}
      {showMethodology && (
        <div className="border-b border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs text-slate-700">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-mau-deep">Model Contract:</strong> 10 m Sentinel-2 (2023 vs. 2026)
              + 2-of-3 consensus labels ({metrics?.consensus_rule || 'Hansen + GFW + Sentinel-1 SAR'}) •
              Mau Complex Total: <strong>{(metrics?.total_forest_ha || 412500).toLocaleString()} ha</strong> •
              Validation F1: <strong>{metrics?.model_f1_score || 0.84}</strong>. Alerts guide human
              verification—never automated blame.
            </div>
            <button
              type="button"
              onClick={() => setShowMethodology(false)}
              className="font-semibold text-mau-deep underline"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Main 70 / 30 Split Workspace */}
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* LEFT: Interactive Satellite Map Canvas (70%) */}
        <div
          ref={mapWrapperRef}
          onPointerMove={(e) => {
            if (draggingSplit) updateSplitFromClientX(e.clientX);
          }}
          onPointerUp={() => setDraggingSplit(false)}
          onPointerLeave={() => setDraggingSplit(false)}
          className="relative h-[58vh] w-full select-none overflow-hidden bg-emerald-950 lg:h-full lg:w-[70%]"
        >
          {/* Main Interactive Map ("AFTER" 2026 Layer + Polygons) */}
          <MapContainer
            center={activeSite.center}
            zoom={activeSite.zoom}
            className="h-full w-full"
            zoomControl={true}
          >
            <TileLayer
              attribution="Imagery &copy; Esri / Copernicus Sentinel-2"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />

            {/* Study area bounding box outline */}
            <Rectangle
              bounds={siteBounds}
              pathOptions={{
                color: '#86efac',
                weight: 1.5,
                dashArray: '6 6',
                fillOpacity: 0.02,
              }}
            />

            {/* Optional NDVI Vegetation Baseline Layer */}
            {showNdvi && ndviLayer && siteKey === 'kenya_mau' && (
              <GeoJSON
                key="ndvi-layer"
                data={ndviLayer}
                style={(feature) => ({
                  color: feature.properties.ndvi_mean < 0 ? '#f97316' : '#22c55e',
                  weight: 1.5,
                  dashArray: '4 4',
                  fillColor: feature.properties.ndvi_mean < 0 ? '#fb923c' : '#4ade80',
                  fillOpacity: feature.properties.ndvi_mean < 0 ? 0.3 : 0.12,
                })}
              />
            )}

            {/* Optional Hansen GFC Reference Layer */}
            {showHansen && hansenLayer && siteKey === 'kenya_mau' && (
              <GeoJSON
                key="hansen-layer"
                data={hansenLayer}
                style={{
                  color: '#facc15',
                  weight: 2.5,
                  fillColor: '#fde047',
                  fillOpacity: 0.22,
                }}
              />
            )}

            {/* AI CNN Loss Alert Polygons */}
            {showAiAlerts &&
              siteKey === 'kenya_mau' &&
              alerts.map((feature) => {
                const props = feature.properties;
                const color = getFeatureColor(props);
                const isSelected = selectedFeature?.properties.polygon_id === props.polygon_id;
                const latLngs = feature.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);

                return (
                  <Polygon
                    key={`${props.polygon_id}-${props.status}`}
                    positions={latLngs}
                    pathOptions={{
                      color,
                      weight: isSelected ? 3.5 : 2,
                      fillColor: color,
                      fillOpacity: isSelected ? 0.35 : 0.22,
                    }}
                    eventHandlers={{
                      click: () => onSelectAlert(props.polygon_id),
                    }}
                  >
                    <Tooltip
                      permanent
                      direction="right"
                      offset={[6, 0]}
                      className="mau-hotspot-tooltip"
                    >
                      <div
                        style={{ backgroundColor: color }}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-md ${
                          isSelected ? 'ring-2 ring-white' : ''
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        #{props.polygon_id}
                      </div>
                    </Tooltip>
                  </Polygon>
                );
              })}

            <MapController
              site={activeSite}
              focusTarget={focusTarget}
              onSyncView={handleSyncView}
            />
          </MapContainer>

          {/* Clipped "BEFORE" (Jan–Mar 2023) Comparison Map */}
          <div
            className="pointer-events-none absolute inset-0 z-[410]"
            style={{
              clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
              filter: 'saturate(1.22) contrast(1.04) hue-rotate(-5deg)',
            }}
          >
            <MapContainer
              center={syncCenter}
              zoom={syncZoom}
              zoomControl={false}
              attributionControl={false}
              dragging={false}
              scrollWheelZoom={false}
              doubleClickZoom={false}
              boxZoom={false}
              keyboard={false}
              className="h-full w-full"
            >
              <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" />
              {/* Healthy canopy mask tint over 2023 baseline so wipe visually contrasts intact cover */}
              <Rectangle
                bounds={[
                  [-0.505, 35.895],
                  [-0.47, 35.935],
                ]}
                pathOptions={{
                  stroke: false,
                  fillColor: '#15803d',
                  fillOpacity: 0.16,
                }}
              />
              <BeforeMapFollower center={syncCenter} zoom={syncZoom} />
            </MapContainer>
          </div>

          {/* Floating Before / After Labels */}
          <div className="pointer-events-none absolute left-14 top-3.5 z-[430] rounded-lg bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-md backdrop-blur">
            Before • Jan–Mar 2023
          </div>
          <div className="pointer-events-none absolute right-4 top-3.5 z-[430] rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-md">
            After • Jan–Mar 2026
          </div>

          {/* Draggable Vertical Split Divider */}
          <div
            className="absolute inset-y-0 z-[440] w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.55)]"
            style={{ left: `${splitPct}%` }}
          >
            <button
              type="button"
              aria-label="Drag Before and After satellite slider"
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingSplit(true);
              }}
              className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-slate-200 bg-white text-mau-deep shadow-lg transition hover:scale-105 touch-none"
            >
              <MoveHorizontal className="h-4 w-4" />
            </button>
          </div>

          {/* Phase 2 Site Overlay Notice when viewing Mt. Kenya or Aberdare */}
          {siteKey !== 'kenya_mau' && (
            <div className="absolute left-1/2 top-16 z-[450] -translate-x-1/2 rounded-xl border border-amber-200 bg-white/95 px-4 py-2.5 text-center shadow-lg backdrop-blur">
              <p className="text-xs font-bold text-slate-900">
                {activeSite.name} — {activeSite.status}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">{activeSite.description}</p>
            </div>
          )}

          {/* Bottom-Left Map Legend */}
          <div className="absolute bottom-4 left-4 z-[430] rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur">
            <div className="mb-1.5 text-[11px] font-bold text-slate-800">Polygon Legend</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
                High Confidence
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" />
                Medium Confidence
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
                Human Verified
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" />
                False Alarm
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Control & Investigation Sidebar (30%) */}
        <aside className="flex w-full flex-col gap-4 overflow-y-auto border-l border-slate-200 bg-slate-50 p-4 lg:h-full lg:w-[30%]">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Monitored</div>
              <div className="mt-1 text-lg font-extrabold tabular-nums text-slate-900">
                {siteKey === 'kenya_mau' ? `${metrics?.pilot_monitored_km2 || 25} km²` : 'Queued'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Flagged Loss</div>
              <div className="mt-1 text-lg font-extrabold tabular-nums text-red-600">
                {siteKey === 'kenya_mau' ? `${totalFlaggedHa} ha` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Pending Checks</div>
              <div className="mt-1 text-lg font-extrabold tabular-nums text-amber-700">
                {siteKey === 'kenya_mau' ? `${pendingCount} Alerts` : '0 Alerts'}
              </div>
            </div>
          </div>

          {/* Satellite Layer Toggles */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Satellite Layers
            </div>
            <div className="space-y-2.5">
              <LayerToggleRow
                title="AI CNN Loss Alerts"
                subtitle="Flagged canopy change polygons (2023–2026)"
                checked={showAiAlerts}
                onChange={setShowAiAlerts}
              />
              <LayerToggleRow
                title="NDVI Vegetation Baseline"
                subtitle="2023 healthy canopy index & dNDVI drop"
                checked={showNdvi}
                onChange={setShowNdvi}
              />
              <LayerToggleRow
                title="Hansen Reference Layer"
                subtitle="Annual global forest baseline (2023–2025)"
                checked={showHansen}
                onChange={setShowHansen}
              />
            </div>
          </div>

          {/* Hotspot Inspector & SMS Dispatch Card */}
          {selectedFeature && siteKey === 'kenya_mau' && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      Hotspot #{selectedFeature.properties.polygon_id}
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setFocusTarget([
                          selectedFeature.properties.centroid_lat,
                          selectedFeature.properties.centroid_lng,
                        ])
                      }
                      className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-mau-deep"
                      title="Center map on hotspot"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">{selectedFeature.properties.catchment}</p>
                </div>

                <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200">
                  {Math.round(selectedFeature.properties.confidence_score * 100)}% Confidence
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-xs">
                <div>
                  <div className="text-[11px] text-slate-400">Coordinates</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-800">
                    {formatCoords(
                      selectedFeature.properties.centroid_lat,
                      selectedFeature.properties.centroid_lng
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Area Affected</div>
                  <div className="mt-0.5 font-bold tabular-nums text-slate-900">
                    {selectedFeature.properties.area_ha} ha
                  </div>
                </div>
                <div className="col-span-2 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">
                    Consensus: <strong className="text-slate-700">{selectedFeature.properties.consensus_agreement}</strong>
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-semibold ${
                      STATUS_META[selectedFeature.properties.status]?.badgeClass
                    }`}
                  >
                    {STATUS_META[selectedFeature.properties.status]?.label}
                  </span>
                </div>
              </div>

              {/* Dispatch SMS CTA */}
              <button
                type="button"
                onClick={handleSendSms}
                className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
              >
                <MessageSquare className="h-4 w-4" />
                {selectedFeature.properties.sms_dispatched
                  ? 'Resend SMS Alert to Ranger'
                  : 'Send SMS Alert to Ranger'}
              </button>

              {/* SMS Sandbox Preview Toast */}
              {smsToast && smsToast.id === selectedFeature.properties.polygon_id && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-[11px] text-slate-700">
                  <div className="flex items-center justify-between font-bold text-mau-deep">
                    <span className="flex items-center gap-1">
                      <Send className="h-3 w-3" />
                      Africa&apos;s Talking SMS Queued ({smsToast.to})
                    </span>
                    <button
                      type="button"
                      onClick={onSwitchToRanger}
                      className="underline hover:text-mau-emerald"
                    >
                      Open Field View →
                    </button>
                  </div>
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-slate-600">
                    {smsToast.text}
                  </p>
                </div>
              )}

              {/* Human Verification Status Controls */}
              <div className="mt-4">
                <div className="mb-2 text-[11px] font-semibold text-slate-500">
                  Verification Status (Human-in-the-Loop)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(selectedFeature.properties.polygon_id, 'confirmed_clearing')
                    }
                    className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                      selectedFeature.properties.status === 'confirmed_clearing'
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">Confirmed</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(selectedFeature.properties.polygon_id, 'natural_fire')
                    }
                    className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                      selectedFeature.properties.status === 'natural_fire'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Flame className="h-3 w-3 shrink-0" />
                    <span className="truncate">Natural/Fire</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(selectedFeature.properties.polygon_id, 'false_alarm')
                    }
                    className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                      selectedFeature.properties.status === 'false_alarm'
                        ? 'border-slate-400 bg-slate-100 text-slate-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <XCircle className="h-3 w-3 shrink-0" />
                    <span className="truncate">False Alarm</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Quick Alert List for Switching Hotspots */}
          {siteKey === 'kenya_mau' && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Active Pilot Queue ({alerts.length})
              </div>
              <div className="space-y-1.5">
                {alerts.map((f) => {
                  const p = f.properties;
                  const active = selectedFeature?.properties.polygon_id === p.polygon_id;
                  return (
                    <button
                      key={p.polygon_id}
                      type="button"
                      onClick={() => {
                        onSelectAlert(p.polygon_id);
                        setFocusTarget([p.centroid_lat, p.centroid_lng]);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        active ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-slate-800">#{p.polygon_id}</span>
                        <span className="ml-2 text-slate-500">{p.area_ha} ha</span>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_META[p.status]?.badgeClass
                        }`}
                      >
                        {STATUS_META[p.status]?.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function LayerToggleRow({ title, subtitle, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <div>
        <div className="text-xs font-semibold text-slate-800">{title}</div>
        <div className="text-[11px] text-slate-500">{subtitle}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-mau-deep' : 'bg-slate-200'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}
