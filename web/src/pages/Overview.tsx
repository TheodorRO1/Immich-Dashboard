import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Cpu,
  HardDrive,
  Images,
  MemoryStick,
  Server,
  ArrowRight,
} from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { RadialGauge, Sparkline } from '../components/charts';
import { Card, CardHeader, PageHeader, StatusDot, StatusPill, Unavailable } from '../components/ui';
import { formatBytes, formatRate, formatUptime, percentLabel } from '../lib/format';
import { usePreferences } from '../context/PreferencesContext';

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  spark,
  color,
  progress,
  to,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Cpu;
  spark?: number[];
  color?: string;
  progress?: number;
  to: string;
}) {
  return (
    <Link to={to} className="metric-card">
      <div className="metric-card__top">
        <span className="metric-card__icon"><Icon size={17} /></span>
        <ArrowUpRight size={15} className="metric-card__arrow" />
      </div>
      <span className="metric-card__label">{label}</span>
      <strong className="metric-card__value">{value}</strong>
      <span className="metric-card__detail">{detail}</span>
      {spark && <Sparkline values={spark} color={color} height={40} />}
      {progress !== undefined && (
        <div className="metric-card__progress">
          <div className="progress"><div className="progress__fill" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} /></div>
        </div>
      )}
    </Link>
  );
}

export function Overview() {
  const { snapshot, history } = useDashboard();
  const { preferences } = usePreferences();
  const s = snapshot!;
  const health = s.services.total > 0 ? Math.round((s.services.running / s.services.total) * 100) : 0;
  const storage = s.storage;
  const immichUp = s.immich.available && s.immich.status === 'healthy';

  return (
    <div className="page">
      <PageHeader
        eyebrow="OVERVIEW"
        title="Server overview"
        description="A live snapshot of your server, services and storage."
      />

      <section className="hero card card--glow">
        <div className="hero__copy">
          <span className="hero__badge">
            <StatusDot status={s.server.status} pulse />
            {s.server.status === 'online' ? 'Server online' : 'Server offline'}
          </span>
          <h2>{s.server.hostname}</h2>
          <p className="hero__subtitle">{s.server.os} · Uptime {formatUptime(s.server.uptimeSeconds)}</p>
          <div className="hero__facts">
            <div><span>Services healthy</span><strong>{s.services.running} / {s.services.total}</strong></div>
            <div><span>Immich</span><strong>{immichUp ? 'Available' : 'Unavailable'}</strong></div>
            <div><span>ngrok</span><strong>{s.ngrok.status === 'connected' ? 'Connected' : s.ngrok.status === 'disconnected' ? 'Disconnected' : 'Unknown'}</strong></div>
          </div>
          <div className="hero__actions">
            <Link to="/services" className="button button--primary">View services <ArrowRight size={16} /></Link>
            <a className="button button--ghost" href={s.immich.publicUrl || '/'} target="_blank" rel="noopener noreferrer">
              Open Immich <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className="hero__visual">
          <RadialGauge value={health} size={176} label={`${health}%`} sublabel="services healthy" />
          <span className="hero__visual-caption">Overall service health</span>
        </div>
      </section>

      <div className="metric-grid">
        <MetricCard
          label="CPU utilization"
          value={percentLabel(s.cpu.usage)}
          detail={`${s.cpu.cores} cores · ${s.cpu.threads} threads`}
          icon={Cpu}
          spark={history.cpu}
          color="#9293ff"
          to="/system"
        />
        <MetricCard
          label="Memory usage"
          value={percentLabel(s.memory.percent)}
          detail={`${formatBytes(s.memory.used)} of ${formatBytes(s.memory.total)}`}
          icon={MemoryStick}
          spark={history.memory}
          color="#4cc9f0"
          to="/system"
        />
        <MetricCard
          label="HDD storage"
          value={percentLabel(storage.percent)}
          detail={storage.available ? `${formatBytes(storage.free)} available on ${storage.mount}` : 'Storage data unavailable'}
          icon={HardDrive}
          progress={storage.percent ?? 0}
          to="/storage"
        />
        <MetricCard
          label="Network activity"
          value={formatRate(s.network.rxRate + s.network.txRate)}
          detail={`↓ ${formatRate(s.network.rxRate)}  ↑ ${formatRate(s.network.txRate)}`}
          icon={Activity}
          spark={history.rx.length ? history.rx : [s.network.rxRate]}
          color="#43d9a8"
          to="/system"
        />
      </div>

      <div className="split-grid">
        <Card className="services-summary">
          <CardHeader
            title="Services"
            subtitle={`${s.services.running} of ${s.services.total} running or healthy`}
            action={<Link to="/services" className="text-link">View all <ArrowRight size={14} /></Link>}
          />
          <div className="service-list">
            {s.services.items.slice(0, 5).map((service) => (
              <div className="service-list__row" key={service.id}>
                <span className="service-list__dot"><StatusDot status={service.status} /></span>
                <span className="service-list__name">{service.name}</span>
                <StatusPill status={service.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="immich-card" glow>
          <CardHeader title="Immich" subtitle="Your photo library" action={<Images size={20} />} />
          {!s.immich.available ? (
            <Unavailable title="Immich status unavailable" detail="The local Immich endpoint could not be reached." />
          ) : (
            <>
              <div className="immich-card__status">
                <StatusPill status={immichUp ? 'healthy' : 'unhealthy'} label={immichUp ? 'Available' : 'Unavailable'} />
                <span>{s.immich.version ? `Version ${s.immich.version}` : 'Version unavailable'}</span>
              </div>
              <p className="immich-card__copy">Your existing Immich installation runs independently. This dashboard only reads its public status endpoint.</p>
              <a className="button button--primary" href={s.immich.publicUrl || '/'} target="_blank" rel="noopener noreferrer">
                Open Immich <ArrowUpRight size={16} />
              </a>
            </>
          )}
        </Card>
      </div>

      <div className="footer-note">
        <Server size={14} />
        <span>Refreshing every {Math.round(preferences.intervalMs / 1000)}s · All metrics are collected from the server, never simulated.</span>
      </div>
    </div>
  );
}
