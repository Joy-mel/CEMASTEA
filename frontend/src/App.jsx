import React, { useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { OtpLoginModal } from './components/OtpLoginModal';
import { CommandCenter } from './components/CommandCenter';
import { RangerFieldView } from './components/RangerFieldView';
import { NgoWorkspace } from './components/NgoWorkspace';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const DEFAULT_RANGERS = [
  { user_id: 'RNG-04', name: 'Ranger Kiprop', phone: '+254712884210', sector: 'Njoro Sector', pending_count: 5, verified_count: 0 },
  { user_id: 'RNG-07', name: 'Ranger Chebet', phone: '+254722410319', sector: 'Molo Sector', pending_count: 21, verified_count: 0 },
  { user_id: 'RNG-09', name: 'Ranger Mutai', phone: '+254733908142', sector: 'Mara Sector', pending_count: 19, verified_count: 0 },
  { user_id: 'RNG-11', name: 'Ranger Korir', phone: '+254701552884', sector: 'Sondu Sector', pending_count: 0, verified_count: 0 },
];

const DEMO_USERS = {
  ranger: {
    user_id: 'RNG-04',
    name: 'Ranger Kiprop',
    phone: '+254 712 884 210',
    role: 'ranger',
    roleLabel: 'Field Ranger',
    station_or_org: 'Eastern Mau Station',
    sector: 'Njoro Sector',
  },
  coordinator: {
    user_id: 'CRD-01',
    name: 'Wanjiku Kamau',
    phone: '+254 711 220 330',
    role: 'coordinator',
    roleLabel: 'Station Coordinator',
    station_or_org: 'Eastern Mau Station',
    sector: 'All Mau Sectors',
  },
  ngo: {
    user_id: 'NGO-02',
    name: 'Amina K.',
    phone: '+254 720 991 100',
    role: 'ngo',
    roleLabel: 'NGO Officer',
    station_or_org: 'WWF-Kenya / Mau Agroforestry',
    sector: 'Eastern Mau Buffer',
  },
};

export default function App() {
  const [screen, setScreen] = useState('landing'); // 'landing' | 'login' | 'coordinator' | 'ranger' | 'ngo'
  const [user, setUser] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [rangers, setRangers] = useState(DEFAULT_RANGERS);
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
        let alertsJson = null;
        let metricsJson = null;
        let rangersJson = null;
        let usingApi = false;

        try {
          const [apiPreds, apiMetrics, apiRangers] = await Promise.all([
            fetch(`${API_BASE}/api/predictions?scope=complex`, { signal: AbortSignal.timeout(1200) }),
            fetch(`${API_BASE}/api/metrics?scope=complex`, { signal: AbortSignal.timeout(1200) }),
            fetch(`${API_BASE}/api/rangers`, { signal: AbortSignal.timeout(1200) }),
          ]);
          if (apiPreds.ok && apiMetrics.ok) {
            alertsJson = await apiPreds.json();
            metricsJson = await apiMetrics.json();
            if (apiRangers.ok) rangersJson = await apiRangers.json();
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
              assigned_ranger_id: props.assigned_ranger_id || 'RNG-04',
              auto_dispatched: autoDispatched,
              sms_dispatched: props.sms_dispatched ?? autoDispatched,
            },
          };
        });

        setApiOnline(usingApi);
        setAlerts(features);
        if (rangersJson?.length) setRangers(rangersJson);
        setMetrics(metricsJson);
        setPilotOverlay(boundsJson);
        setNdviLayer(ndviJson);
        setHansenLayer(hansenJson);
        if (features.length) {
          setSelectedId(features[0].properties.polygon_id);
        }
      } catch (err) {
        console.error('Failed to load MauWatch data:', err);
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
    setScreen(sessionUser.role);
  };

  const handleSwitchRole = (nextRole) => {
    setUser((prev) => (prev?.role === nextRole ? prev : DEMO_USERS[nextRole]));
    setScreen(nextRole);
  };

  const handleAssignRanger = async (polygonId, rangerId) => {
    setAlerts((prev) =>
      prev.map((f) =>
        f.properties.polygon_id === polygonId
          ? { ...f, properties: { ...f.properties, assigned_ranger_id: rangerId } }
          : f
      )
    );
    if (apiOnline) {
      try {
        await fetch(`${API_BASE}/api/alerts/${polygonId}/assign`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ranger_id: rangerId }),
        });
      } catch {
        // Optimistic update preserved
      }
    }
  };

  const handleUpdateStatus = async (polygonId, nextStatus, fieldNote = undefined) => {
    const verifier = user ? `${user.name} (${user.user_id || 'RNG-04'})` : 'Ranger Kiprop (RNG-04)';
    const verifiedAt = new Date().toISOString().slice(0, 10);
    setAlerts((prev) =>
      prev.map((feature) => {
        if (feature.properties.polygon_id !== polygonId) return feature;
        return {
          ...feature,
          properties: {
            ...feature.properties,
            status: nextStatus,
            verified_by: verifier,
            verified_at: verifiedAt,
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
            verified_by: verifier,
          }),
        });
      } catch {
        // Optimistic state preserved
      }
    }
  };

  const handleDispatchSms = async (polygonId, rangerId = 'RNG-04', rangerPhone = '+254712884210') => {
    setAlerts((prev) =>
      prev.map((feature) =>
        feature.properties.polygon_id === polygonId
          ? {
              ...feature,
              properties: {
                ...feature.properties,
                sms_dispatched: true,
                assigned_ranger_id: rangerId,
              },
            }
          : feature
      )
    );

    if (apiOnline) {
      try {
        await fetch(`${API_BASE}/api/alerts/${polygonId}/dispatch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ranger_id: rangerId, ranger_phone: rangerPhone }),
        });
      } catch {
        // Simulated SMS toast confirms dispatch
      }
    }
  };

  const handleAddRanger = async ({ name, phone, sector }) => {
    if (apiOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/rangers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, sector }),
        });
        if (res.ok) {
          const created = await res.json();
          setRangers((prev) => [...prev, created]);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    setRangers((prev) => [
      ...prev,
      {
        user_id: `RNG-${prev.length + 12}`,
        name,
        phone,
        sector,
        pending_count: 0,
        verified_count: 0,
      },
    ]);
  };

  if (loading && screen !== 'landing' && screen !== 'login') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-mau-deep">
        Loading MauWatch satellite &amp; SQLite data...
      </div>
    );
  }

  if (screen === 'landing') {
    return (
      <LandingPage
        onExploreDemo={() => handleSwitchRole('coordinator')}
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
        user={user || DEMO_USERS.ranger}
        alerts={alerts}
        pilotOverlay={pilotOverlay}
        selectedId={selectedId}
        onSelectAlert={setSelectedId}
        onUpdateStatus={handleUpdateStatus}
        onSwitchRole={handleSwitchRole}
        onBackToLanding={() => setScreen('landing')}
      />
    );
  }

  if (screen === 'ngo') {
    return (
      <NgoWorkspace
        user={user || DEMO_USERS.ngo}
        apiBase={apiOnline ? API_BASE : null}
        alerts={alerts}
        onSwitchRole={handleSwitchRole}
        onBackToLanding={() => setScreen('landing')}
        onLogout={() => {
          setUser(null);
          setScreen('landing');
        }}
      />
    );
  }

  return (
    <CommandCenter
      user={user || DEMO_USERS.coordinator}
      alerts={alerts}
      rangers={rangers}
      metrics={metrics}
      pilotOverlay={pilotOverlay}
      ndviLayer={ndviLayer}
      hansenLayer={hansenLayer}
      apiBase={apiOnline ? API_BASE : null}
      selectedId={selectedId}
      onSelectAlert={setSelectedId}
      onAssignRanger={handleAssignRanger}
      onDispatchSms={handleDispatchSms}
      onAddRanger={handleAddRanger}
      onSwitchRole={handleSwitchRole}
      onBackToLanding={() => setScreen('landing')}
      onLogout={() => {
        setUser(null);
        setScreen('landing');
      }}
    />
  );
}
