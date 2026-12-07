import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, ImageOverlay, Polygon, useMap } from 'react-leaflet';
import {
  Navigation,
  AlertCircle,
  Flame,
  CheckCircle2,
  ArrowLeft,
  Monitor,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { STATUS_META } from '../data/sites';

function MiniMapCenter({ center }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 15);
  }, [map, center]);
  return null;
}

function formatCoords(lat, lng) {
  const latDir = lat < 0 ? 'S' : 'N';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export function RangerFieldView({
  user,
  alerts,
  pilotOverlay,
  selectedId,
  onSelectAlert,
  onUpdateStatus,
  onSwitchToCoordinator,
  onBackToLanding,
}) {
  const [viewPeriod, setViewPeriod] = useState('after'); // 'before' | 'after'
  const activeAlert = alerts.find((a) => a.properties.polygon_id === selectedId) || alerts[0];
  const props = activeAlert?.properties;
  const [note, setNote] = useState(props?.field_note || '');
  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    setNote(props?.field_note || '');
    setSavedBanner('');
  }, [props?.polygon_id, props?.field_note]);

  if (!activeAlert || !props) return null;

  const polygonCoords =
    activeAlert.geometry.type === 'MultiPolygon'
      ? activeAlert.geometry.coordinates[0][0].map(([lng, lat]) => [lat, lng])
      : activeAlert.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${props.centroid_lat},${props.centroid_lng}`;

  const submitVerification = (statusKey, label) => {
    onUpdateStatus(props.polygon_id, statusKey, note);
    setSavedBanner(`Logged "${label}" for #${props.polygon_id} — synced with Station Coordinator.`);
  };

  return (
    <div className="min-h-screen bg-slate-100 py-0 sm:py-6">
      {/* Desktop Demo Bar above Mobile Frame */}
      <div className="mx-auto mb-3 hidden max-w-md items-center justify-between px-1 text-xs text-slate-500 sm:flex">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-1 font-semibold hover:text-mau-deep"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Landing
        </button>
        <span className="font-medium">Mobile Field Ranger Preview</span>
        <button
          type="button"
          onClick={onSwitchToCoordinator}
          className="inline-flex items-center gap-1 font-semibold text-mau-deep hover:underline"
        >
          <Monitor className="h-3.5 w-3.5" />
          Desktop Center
        </button>
      </div>

      {/* Mobile Viewport Container (390-430px feel) */}
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between bg-white shadow-xl sm:min-h-[780px] sm:rounded-3xl sm:border sm:border-slate-200 sm:overflow-hidden">
        <div>
          {/* Top Compact Header */}
          <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <BrandLogo compact subtitle={user?.phone || '+254 712 884 210'} />
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-mau-emerald ring-1 ring-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Offline Ready
              </span>
              <button
                type="button"
                onClick={onSwitchToCoordinator}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 sm:hidden"
                title="Switch to Desktop Command Center"
              >
                <Monitor className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Dispatched Alert Quick Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50 px-4 py-2">
            {alerts.map((f) => {
              const id = f.properties.polygon_id;
              const isSelected = id === props.polygon_id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectAlert(id)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    isSelected
                      ? 'bg-mau-deep text-white shadow-sm'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200'
                  }`}
                >
                  #{id}
                </button>
              );
            })}
          </div>

          {/* Assigned Alert Card */}
          <div className="p-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-slate-500">
                    SMS Dispatch • Eastern Mau
                  </div>
                  <h1 className="mt-0.5 text-xl font-extrabold text-slate-900">
                    Alert #{props.polygon_id}
                  </h1>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 ring-1 ring-red-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                  {Math.round(props.confidence_score * 100)}% Confidence
                </span>
              </div>

              {/* Area & Distance Box */}
              <div className="mt-3.5 grid grid-cols-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div>
                  <div className="text-[11px] text-slate-500">Flagged Area</div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-slate-900">
                    {props.area_ha} ha
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Distance</div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-mau-deep">
                    {props.distance_km} km away
                  </div>
                </div>
              </div>

              {/* Coordinates + Open Navigation */}
              <div className="mt-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500">GPS Coordinates</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-slate-800">
                    {formatCoords(props.centroid_lat, props.centroid_lng)}
                  </div>
                </div>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-mau-deep px-3.5 py-2 text-xs font-bold text-mau-deep transition hover:bg-emerald-50"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Open Navigation
                </a>
              </div>

              {/* Satellite Comparison Toggle */}
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">Satellite Comparison</span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setViewPeriod('before')}
                      className={`rounded-md px-2.5 py-1 transition ${
                        viewPeriod === 'before'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Before (2023)
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewPeriod('after')}
                      className={`rounded-md px-2.5 py-1 transition ${
                        viewPeriod === 'after'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      After (2026)
                    </button>
                  </div>
                </div>

                {/* Focused Leaflet Mini-Map */}
                <div
                  className="relative mt-2.5 h-44 w-full overflow-hidden rounded-xl border border-slate-200"
                  style={{
                    filter:
                      viewPeriod === 'before'
                        ? 'saturate(1.22) contrast(1.04) hue-rotate(-5deg)'
                        : undefined,
                  }}
                >
                  <MapContainer
                    center={[props.centroid_lat, props.centroid_lng]}
                    zoom={15}
                    zoomControl={false}
                    attributionControl={false}
                    className="h-full w-full"
                  >
                    <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" />
                    {pilotOverlay && (
                      <ImageOverlay
                        url={viewPeriod === 'before' ? pilotOverlay.before_2023 : pilotOverlay.after_2026}
                        bounds={pilotOverlay.bounds}
                        opacity={0.92}
                      />
                    )}
                    <Polygon
                      positions={polygonCoords}
                      pathOptions={{
                        color: viewPeriod === 'before' ? '#4ade80' : '#ef4444',
                        weight: 2.5,
                        dashArray: viewPeriod === 'before' ? '4 4' : undefined,
                        fillColor: viewPeriod === 'before' ? '#22c55e' : '#dc2626',
                        fillOpacity: viewPeriod === 'before' ? 0.14 : 0.28,
                      }}
                    />
                    <MiniMapCenter center={[props.centroid_lat, props.centroid_lng]} />
                  </MapContainer>

                  <span
                    className={`pointer-events-none absolute bottom-2.5 left-2.5 z-[420] rounded-md px-2.5 py-1 text-[11px] font-semibold text-white shadow ${
                      viewPeriod === 'before' ? 'bg-slate-900/85' : 'bg-red-600/95'
                    }`}
                  >
                    {viewPeriod === 'before' ? 'Before • Jan–Mar 2023' : 'After • Jan–Mar 2026'}
                  </span>
                </div>
              </div>

              {/* Field Note Input */}
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="ranger-note" className="text-xs font-bold text-slate-800">
                    Field Note
                  </label>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      STATUS_META[props.status]?.badgeClass
                    }`}
                  >
                    {STATUS_META[props.status]?.label}
                  </span>
                </div>
                <textarea
                  id="ranger-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional patrol observation (e.g. charcoal kiln, felled cedar)..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-mau-deep"
                />
              </div>

              {savedBanner && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-mau-deep">
                  {savedBanner}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Thumb-Friendly Verification Bar */}
        <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-3">
          <div className="mb-2.5 text-center text-[11px] font-semibold text-slate-500">
            Log Ground Truth on Site
          </div>
          <button
            type="button"
            onClick={() => submitVerification('confirmed_clearing', 'Confirmed Illegal Clearing')}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
          >
            <AlertCircle className="h-4 w-4" />
            Confirm Illegal Clearing
          </button>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => submitVerification('natural_fire', 'Fire / Natural Loss')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
            >
              <Flame className="h-3.5 w-3.5" />
              Fire / Natural Loss
            </button>
            <button
              type="button"
              onClick={() => submitVerification('false_alarm', 'False Alarm')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-slate-600" />
              False Alarm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
