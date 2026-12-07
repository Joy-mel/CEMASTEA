import React, { useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { OtpLoginModal } from './components/OtpLoginModal';
import { CommandCenter } from './components/CommandCenter';
import { RangerFieldView } from './components/RangerFieldView';

export default function App() {
  const [screen, setScreen] = useState('landing'); // 'landing' | 'login' | 'coordinator' | 'ranger'
  const [user, setUser] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [ndviLayer, setNdviLayer] = useState(null);
  const [hansenLayer, setHansenLayer] = useState(null);
  const [selectedId, setSelectedId] = useState('MAU-01');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadContractData() {
      try {
        const [alertsRes, metricsRes, ndviRes, hansenRes] = await Promise.all([
          fetch('/data/mau_deforestation_2023_2026.geojson'),
          fetch('/data/mau_summary_metrics.json'),
          fetch('/data/ndvi_baseline.geojson'),
          fetch('/data/hansen_reference.geojson'),
        ]);
        const [alertsJson, metricsJson, ndviJson, hansenJson] = await Promise.all([
          alertsRes.json(),
          metricsRes.json(),
          ndviRes.json(),
          hansenRes.json(),
        ]);

        if (!active) return;
        setAlerts(alertsJson.features || []);
        setMetrics(metricsJson);
        setNdviLayer(ndviJson);
        setHansenLayer(hansenJson);
        if (alertsJson.features?.length) {
          setSelectedId(alertsJson.features[0].properties.polygon_id);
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

  const handleUpdateStatus = (polygonId, nextStatus, fieldNote = undefined) => {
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
  };

  const handleDispatchSms = (polygonId) => {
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
      ndviLayer={ndviLayer}
      hansenLayer={hansenLayer}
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
