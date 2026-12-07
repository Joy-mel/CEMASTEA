import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, ImageOverlay, Polygon, useMap } from 'react-leaflet';
import {
  Navigation,
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  MapPin,
  Send,
  Monitor,
  Building2,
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

function getPolygonCoords(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates[0][0].map(([lng, lat]) => [lat, lng]);
  }
  return geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
}

const CAUSE_CHOICES = [
  {
    id: 'confirmed_clearing',
    label: 'Illegal Clearing',
    hint: 'Logged trees / new clearing',
  },
  {
    id: 'natural_fire',
    label: 'Fire / Natural',
    hint: 'Burn scar or windfall',
  },
  {
    id: 'false_alarm',
    label: 'False Alarm',
    hint: 'Intact trees / cloud shadow',
  },
];

export function RangerFieldView({
  user,
  alerts,
  pilotOverlay,
  selectedId,
  onSelectAlert,
  onUpdateStatus,
  onSwitchRole,
  onBackToLanding,
}) {
  // Two clean Ranger screens: 'inbox' (Assigned Alerts) | 'verify' (Inspect & Confirm)
  const [mobileScreen, setMobileScreen] = useState('inbox');
  const [filterScope, setFilterScope] = useState('assigned'); // 'assigned' | 'all'
  const [viewPeriod, setViewPeriod] = useState('after'); // 'before' | 'after'
  const [selectedCause, setSelectedCause] = useState('');
  const [note, setNote] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  const rangerId = user?.user_id || 'RNG-04';
  const rangerName = user?.name || 'Ranger Kiprop';

  const visibleAlerts = useMemo(() => {
    if (filterScope === 'all') return alerts;
    const mine = alerts.filter((a) => a.properties.assigned_ranger_id === rangerId);
    return mine.length > 0 ? mine : alerts.slice(0, 6);
  }, [alerts, filterScope, rangerId]);

  const activeAlert = useMemo(() => {
    return (
      visibleAlerts.find((a) => a.properties.polygon_id === selectedId) ||
      alerts.find((a) => a.properties.polygon_id === selectedId) ||
      visibleAlerts[0] ||
      null
    );
  }, [visibleAlerts, alerts, selectedId]);

  const props = activeAlert?.properties;

  useEffect(() => {
    if (props) {
      setNote(props.field_note || '');
      setSelectedCause(props.status !== 'unverified' ? props.status : '');
      setSubmittedMsg('');
    }
  }, [props?.polygon_id]);

  const pendingCount = visibleAlerts.filter((a) => a.properties.status === 'unverified').length;

  const handleOpenAlert = (alertId) => {
    onSelectAlert(alertId);
    setMobileScreen('verify');
  };

  const handleSendConfirmation = () => {
    if (!props || !selectedCause) return;
    onUpdateStatus(props.polygon_id, selectedCause, note);
    const label = CAUSE_CHOICES.find((c) => c.id === selectedCause)?.label || selectedCause;
    setSubmittedMsg(`Confirmation "${label}" sent to Station Coordinator for #${props.polygon_id}.`);
  };

  return (
    <div className="min-h-screen bg-slate-100 py-0 sm:py-6">
      {/* Demo Role Bar outside phone frame */}
      <div className="mx-auto mb-3 hidden max-w-md items-center justify-between px-1 text-xs text-slate-500 sm:flex">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-1 font-semibold hover:text-mau-deep"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSwitchRole('coordinator')}
            className="inline-flex items-center gap-1 font-semibold text-mau-deep hover:underline"
          >
            <Monitor className="h-3.5 w-3.5" />
            Coordinator
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('ngo')}
            className="inline-flex items-center gap-1 font-semibold text-mau-deep hover:underline"
          >
            <Building2 className="h-3.5 w-3.5" />
            NGO View
          </button>
        </div>
      </div>

      {/* Mobile Frame */}
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white shadow-xl sm:min-h-[780px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-slate-200">
        {/* Top App Bar */}
        <header className="flex items-center justify-between bg-mau-deep px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            {mobileScreen === 'verify' ? (
              <button
                type="button"
                onClick={() => setMobileScreen('inbox')}
                className="rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25"
                aria-label="Back to Assigned Alerts"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                <MapPin className="h-4 w-4" />
              </div>
            )}
            <div>
              <div className="text-sm font-bold leading-tight">MauWatch Field</div>
              <div className="text-[11px] text-emerald-100">
                {rangerName} • {rangerId} • {user?.sector || 'Njoro Station'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSwitchRole('coordinator')}
            className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white sm:hidden"
          >
            Station
          </button>
        </header>

        {/* Subtle Non-Clickable Offline Status Strip (NOT a button) */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-1.5 text-[11px] font-medium text-slate-600 select-none">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Offline sync ready • Maps cached
          </span>
          <span className="text-slate-400">{user?.phone || '+254 712 884 210'}</span>
        </div>

        {/* SCREEN 1: ASSIGNED ALERTS INBOX */}
        {mobileScreen === 'inbox' && (
          <div className="flex flex-1 flex-col p-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">
                  Assigned Alerts ({pendingCount} pending)
                </h1>
                <p className="text-xs text-slate-500">
                  Tap an alert to inspect satellite view and log what you see on the ground.
                </p>
              </div>
            </div>

            {/* Filter toggle: My Assigned vs All Mau */}
            <div className="mt-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFilterScope('assigned')}
                className={`rounded-lg py-1.5 transition ${
                  filterScope === 'assigned'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                My Sector ({rangerId})
              </button>
              <button
                type="button"
                onClick={() => setFilterScope('all')}
                className={`rounded-lg py-1.5 transition ${
                  filterScope === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                All Mau ({alerts.length})
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pb-4">
              {visibleAlerts.map((feat) => {
                const p = feat.properties;
                const meta = STATUS_META[p.status] || STATUS_META.unverified;
                return (
                  <button
                    key={p.polygon_id}
                    type="button"
                    onClick={() => handleOpenAlert(p.polygon_id)}
                    className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-mau-emerald hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-slate-900">
                            #{p.polygon_id}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            • {p.sector_name || 'Mau Sector'}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{p.area_ha} ha</span>
                          <span>•</span>
                          <span className="font-semibold text-mau-deep">{p.distance_km} km away</span>
                          <span>•</span>
                          <span>{Math.round(p.confidence_score * 100)}% match</span>
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-slate-400" />
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="font-mono text-slate-400">
                        {formatCoords(p.centroid_lat, p.centroid_lng)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SCREEN 2: SPACIOUS & UNBIASED GROUND VERIFICATION */}
        {mobileScreen === 'verify' && props && (
          <div className="flex flex-1 flex-col justify-between p-4">
            <div className="space-y-4">
              {/* Alert Summary Header */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-mau-emerald">
                      {props.sector_name || 'Eastern Mau'} • Dispatched to {rangerId}
                    </div>
                    <h1 className="mt-0.5 text-xl font-extrabold text-slate-900">
                      Alert #{props.polygon_id}
                    </h1>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_META[props.status]?.badgeClass
                    }`}
                  >
                    {STATUS_META[props.status]?.label}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200/80">
                  <div>
                    <div className="text-[11px] text-slate-500">Area Flagged</div>
                    <div className="text-base font-bold text-slate-900">{props.area_ha} ha</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Distance From Station</div>
                    <div className="text-base font-bold text-mau-deep">{props.distance_km} km away</div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="font-mono text-xs text-slate-600">
                    {formatCoords(props.centroid_lat, props.centroid_lng)}
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${props.centroid_lat},${props.centroid_lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-mau-deep bg-white px-3 py-2 text-xs font-bold text-mau-deep transition hover:bg-emerald-50"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Open Maps Directions
                  </a>
                </div>
              </div>

              {/* Clean Before / After Comparison */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Before vs. After Photo</span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setViewPeriod('before')}
                      className={`rounded-md px-3 py-1 transition ${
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
                      className={`rounded-md px-3 py-1 transition ${
                        viewPeriod === 'after'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      After (2026)
                    </button>
                  </div>
                </div>

                <div className="relative h-40 w-full overflow-hidden rounded-xl border border-slate-200">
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
                      positions={getPolygonCoords(activeAlert.geometry)}
                      pathOptions={{
                        color: viewPeriod === 'before' ? '#4ade80' : '#ef4444',
                        weight: 2.5,
                        fillColor: viewPeriod === 'before' ? '#22c55e' : '#dc2626',
                        fillOpacity: viewPeriod === 'before' ? 0.14 : 0.28,
                      }}
                    />
                    <MiniMapCenter center={[props.centroid_lat, props.centroid_lng]} />
                  </MapContainer>
                </div>
              </div>

              {/* Short Field Note */}
              <div>
                <label htmlFor="ranger-note" className="text-xs font-bold text-slate-800">
                  Field Note (Optional)
                </label>
                <textarea
                  id="ranger-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What did you see on the ground? (e.g. felled cedar, burnt grass, intact trees)..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-mau-deep"
                />
              </div>
            </div>

            {/* Equal-Level Unbiased Cause Selector + Single Primary Confirm Button */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="mb-2 text-xs font-bold text-slate-800">
                1. Select What Caused This Alert
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CAUSE_CHOICES.map((choice) => {
                  const active = selectedCause === choice.id;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => setSelectedCause(choice.id)}
                      className={`rounded-xl border px-2 py-2.5 text-center transition ${
                        active
                          ? 'border-mau-deep bg-emerald-50 text-mau-deep ring-2 ring-mau-emerald/40'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{choice.label}</div>
                      <div className="mt-0.5 text-[10px] leading-tight text-slate-500">
                        {choice.hint}
                      </div>
                    </button>
                  );
                })}
              </div>

              {submittedMsg && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-mau-deep">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{submittedMsg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={!selectedCause}
                onClick={handleSendConfirmation}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mau-deep px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-mau-emerald disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Send className="h-4 w-4" />
                Send Confirmation to Coordinator
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
