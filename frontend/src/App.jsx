import React, { useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { OtpLoginModal } from './components/OtpLoginModal';
import { CommandCenter } from './components/CommandCenter';
import { RangerFieldView } from './components/RangerFieldView';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function App() {
  const [screen, setScreen] = useState('landing'); // 'landing' | 'login' | 'coordinator' | 'ranger'
  const [user, setUser] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [pilotOverlay, setPilotOverlay] = useState(null);
  const [ndviLayer, setNdviLayer] = useState(null);
  const [hansenLayer, setHansenLayer] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [apiOnline, setApiOnline] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadContractData() {
      try {
        // Try live FastAPI backend first; fall back seamlessly to static /data/*
        let alertsJson = null;
        let metricsJson = null;
        let usingApi = false;

        try {
          const [apiPreds, apiMetrics] = await Promise.all([
            fetch(`${API_BASE}/api/predictions?scope=complex`, { signal: AbortSignal.timeout(1200) }),
            fetch(`${API_BASE}/api/metrics?scope=complex`, { signal: AbortSignal.timeout(1200) }),
          ]);
          if (apiPreds.ok && apiMetrics.ok) {
            alertsJson = await apiPreds.json();
            metricsJson = await apiMetrics.json();
            usingApi = true;
          }
        } catch {
          usingApi = false;
        }

        if (!usingApi) {
          const [alertsRes, metricsRes] = await Promise.all([
            fetch('/data/mau_deforestation_2023_2026.geojson'),
            fetch('/data/mau_summary_metrics.json'),
          ]);
          alertsJson = await alertsRes.json();
          metricsJson = await metricsRes.json();
        }

        const [ndviRes, hansenRes] = await Promise.all([
          fetch('/data/ndvi_baseline.geojson'),
          fetch('/data/hansen_reference.geojson'),
        ]);
        const [ndviJson, hansenJson] = await Promise.all([ndviRes.json(), hansenRes.json()]);

        let boundsJson = null;
        try {
          const boundsRes = await fetch('/data/mau_pilot_bounds.json');
          if (boundsRes.ok) boundsJson = await boundsRes.json();
        } catch {
          boundsJson = null;
        }

        if (!active) return;
        const features = (alertsJson.features || []).map((f) => {
          const props = f.properties || {};
          const conf = Number(props.confidence_score || 0);
          const votes = Number(props.consensus_votes ?? 2);
          const autoDispatched =
            props.auto_dispatched !== undefined ? props.auto_dispatched : conf >= 0.85 && votes >= 2;
          return {
            ...f,
            properties: {
              ...props,
              status: props.status || 'unverified',
              auto_dispatched: autoDispatched,
              sms_dispatched: props.sms_dispatched ?? autoDispatched,
            },
          };
        });

        setApiOnline(usingApi);
        setAlerts(features);
        setMetrics(metricsJson);
        setPilotOverlay(boundsJson);
        setNdviLayer(ndviJson);
        setHansenLayer(hansenJson);
        if (features.length) {
          setSelectedId(features[0].properties.polygon_id);
        }
      } catch (err) {
        console.error('Failed to load MauWatch GeoJSON/metrics data:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadContractData();
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = (sessionUser) => {
    setUser(sessionUser);
    setScreen(sessionUser.role === 'ranger' ? 'ranger' : 'coordinator');
  };

  const handleExploreDemo = () => {
    if (!user) {
      setUser({
        role: 'coordinator',
        phone: '+254 712 884 210',
        name: 'Wanjiku Kamau',
        roleLabel: 'Station Coordinator',
      });
    }
    setScreen('coordinator');
  };

  const handleUpdateStatus = async (polygonId, nextStatus, fieldNote = undefined) => {
    setAlerts((prev) =>
      prev.map((feature) => {
        if (feature.properties.polygon_id !== polygonId) return feature;
        return {
          ...feature,
          properties: {
            ...feature.properties,
            status: nextStatus,
            ...(fieldNote !== undefined ? { field_note: fieldNote } : {}),
          },
        };
      })
    );

    if (apiOnline) {
      try {
        await fetch(`${API_BASE}/api/alerts/${polygonId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: nextStatus,
            field_note: fieldNote,
            verified_by: user?.name || 'Field Ranger',
          }),
        });
      } catch {
        // Optimistic UI state already updated
      }
    }
  };

  const handleDispatchSms = async (polygonId) => {
    setAlerts((prev) =>
      prev.map((feature) =>
        feature.properties.polygon_id === polygonId
          ? {
              ...feature,
              properties: { ...feature.properties, sms_dispatched: true },
            }
          : feature
      )
    );

    if (apiOnline) {
      try {
        await fetch(`${API_BASE}/api/alerts/${polygonId}/dispatch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ranger_phone: user?.phone || '+254712884210' }),
        });
      } catch {
        // Simulated SMS toast still confirms dispatch in UI
      }
    }
  };

  if (loading && screen !== 'landing' && screen !== 'login') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-mau-deep">
        Loading Eastern Mau satellite layers...
      </div>
    );
  }

  if (screen === 'landing') {
    return (
      <LandingPage
        onExploreDemo={handleExploreDemo}
        onOpenLogin={() => setScreen('login')}
      />
    );
  }

  if (screen === 'login') {
    return (
      <OtpLoginModal
        apiBase={apiOnline ? API_BASE : null}
        onBack={() => setScreen('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (screen === 'ranger') {
    return (
      <RangerFieldView
        user={user}
        alerts={alerts}
        pilotOverlay={pilotOverlay}
        selectedId={selectedId}
        onSelectAlert={setSelectedId}
        onUpdateStatus={handleUpdateStatus}
        onSwitchToCoordinator={() => setScreen('coordinator')}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  return (
    <CommandCenter
      user={user}
      alerts={alerts}
      metrics={metrics}
      pilotOverlay={pilotOverlay}
      ndviLayer={ndviLayer}
      hansenLayer={hansenLayer}
      apiOnline={apiOnline}
      selectedId={selectedId}
      onSelectAlert={setSelectedId}
      onUpdateStatus={handleUpdateStatus}
      onDispatchSms={handleDispatchSms}
      onSwitchToRanger={() => setScreen('ranger')}
      onBackToLanding={() => setScreen('landing')}
      onLogout={() => {
        setUser(null);
        setScreen('landing');
      }}
    />
  );
}
