import { useState } from 'react';
import { Clipboard, Info, LogOut, RefreshCw, Settings2, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { useDashboard } from '../context/DashboardContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../components/Toast';
import { copyText } from '../lib/clipboard';
import { Card, CardHeader, PageHeader } from '../components/ui';
import { formatUptime, relativeTime } from '../lib/format';

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (value: boolean) => void; label: string; description: string }) {
  return (
    <div className="setting-row">
      <div><strong>{label}</strong><span>{description}</span></div>
      <button
        className={`toggle ${checked ? 'toggle--on' : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

export function Settings() {
  const { preferences, update } = usePreferences();
  const { snapshot, refresh, refreshing, lastUpdated, error } = useDashboard();
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const meta = snapshot!.meta;

  async function copyDashboardUrl() {
    const copied = await copyText(`${window.location.origin}/dashboard`);
    if (copied) {
      setCopied(true);
      notify('Dashboard URL copied');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      notify('Unable to copy URL in this browser');
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="SETTINGS"
        title="Settings"
        description="Dashboard preferences and session details. Changes are saved on this device."
      />

      <div className="settings-grid">
        <Card>
          <CardHeader title="Data & refresh" subtitle="Control how statistics are collected" action={<RefreshCw size={19} />} />
          <Toggle
            checked={preferences.autoRefresh}
            onChange={(autoRefresh) => update({ autoRefresh })}
            label="Automatic refresh"
            description="Poll the backend on the interval below. Manual refresh always works."
          />
          <div className="setting-row setting-row--select">
            <div><strong>Refresh interval</strong><span>How often new statistics are requested.</span></div>
            <select
              value={preferences.intervalMs}
              onChange={(event) => update({ intervalMs: Number(event.target.value) })}
              aria-label="Refresh interval"
            >
              <option value={10000}>10 seconds</option>
              <option value={15000}>15 seconds</option>
              <option value={30000}>30 seconds</option>
              <option value={60000}>60 seconds</option>
            </select>
          </div>
          <div className="setting-row setting-row--action">
            <div><strong>Last update</strong><span>{lastUpdated ? relativeTime(new Date(lastUpdated).toISOString()) : 'Not yet loaded'}{error ? ' · connection issue' : ''}</span></div>
            <button className="small-button" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> Refresh now
            </button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Appearance" subtitle="Interface behaviour on this browser" action={<Settings2 size={19} />} />
          <Toggle
            checked={preferences.reducedMotion}
            onChange={(reducedMotion) => update({ reducedMotion })}
            label="Reduced motion"
            description="Disable ambient animations and transitions."
          />
          <Toggle
            checked={preferences.compact}
            onChange={(compact) => update({ compact })}
            label="Compact density"
            description="Reduce card padding to fit more information on screen."
          />
        </Card>

        <Card>
          <CardHeader title="Session & security" subtitle="Access to this dashboard" action={<ShieldCheck size={19} />} />
          <div className="setting-row setting-row--action">
            <div><strong>Dashboard URL</strong><span>Copy the address used to reach this dashboard.</span></div>
            <button className="small-button" onClick={() => void copyDashboardUrl()}>
              <Clipboard size={14} /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="setting-row setting-row--action">
            <div><strong>Sign out</strong><span>End the current authenticated session.</span></div>
            <button className="small-button small-button--danger" onClick={() => void api.logout().finally(() => window.location.reload())}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
          <p className="setting-note">Authentication is handled by a signed, HTTP-only cookie. Passwords and secrets are never sent to the browser.</p>
        </Card>

        <Card>
          <CardHeader title="About" subtitle="Running application details" action={<Info size={19} />} />
          <div className="info-rows">
            <div className="info-row"><span>Application</span><strong>{meta.name} v{meta.version}</strong></div>
            <div className="info-row"><span>Backend runtime</span><strong>Node.js {meta.node}</strong></div>
            <div className="info-row"><span>Backend uptime</span><strong>{formatUptime(meta.uptimeSeconds)}</strong></div>
            <div className="info-row"><span>Source</span><strong>github.com/TheodorRO1/Immich-Dashboard</strong></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
