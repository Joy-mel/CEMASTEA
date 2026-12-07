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
  CheckCircle2,
  Flame,
  XCircle,
  MoveHorizontal,
  Smartphone,
  LogOut,
  Info,
  Crosshair,
  Send,
  Maximize2,
  Zap,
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

/** Keeps the "Before" comparison MapContainer locked in sync with the interactive "After" map. */
function MapController({ targetView, focusTarget, onSyncView }) {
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
    if (targetView) {
      map.flyTo(targetView.center, targetView.zoom, { duration: 0.65 });
    }
  }, [map, targetView]);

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
  pilotOverlay,
  ndviLayer,
  hansenLayer,
  apiOnline,
  selectedId,
  onSelectAlert,
  onUpdateStatus,
  onDispatchSms,
  onSwitchToRanger,
  onBackToLanding,
  onLogout,
}) {
  const [siteKey, setSiteKey] = useState('kenya_mau');
  const [scopeKey, setScopeKey] = useState('pilot'); // 'pilot' | 'block' | 'complex'
  const [splitPct, setSplitPct] = useState(38);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [showAiAlerts, setShowAiAlerts] = useState(true);
  const [showNdvi, setShowNdvi] = useState(false);
  const [showHansen, setShowHansen] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [smsToast, setSmsToast] = useState(null);
  const [syncCenter, setSyncCenter] = useState(MONITORING_SCOPES.pilot.center);
  const [syncZoom, setSyncZoom] = useState(MONITORING_SCOPES.pilot.zoom);
  const [focusTarget, setFocusTarget] = useState(null);

  const mapWrapperRef = useRef(null);
  const activeSite = STUDY_SITES[siteKey];
  const activeScope = MONITORING_SCOPES[scopeKey];

  // Filter alerts cleanly by the selected km² monitoring scope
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

  const selectedFeature = useMemo(() => {
    return (
      scopedAlerts.find((f) => f.properties.polygon_id === selectedId) ||
      scopedAlerts[0] ||
      null
    );
  }, [scopedAlerts, selectedId]);

  const pendingCount = useMemo(
    () => scopedAlerts.filter((f) => f.properties.status === 'unverified').length,
    [scopedAlerts]
  );

  const totalFlaggedHa = useMemo(() => {
    if (scopeKey === 'complex' && metrics?.detected_loss_ha && alerts.length > 6) {
      // Show total consensus area across entire 4,011 km² complex when in Full Complex scope
      return metrics.detected_loss_ha.toLocaleString();
    }
    return scopedAlerts
      .filter((f) => f.properties.status !== 'false_alarm')
      .reduce((acc, f) => acc + Number(f.properties.area_ha || 0), 0)
      .toFixed(1);
  }, [scopedAlerts, scopeKey, metrics, alerts.length]);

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

  const targetView = useMemo(() => {
    if (siteKey !== 'kenya_mau') {
      return { center: activeSite.center, zoom: activeSite.zoom };
    }
    return { center: activeScope.center, zoom: activeScope.zoom };
  }, [siteKey, activeSite, activeScope]);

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
          eventHandlers={
            interactive
              ? {
                  click: () => onSelectAlert(props.polygon_id),
                }
              : undefined
          }
        >
          {showLabel && (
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
          )}
        </Polygon>
      );
    });

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Top Header Bar */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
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
              className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-7 text-xs font-semibold text-slate-800 outline-none transition hover:border-slate-300 focus:border-mau-deep"
            >
              {Object.values(STUDY_SITES).map((site) => (
                <option key={site.id} value={site.id}>
                  {site.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          </div>

          {/* Changeable Area (km²) Scope Selector */}
          {siteKey === 'kenya_mau' && (
            <div className="relative">
              <select
                aria-label="Monitoring scope area"
                value={scopeKey}
                onChange={(e) => {
                  setScopeKey(e.target.value);
                  setFocusTarget(null);
                }}
                className="appearance-none rounded-lg border border-emerald-200 bg-emerald-50/70 py-1.5 pl-3 pr-7 text-xs font-semibold text-mau-deep outline-none transition hover:border-mau-emerald focus:border-mau-deep"
              >
                {Object.values(MONITORING_SCOPES).map((scope) => (
                  <option key={scope.id} value={scope.id}>
                    {scope.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mau-deep" />
            </div>
          )}

          {/* Date Comparison Pill */}
          <div className="hidden items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 xl:inline-flex">
            <Calendar className="h-3.5 w-3.5 text-mau-emerald" />
            <span>{metrics?.date_window || 'Jan–Mar 2023 vs. Jan–Mar 2026'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs md:flex">
            <span className={`h-2 w-2 rounded-full ${apiOnline ? 'bg-emerald-500' : 'bg-mau-emerald'}`} />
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
              <strong className="text-mau-deep">AI Pipeline:</strong>{' '}
              {metrics?.model_backbone || 'HuggingFace silentone0725/deforestation-monitor (U-Net ResNet-50) + 2-of-3 Consensus'}{' '}
              • 10 m Sentinel-2 (2023 vs. 2026) •{' '}
              <strong>Auto-SMS Dispatch:</strong> enabled for ≥85% confidence with ≥2 sensor votes.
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
          {/* Main Interactive Map ("AFTER" 2026 Layer + Interactive Polygons) */}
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

            {/* Real Sentinel-2 2026 Composite Overlay for Eastern Mau Pilot */}
            {pilotOverlay?.after_2026 && siteKey === 'kenya_mau' && (
              <ImageOverlay
                url={pilotOverlay.after_2026}
                bounds={pilotOverlay.bounds}
                opacity={0.92}
              />
            )}

            {/* Monitoring scope bounding box */}
            <Rectangle
              bounds={activeBounds}
              pathOptions={{
                color: '#86efac',
                weight: 1.5,
                dashArray: '6 6',
                fillOpacity: 0.01,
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
                  fillOpacity: feature.properties.ndvi_mean < 0 ? 0.25 : 0.1,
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

            {renderPolygons(true)}

            <MapController
              targetView={targetView}
              focusTarget={focusTarget}
              onSyncView={handleSyncView}
            />
          </MapContainer>

          {/* Clipped "BEFORE" (Jan–Mar 2023) Comparison Map + Non-interactive Polygon Mirrors */}
          <div
            className="pointer-events-none absolute inset-0 z-[410]"
            style={{
              clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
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

          {/* Floating Before / After Labels & Reset View Button */}
          <div className="absolute left-14 top-3.5 z-[430] flex items-center gap-2">
            <div className="pointer-events-none rounded-lg bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-md backdrop-blur">
              Before • Jan–Mar 2023
            </div>
            <button
              type="button"
              onClick={() => setFocusTarget(null)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-semibold text-mau-deep shadow-md backdrop-blur transition hover:bg-white"
              title="Reset zoom to selected monitoring scope"
            >
              <Maximize2 className="h-3 w-3" />
              Fit Scope
            </button>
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
        <aside className="flex w-full flex-col gap-3.5 overflow-y-auto border-l border-slate-200 bg-slate-50 p-4 lg:h-full lg:w-[30%]">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Monitored</div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-slate-900">
                {siteKey === 'kenya_mau'
                  ? `${activeScope.area_km2.toLocaleString()} km²`
                  : 'Queued'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Flagged Loss</div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-red-600">
                {siteKey === 'kenya_mau' ? `${totalFlaggedHa} ha` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Pending Checks</div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-amber-700">
                {siteKey === 'kenya_mau' ? `${pendingCount} Alerts` : '0 Alerts'}
              </div>
            </div>
          </div>

          {/* Satellite Layer Toggles */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Satellite Layers
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-mau-deep">
                <Zap className="h-2.5 w-2.5" />
                Auto-SMS ≥85%
              </span>
            </div>
            <div className="space-y-2.5">
              <LayerToggleRow
                title="AI CNN Loss Alerts"
                subtitle="HF U-Net + 2-of-3 consensus polygons"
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
                  <div className="flex items-center gap-1.5">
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
                      title="Zoom map to hotspot"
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

              <div className="mt-3 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-xs">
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
                <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500">
                    Consensus:{' '}
                    <strong className="text-slate-700">
                      {selectedFeature.properties.consensus_agreement}
                    </strong>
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

              {/* Hybrid Auto-Dispatch Indicator */}
              <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]">
                <span className="font-medium text-slate-600">SMS Dispatch Rule</span>
                {selectedFeature.properties.auto_dispatched ? (
                  <span className="font-semibold text-mau-emerald">
                    Auto-Dispatched (≥85% Conf)
                  </span>
                ) : (
                  <span className="font-semibold text-amber-700">
                    Coordinator Review (&lt;85%)
                  </span>
                )}
              </div>

              {/* Dispatch SMS CTA */}
              <button
                type="button"
                onClick={handleSendSms}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-mau-emerald"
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
              <div className="mt-3.5">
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
                Active Queue ({scopedAlerts.length})
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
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
