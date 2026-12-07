import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  ImageOverlay,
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
  MoveHorizontal,
  Smartphone,
  Building2,
  LogOut,
  Layers,
  Send,
  Maximize2,
  Zap,
  FileText,
  Download,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { STUDY_SITES, MONITORING_SCOPES, STATUS_META } from '../data/sites';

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

function toLatLngRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map((ring) => ring.map(([lng, lat]) => [lat, lng]));
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((poly) =>
      poly.map((ring) => ring.map(([lng, lat]) => [lat, lng]))
    );
  }
  return [];
}

function MapController({ targetView, focusTarget, onSyncView }) {
  const map = useMap();

  useEffect(() => {
    const sync = () => onSyncView(map.getCenter(), map.getZoom());
    map.on('move zoom moveend zoomend', sync);
    sync();
    return () => map.off('move zoom moveend zoomend', sync);
  }, [map, onSyncView]);

  useEffect(() => {
    if (targetView) map.flyTo(targetView.center, targetView.zoom, { duration: 0.65 });
  }, [map, targetView]);

  useEffect(() => {
    if (focusTarget) map.flyTo(focusTarget, 15, { duration: 0.6 });
  }, [map, focusTarget]);

  return null;
}

function BeforeMapFollower({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, zoom, { animate: false });
  }, [map, center, zoom]);
  return null;
}

