import { Database, HardDrive, Info, Layers3, MoveUpRight, Save } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { RadialGauge } from '../components/charts';
import { Card, CardHeader, PageHeader, Unavailable } from '../components/ui';
import { formatBytes, relativeTime } from '../lib/format';

function Detail({ icon: Icon, label, value }: { icon: typeof HardDrive; label: string; value: string }) {
  return (
    <div className="detail-tile">
      <span className="detail-tile__icon"><Icon size={17} /></span>
      <span className="detail-tile__label">{label}</span>
      <strong className="detail-tile__value">{value}</strong>
    </div>
  );
}

export function Storage() {
  const { snapshot } = useDashboard();
  const storage = snapshot!.storage;

  return (
    <div className="page">
      <PageHeader
        eyebrow="STORAGE"
        title="Storage"
        description={`Filesystem usage for the mounted HDD at ${storage.mount}.`}
      />

      {!storage.available || storage.total === null ? (
        <Card><Unavailable title="Storage statistics unavailable" detail={storage.reason || 'The configured mount could not be read.'} /></Card>
      ) : (
        <>
          <div className="storage-hero card card--glow">
            <div className="storage-hero__gauge">
              <RadialGauge
                value={storage.percent ?? 0}
                size={210}
                stroke={15}
                label={`${storage.percent ?? 0}%`}
                sublabel="used"
              />
            </div>
            <div className="storage-hero__content">
              <span className="eyebrow">MOUNTED VOLUME</span>
              <h2>{storage.mount}</h2>
              <div className="storage-hero__bar">
                <div className="progress"><div className="progress__fill" style={{ width: `${storage.percent ?? 0}%` }} /></div>
                <div className="storage-hero__legend">
                  <span><i className="legend-dot legend-dot--used" />Used {formatBytes(storage.used)}</span>
                  <span><i className="legend-dot legend-dot--free" />Free {formatBytes(storage.free)}</span>
                </div>
              </div>
              <span className="muted">Updated {relativeTime(storage.timestamp)}</span>
            </div>
          </div>

          <div className="detail-grid">
            <Detail icon={HardDrive} label="Total capacity" value={formatBytes(storage.total)} />
            <Detail icon={MoveUpRight} label="Used" value={formatBytes(storage.used)} />
            <Detail icon={Save} label="Available" value={formatBytes(storage.free)} />
            <Detail icon={Layers3} label="Filesystem" value={storage.filesystem || 'Unavailable'} />
          </div>

          <Card>
            <CardHeader title="About this volume" subtitle="What this measurement represents" />
            <div className="info-rows">
              <div><Info size={16} /><span><strong>Filesystem usage</strong> — reported by the operating system for the mount point {storage.mount}.</span></div>
              <div><Database size={16} /><span><strong>Application data</strong> — Immich stores its library and database on this volume. Per-library sizes are intentionally not scanned to avoid heavy disk I/O.</span></div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
