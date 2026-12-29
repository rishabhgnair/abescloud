import { useCallback, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from './api.js';
import LoginForm from './components/LoginForm.jsx';
import HostDashboard from './components/HostDashboard.jsx';
import CreateVmForm from './components/CreateVmForm.jsx';
import VmTable from './components/VmTable.jsx';
import EventLog from './components/EventLog.jsx';
import BillingPanel from './components/BillingPanel.jsx';
import HeatmapPanel from './components/HeatmapPanel.jsx';
import TabNav from './components/TabNav.jsx';
import Banner from './components/Banner.jsx';
import WakingScreen from './components/WakingScreen.jsx';
import Footer from './components/Footer.jsx';
import RatesBadge from './components/RatesBadge.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('hosts');
  const [hostsData, setHostsData] = useState({
    hosts: [],
    summary: null,
    placementPolicy: 'best_fit'
  });
  const [vms, setVms] = useState([]);
  const [images, setImages] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [events, setEvents] = useState([]);
  const [publicConfig, setPublicConfig] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [migrateTargets, setMigrateTargets] = useState({});
  const [checkingSession, setCheckingSession] = useState(true);
  const [waking, setWaking] = useState(false);
  const [bootError, setBootError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyVmId, setBusyVmId] = useState(null);

  const boot = useCallback(async () => {
    setCheckingSession(true);
    setBootError('');
    setWaking(false);
    const wakeTimer = setTimeout(() => setWaking(true), 1500);
    try {
      await apiRequest('/health');
      const cfg = await apiRequest('/api/config/public');
      setPublicConfig(cfg);
      if (getToken()) {
        const me = await apiRequest('/api/auth/me');
        setUser(me.user);
      }
    } catch (err) {
      if (err.status === 401) {
        setToken(null);
      } else {
        setBootError(err.message);
      }
    } finally {
      clearTimeout(wakeTimer);
      setWaking(false);
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    boot();
  }, [boot]);

  const loadConsole = useCallback(async () => {
    try {
      const [hData, vData, iData, tData, eData] = await Promise.all([
        apiRequest('/api/hosts'),
        apiRequest('/api/vms'),
        apiRequest('/api/images'),
        apiRequest('/api/tenants'),
        apiRequest('/api/events?limit=100')
      ]);
      setHostsData(hData);
      setVms(vData.vms);
      setImages(iData.images);
      setTenants(tData.tenants);
      setEvents(eData.events);
      setRefreshKey((k) => k + 1);
      setError('');
    } catch (err) {
      if (err.status === 401) {
        setToken(null);
        setUser(null);
      } else {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadConsole();
    }
  }, [user, loadConsole]);

  function handleLogout() {
    setToken(null);
    setUser(null);
    setActiveTab('hosts');
    setHostsData({ hosts: [], summary: null, placementPolicy: 'best_fit' });
    setVms([]);
    setImages([]);
    setTenants([]);
    setEvents([]);
    setMigrateTargets({});
    setNotice('');
    setError('');
  }

  async function runVmAction(vm, action, extra = {}) {
    setBusyVmId(vm.id);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/vms/${vm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...extra })
      });
      if (action === 'start' && res.autoMigrated) {
        setNotice(
          `Restarted "${vm.name}" — auto-migrated from host-${res.fromHostId} to host-${res.toHostId} (${res.policy}).`
        );
      } else if (action === 'migrate') {
        setNotice(
          `Live migrated "${vm.name}" from host-${res.fromHostId} to host-${res.toHostId}.`
        );
      } else {
        setNotice(`VM "${vm.name}" action "${action}" completed.`);
      }
      await loadConsole();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyVmId(null);
    }
  }

  function renderVmActions(vm) {
    if (vm.status === 'terminated') {
      return <small style={{ color: '#64748b' }}>Final</small>;
    }
    const disabled = busyVmId === vm.id;
    const otherHosts = hostsData.hosts.filter((h) => h.id !== vm.hostId);
    const chosenTarget = migrateTargets[vm.id] || otherHosts[0]?.id || '';
    return (
      <div className="action-row">
        {vm.status === 'running' && (
          <button className="btn sm" disabled={disabled} onClick={() => runVmAction(vm, 'stop')}>
            Stop
          </button>
        )}
        {vm.status === 'stopped' && (
          <button
            className="btn sm primary"
            disabled={disabled}
            onClick={() => runVmAction(vm, 'start')}
          >
            Start
          </button>
        )}
        {user.role === 'admin' && vm.status === 'running' && otherHosts.length > 0 && (
          <>
            <select
              className="btn sm"
              value={chosenTarget}
              onChange={(e) =>
                setMigrateTargets((prev) => ({ ...prev, [vm.id]: Number(e.target.value) }))
              }
            >
              {otherHosts.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            <button
              className="btn sm"
              disabled={disabled}
              onClick={() => runVmAction(vm, 'migrate', { targetHostId: Number(chosenTarget) })}
            >
              Migrate
            </button>
          </>
        )}
        <button
          className="btn sm danger"
          disabled={disabled}
          onClick={() => runVmAction(vm, 'terminate')}
        >
          Terminate
        </button>
      </div>
    );
  }

  const tabs = [
    { id: 'hosts', label: 'Hosts', count: hostsData.hosts.length },
    { id: 'vms', label: 'Virtual Machines', count: vms.length },
    { id: 'events', label: 'Event Log', count: events.length },
    { id: 'heatmap', label: 'Heatmap' },
    { id: 'billing', label: 'Billing' }
  ];

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1 style={{ margin: 0 }}>AbesCloud</h1>
          <small style={{ color: '#4a5568' }}>Mini IaaS Console — Problem 1: NimbusLab</small>
        </div>
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="badge">
              {user.name} ({user.role})
            </span>
            <button className="btn" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        )}
      </header>

      {(checkingSession || bootError) && (
        <WakingScreen waking={waking} error={bootError} onRetry={boot} />
      )}

      {!checkingSession && !bootError && !user && <LoginForm onLogin={setUser} />}

      {!checkingSession && !bootError && user && (
        <>
          <RatesBadge config={publicConfig} />
          <TabNav tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
          <Banner type="error" message={error} onClose={() => setError('')} />
          <Banner type="success" message={notice} onClose={() => setNotice('')} />

          {activeTab === 'hosts' && (
            <HostDashboard
              hosts={hostsData.hosts}
              summary={hostsData.summary}
              placementPolicy={hostsData.placementPolicy}
              isAdmin={user.role === 'admin'}
              onRefresh={loadConsole}
            />
          )}

          {activeTab === 'vms' && (
            <>
              <CreateVmForm
                images={images}
                tenants={tenants}
                user={user}
                onCreated={loadConsole}
              />
              <VmTable vms={vms} renderActions={renderVmActions} />
            </>
          )}

          {activeTab === 'events' && <EventLog events={events} />}

          {activeTab === 'heatmap' && <HeatmapPanel refreshKey={refreshKey} />}

          {activeTab === 'billing' && (
            <BillingPanel tenants={tenants} user={user} refreshKey={refreshKey} />
          )}
        </>
      )}
      <Footer />
    </main>
  );
}