export function CommandCenter({
  user,
  alerts,
  rangers,
  metrics,
  pilotOverlay,
  ndviLayer,
  hansenLayer,
  apiBase,
  selectedId,
  onSelectAlert,
  onAssignRanger,
  onDispatchSms,
  onAddRanger,
  onSwitchRole,
  onBackToLanding,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('map'); // 'map' | 'audit' | 'reports' | 'rangers'
  const [siteKey, setSiteKey] = useState('kenya_mau');
  const [scopeKey, setScopeKey] = useState('pilot');
  const [splitPct, setSplitPct] = useState(38);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showAiAlerts, setShowAiAlerts] = useState(true);
  const [showNdvi, setShowNdvi] = useState(false);
  const [showHansen, setShowHansen] = useState(false);
  const [smsToast, setSmsToast] = useState(null);
  const [syncCenter, setSyncCenter] = useState(MONITORING_SCOPES.pilot.center);
  const [syncZoom, setSyncZoom] = useState(MONITORING_SCOPES.pilot.zoom);
  const [focusTarget, setFocusTarget] = useState(null);

  // New ranger registration form state
  const [newRangerName, setNewRangerName] = useState('');
  const [newRangerPhone, setNewRangerPhone] = useState('');
  const [newRangerSector, setNewRangerSector] = useState('Njoro Sector');
  const [rangerSavedMsg, setRangerSavedMsg] = useState('');

  const mapWrapperRef = useRef(null);
  const activeSite = STUDY_SITES[siteKey];
  const activeScope = MONITORING_SCOPES[scopeKey];

  const scopedAlerts = useMemo(() => {
    if (siteKey !== 'kenya_mau') return [];
    const [minLng, minLat, maxLng, maxLat] = activeScope.bbox;
    const inside = alerts.filter((f) => {
      const { centroid_lat, centroid_lng } = f.properties || {};
      if (centroid_lat == null || centroid_lng == null) return true;
      return (
        centroid_lng >= minLng &&
        centroid_lng <= maxLng &&
        centroid_lat >= minLat &&
        centroid_lat <= maxLat
      );
    });
    return inside.length > 0 ? inside : alerts;
  }, [alerts, siteKey, activeScope]);

  const selectedFeature = useMemo(
    () =>
      scopedAlerts.find((f) => f.properties.polygon_id === selectedId) ||
      scopedAlerts[0] ||
      null,
    [scopedAlerts, selectedId]
  );

  const pendingCount = useMemo(
    () => scopedAlerts.filter((f) => f.properties.status === 'unverified').length,
    [scopedAlerts]
  );

  const confirmedCount = useMemo(
    () => alerts.filter((f) => f.properties.status === 'confirmed_clearing').length,
    [alerts]
  );

  const falseAlarmCount = useMemo(
    () => alerts.filter((f) => f.properties.status === 'false_alarm').length,
    [alerts]
  );

  const totalFlaggedHa = useMemo(() => {
    if (scopeKey === 'complex' && metrics?.detected_loss_ha && alerts.length > 6) {
      return metrics.detected_loss_ha.toLocaleString();
    }
    return scopedAlerts
      .filter((f) => f.properties.status !== 'false_alarm')
      .reduce((acc, f) => acc + Number(f.properties.area_ha || 0), 0)
      .toFixed(1);
  }, [scopedAlerts, scopeKey, metrics, alerts.length]);

  const sectorBreakdown = useMemo(() => {
    const groups = {};
    for (const f of alerts) {
      const s = f.properties.sector_name || 'Mau Sector';
      if (!groups[s]) groups[s] = { sector: s, count: 0, area_ha: 0, verified: 0 };
      groups[s].count += 1;
      groups[s].area_ha += Number(f.properties.area_ha || 0);
      if (f.properties.status !== 'unverified') groups[s].verified += 1;
    }
    return Object.values(groups);
  }, [alerts]);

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
    const p = selectedFeature.properties;
    const assignedRanger =
      rangers.find((r) => r.user_id === p.assigned_ranger_id) || rangers[0];
    onDispatchSms(p.polygon_id, assignedRanger?.user_id, assignedRanger?.phone);
    setSmsToast({
      id: p.polygon_id,
      to: `${assignedRanger?.name || 'Ranger'} (${assignedRanger?.phone || '+254712884210'})`,
      text: `MauWatch ALERT #${p.polygon_id} (${p.sector_name}): ${p.area_ha} ha possible clearing. GPS: ${p.centroid_lat.toFixed(
        4
      )}, ${p.centroid_lng.toFixed(4)} (${p.distance_km} km away).`,
    });
  };

  const handleCreateRanger = async (e) => {
    e.preventDefault();
    if (!newRangerName.trim() || !newRangerPhone.trim()) return;
    await onAddRanger({
      name: newRangerName.trim(),
      phone: newRangerPhone.trim(),
      sector: newRangerSector,
    });
    setNewRangerName('');
    setNewRangerPhone('');
    setRangerSavedMsg('Verified ranger added to station roster.');
    setTimeout(() => setRangerSavedMsg(''), 3500);
  };

  const handleExportReport = (fmt) => {
    if (apiBase) {
      window.open(`${apiBase}/api/reports/export?kind=station&fmt=${fmt}`, '_blank');
      return;
    }
    // Offline fallback CSV download
    const headers = ['Alert ID', 'Sector', 'Area (ha)', 'Assigned Ranger', 'Status', 'Verified Date'];
    const rows = alerts.map((f) => [
      f.properties.polygon_id,
      f.properties.sector_name || 'Mau',
      f.properties.area_ha,
      f.properties.assigned_ranger_id || 'RNG-04',
      f.properties.status,
      f.properties.verified_at || 'Pending',
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mauwatch_station_audit.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const targetView = useMemo(
    () =>
      siteKey !== 'kenya_mau'
        ? { center: activeSite.center, zoom: activeSite.zoom }
        : { center: activeScope.center, zoom: activeScope.zoom },
    [siteKey, activeSite, activeScope]
  );

  const activeBounds = useMemo(() => {
    const bbox = siteKey === 'kenya_mau' ? activeScope.bbox : activeSite.bbox;
    const [minLng, minLat, maxLng, maxLat] = bbox;
    return [
      [minLat, minLng],
      [maxLat, maxLng],
    ];
  }, [siteKey, activeScope, activeSite]);

  const renderPolygons = (interactive) =>
    showAiAlerts &&
    siteKey === 'kenya_mau' &&
    scopedAlerts.map((feature, idx) => {
      const props = feature.properties;
      const color = getFeatureColor(props);
      const isSelected = selectedFeature?.properties.polygon_id === props.polygon_id;
      const positions = toLatLngRings(feature.geometry);
      const showLabel = isSelected || idx < 6;

      return (
        <Polygon
          key={`${interactive ? 'int' : 'mir'}-${props.polygon_id}-${props.status}`}
          positions={positions}
          interactive={interactive}
          pathOptions={{
            color,
            weight: isSelected ? 3.5 : 2,
            fillColor: color,
            fillOpacity: isSelected ? 0.36 : 0.2,
          }}
          eventHandlers={interactive ? { click: () => onSelectAlert(props.polygon_id) } : undefined}
        >
          {showLabel && (
            <Tooltip permanent direction="right" offset={[6, 0]} className="mau-hotspot-tooltip">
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
          )}
        </Polygon>
      );
    });

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Top Coordinator Header */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="rounded-lg p-0.5 transition hover:bg-slate-50"
            title="Return to Landing Page"
          >
            <BrandLogo compact />
          </button>

          {/* Clean Top Navigation Tabs */}
          <nav className="flex items-center gap-1 sm:gap-2">
            {[
              { id: 'map', label: 'Dispatch Map' },
              { id: 'audit', label: 'Verification Audit' },
              { id: 'reports', label: 'Reports' },
              { id: 'rangers', label: `Rangers (${rangers.length})` },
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-mau-deep transition hover:bg-emerald-100"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ranger View</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('ngo')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Building2 className="h-3.5 w-3.5 text-mau-emerald" />
            <span className="hidden sm:inline">NGO View</span>
          </button>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs md:flex">
            <span className="h-2 w-2 rounded-full bg-mau-emerald" />
            <span className="font-semibold text-slate-800">{user?.name || 'Wanjiku Kamau'}</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500">{user?.user_id || 'CRD-01'}</span>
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

      {/* TAB 1: DISPATCH MAP */}
      {activeTab === 'map' && (
        <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
          {/* Map Canvas (65%) */}
          <div
            ref={mapWrapperRef}
            onPointerMove={(e) => {
              if (draggingSplit) updateSplitFromClientX(e.clientX);
            }}
            onPointerUp={() => setDraggingSplit(false)}
            onPointerLeave={() => setDraggingSplit(false)}
            className="relative h-[58vh] w-full select-none overflow-hidden bg-emerald-950 lg:h-full lg:w-[65%]"
          >
            <MapContainer
              center={activeScope.center}
              zoom={activeScope.zoom}
              className="h-full w-full"
              zoomControl={true}
            >
              <TileLayer
                attribution="Imagery &copy; Esri / Copernicus Sentinel-2"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              />
              {pilotOverlay?.after_2026 && siteKey === 'kenya_mau' && (
                <ImageOverlay
                  url={pilotOverlay.after_2026}
                  bounds={pilotOverlay.bounds}
                  opacity={0.92}
                />
              )}
              <Rectangle
                bounds={activeBounds}
                pathOptions={{ color: '#86efac', weight: 1.5, dashArray: '6 6', fillOpacity: 0.01 }}
              />
              {showNdvi && ndviLayer && siteKey === 'kenya_mau' && (
                <GeoJSON
                  key="ndvi-layer"
                  data={ndviLayer}
                  style={(feature) => ({
                    color: feature.properties.ndvi_mean < 0 ? '#f97316' : '#22c55e',
                    weight: 1.5,
                    dashArray: '4 4',
                    fillOpacity: 0.16,
                  })}
                />
              )}
              {showHansen && hansenLayer && siteKey === 'kenya_mau' && (
                <GeoJSON
                  key="hansen-layer"
                  data={hansenLayer}
                  style={{ color: '#facc15', weight: 2.5, fillOpacity: 0.22 }}
                />
              )}
              {renderPolygons(true)}
              <MapController targetView={targetView} focusTarget={focusTarget} onSyncView={handleSyncView} />
            </MapContainer>

            {/* Synchronized Clipped BEFORE (2023) Map */}
            <div
              className="pointer-events-none absolute inset-0 z-[410]"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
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
                {pilotOverlay?.before_2023 && siteKey === 'kenya_mau' && (
                  <ImageOverlay
                    url={pilotOverlay.before_2023}
                    bounds={pilotOverlay.bounds}
                    opacity={0.94}
                  />
                )}
                {renderPolygons(false)}
                <BeforeMapFollower center={syncCenter} zoom={syncZoom} />
              </MapContainer>
            </div>

            {/* Top Map Controls */}
            <div className="absolute left-14 top-3.5 z-[430] flex flex-wrap items-center gap-2">
              <div className="pointer-events-none rounded-lg bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-md">
                Before (2023)
              </div>
              <button
                type="button"
                onClick={() => setFocusTarget(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-semibold text-mau-deep shadow-md hover:bg-white"
              >
                <Maximize2 className="h-3 w-3" />
                Fit Scope
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLayerMenu((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-md hover:bg-white"
                >
                  <Layers className="h-3.5 w-3.5 text-mau-emerald" />
                  Layers
                </button>
                {showLayerMenu && (
                  <div className="mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xl">
                    <label className="flex items-center justify-between py-1">
                      <span>AI + Consensus Alerts</span>
                      <input
                        type="checkbox"
                        checked={showAiAlerts}
                        onChange={(e) => setShowAiAlerts(e.target.checked)}
                      />
                    </label>
                    <label className="flex items-center justify-between py-1">
                      <span>Greenness Index (NDVI)</span>
                      <input
                        type="checkbox"
                        checked={showNdvi}
                        onChange={(e) => setShowNdvi(e.target.checked)}
                      />
                    </label>
                    <label className="flex items-center justify-between py-1">
                      <span>Hansen Historical Loss</span>
                      <input
                        type="checkbox"
                        checked={showHansen}
                        onChange={(e) => setShowHansen(e.target.checked)}
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            <div className="pointer-events-none absolute right-4 top-3.5 z-[430] rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-md">
              After (2026)
            </div>

            {/* Split Slider Handle */}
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
                className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-slate-200 bg-white text-mau-deep shadow-lg touch-none"
              >
                <MoveHorizontal className="h-4 w-4" />
              </button>
            </div>

            {/* Compact Legend */}
            <div className="absolute bottom-4 left-4 z-[430] rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-[11px] shadow-lg">
              <div className="flex flex-wrap items-center gap-3 text-slate-700">
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-red-600" /> Urgent</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Review</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Verified</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-slate-500" /> False Alarm</span>
              </div>
            </div>
          </div>

          {/* Uncluttered Right Dispatch Sidebar (35%) */}
          <aside className="flex w-full flex-col gap-3.5 overflow-y-auto border-l border-slate-200 bg-white p-4 lg:h-full lg:w-[35%]">
            {/* Site + Changeable km² Scope Controls */}
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <select
                  aria-label="Forest reserve"
                  value={siteKey}
                  onChange={(e) => {
                    setSiteKey(e.target.value);
                    setFocusTarget(null);
                  }}
                  className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 py-2 pl-3 pr-7 text-xs font-semibold text-slate-800 outline-none focus:border-mau-deep"
                >
                  {Object.values(STUDY_SITES).map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              </div>

              <div className="relative">
                <select
                  aria-label="Monitoring area size"
                  value={scopeKey}
                  onChange={(e) => {
                    setScopeKey(e.target.value);
                    setFocusTarget(null);
                  }}
                  className="w-full appearance-none rounded-lg border border-emerald-200 bg-emerald-50 py-2 pl-3 pr-7 text-xs font-semibold text-mau-deep outline-none focus:border-mau-deep"
                >
                  {Object.values(MONITORING_SCOPES).map((scope) => (
                    <option key={scope.id} value={scope.id}>
                      {scope.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mau-deep" />
              </div>
            </div>

            {/* 3 Simple KPI Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                <div className="text-base font-extrabold tabular-nums text-slate-900">
                  {siteKey === 'kenya_mau' ? `${activeScope.area_km2.toLocaleString()} km²` : 'Queued'}
                </div>
                <div className="text-[11px] text-slate-500">Area Zone</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                <div className="text-base font-extrabold tabular-nums text-red-600">
                  {siteKey === 'kenya_mau' ? `${totalFlaggedHa} ha` : '—'}
                </div>
                <div className="text-[11px] text-slate-500">Flagged Loss</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                <div className="text-base font-extrabold tabular-nums text-amber-700">
                  {siteKey === 'kenya_mau' ? pendingCount : 0}
                </div>
                <div className="text-[11px] text-slate-500">To Check</div>
              </div>
            </div>

            {/* Selected Alert Dispatch Card */}
            {selectedFeature && siteKey === 'kenya_mau' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      #{selectedFeature.properties.polygon_id} —{' '}
                      {selectedFeature.properties.sector_name || 'Mau Sector'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedFeature.properties.area_ha} ha •{' '}
                      {formatCoords(
                        selectedFeature.properties.centroid_lat,
                        selectedFeature.properties.centroid_lng
                      )}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_META[selectedFeature.properties.status]?.badgeClass
                    }`}
                  >
                    {STATUS_META[selectedFeature.properties.status]?.label}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-mau-deep ring-1 ring-emerald-200">
                    {Math.round(selectedFeature.properties.confidence_score * 100)}% Match (
                    {selectedFeature.properties.consensus_votes || 2} Satellites Agree)
                  </span>
                  {selectedFeature.properties.auto_dispatched && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                      <Zap className="h-3 w-3 text-mau-emerald" />
                      Auto-SMS Active (≥85%)
                    </span>
                  )}
                </div>

                {/* Assign Verified Ranger */}
                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700">
                    Assign Verified Ranger
                  </label>
                  <select
                    value={selectedFeature.properties.assigned_ranger_id || 'RNG-04'}
                    onChange={(e) =>
                      onAssignRanger(selectedFeature.properties.polygon_id, e.target.value)
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-mau-deep"
                  >
                    {rangers.map((r) => (
                      <option key={r.user_id} value={r.user_id}>
                        {r.name} ({r.user_id}) • {r.sector}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleSendSms}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-mau-emerald"
                >
                  <MessageSquare className="h-4 w-4" />
                  Dispatch SMS to Ranger
                </button>

                {smsToast && smsToast.id === selectedFeature.properties.polygon_id && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-[11px] text-slate-700">
                    <div className="flex items-center justify-between font-bold text-mau-deep">
                      <span className="flex items-center gap-1">
                        <Send className="h-3 w-3" />
                        SMS Sent to {smsToast.to}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSwitchRole('ranger')}
                        className="underline"
                      >
                        Open Ranger App →
                      </button>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-600">{smsToast.text}</p>
                  </div>
                )}
              </div>
            )}

            {/* Quick Sector Alert List */}
            {siteKey === 'kenya_mau' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <span>Alerts in Zone ({scopedAlerts.length})</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit')}
                    className="normal-case text-mau-deep hover:underline"
                  >
                    Full Audit Table →
                  </button>
                </div>
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {scopedAlerts.map((f) => {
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
                        className={`flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-2 text-left text-xs ring-1 transition ${
                          active ? 'ring-mau-emerald bg-emerald-50/50' : 'ring-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-slate-900">#{p.polygon_id}</span>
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
      )}

      {/* TAB 2: VERIFICATION AUDIT */}
      {activeTab === 'audit' && (
        <div className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Verification Audit Log</h1>
              <p className="text-sm text-slate-500">
                Track every satellite-flagged area and what assigned rangers confirmed on patrol.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExportReport('html')}
                className="inline-flex items-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-mau-emerald"
              >
                <Download className="h-4 w-4" />
                Export Station Audit (PDF / Print)
              </button>
              <button
                type="button"
                onClick={() => handleExportReport('csv')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                CSV
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-2xl font-extrabold text-slate-900">{alerts.length}</div>
              <div className="text-xs text-slate-500">Flagged Areas</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-2xl font-extrabold text-mau-emerald">{confirmedCount}</div>
              <div className="text-xs text-slate-500">Confirmed Illegal</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-2xl font-extrabold text-amber-600">
                {alerts.filter((f) => f.properties.status === 'unverified').length}
              </div>
              <div className="text-xs text-slate-500">Pending Patrol</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-2xl font-extrabold text-slate-500">{falseAlarmCount}</div>
              <div className="text-xs text-slate-500">False Alarms</div>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Alert ID &amp; Sector</th>
                  <th className="px-4 py-3 font-bold">Area</th>
                  <th className="px-4 py-3 font-bold">Assigned Ranger</th>
                  <th className="px-4 py-3 font-bold">Ground Cause</th>
                  <th className="px-4 py-3 font-bold">Verified Date</th>
                  <th className="px-4 py-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alerts.slice(0, 25).map((f) => {
                  const p = f.properties;
                  const r = rangers.find((rg) => rg.user_id === p.assigned_ranger_id);
                  return (
                    <tr key={p.polygon_id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">#{p.polygon_id}</div>
                        <div className="text-[11px] text-slate-500">{p.sector_name || 'Mau'}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{p.area_ha} ha</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{r?.name || 'Ranger Kiprop'}</div>
                        <div className="text-[11px] text-slate-400">{p.assigned_ranger_id || 'RNG-04'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_META[p.status]?.badgeClass
                          }`}
                        >
                          {STATUS_META[p.status]?.shortLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{p.verified_at || '—'}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAlert(p.polygon_id);
                            setFocusTarget([p.centroid_lat, p.centroid_lng]);
                            setActiveTab('map');
                          }}
                          className="font-bold text-mau-deep hover:underline"
                        >
                          View on Map
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STATION REPORTS */}
      {activeTab === 'reports' && (
        <div className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Station Clearing Reports</h1>
              <p className="text-sm text-slate-500">
                Sector-level forest loss and verification summaries for KFS &amp; partner NGOs.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleExportReport('html')}
                className="inline-flex items-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-bold text-white hover:bg-mau-emerald"
              >
                <FileText className="h-4 w-4" />
                Printable Station Audit
              </button>
              <button
                type="button"
                onClick={() => handleExportReport('csv')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Download CSV
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {sectorBreakdown.map((row) => (
              <div key={row.sector} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">{row.sector}</h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-mau-deep">
                    {row.count} Alerts
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Flagged Area</div>
                    <div className="mt-0.5 text-lg font-extrabold text-slate-900">
                      {row.area_ha.toFixed(1)} ha
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Rangers Confirmed</div>
                    <div className="mt-0.5 text-lg font-extrabold text-mau-emerald">
                      {row.verified} / {row.count}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: VERIFIED STATION RANGERS ROSTER */}
      {activeTab === 'rangers' && (
        <div className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto p-4 sm:p-6">
          <h1 className="text-2xl font-extrabold text-slate-900">Verified Station Rangers</h1>
          <p className="mt-1 text-sm text-slate-500">
            Rangers verified under Eastern Mau Station who can receive SMS dispatches and log ground checks.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {rangers.map((r) => (
              <div key={r.user_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-base font-bold text-slate-900">{r.name}</div>
                    <div className="text-xs font-medium text-slate-500">
                      {r.user_id} • {r.sector}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-mau-emerald">
                    Verified Patrol
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span className="font-mono">{r.phone}</span>
                  <span>
                    Pending: <strong>{r.pending_count ?? 0}</strong> • Checked:{' '}
                    <strong>{r.verified_count ?? 0}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateRanger}
            className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-mau-emerald" />
              Add &amp; Verify Station Ranger
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Ranger full name"
                value={newRangerName}
                onChange={(e) => setNewRangerName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-mau-deep"
              />
              <input
                type="tel"
                placeholder="+2547..."
                value={newRangerPhone}
                onChange={(e) => setNewRangerPhone(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-mau-deep"
              />
              <select
                value={newRangerSector}
                onChange={(e) => setNewRangerSector(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-mau-deep"
              >
                <option>Njoro Sector</option>
                <option>Molo Sector</option>
                <option>Mara Sector</option>
                <option>Sondu Sector</option>
              </select>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-mau-emerald">{rangerSavedMsg}</span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-mau-deep px-4 py-2 text-xs font-bold text-white hover:bg-mau-emerald"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verify &amp; Add Ranger
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
