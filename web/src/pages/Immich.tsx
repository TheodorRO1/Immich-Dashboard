import { ArrowUpRight, Check, Clipboard, Images, Info, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { useToast } from '../components/Toast';
import { copyText } from '../lib/clipboard';
import { Card, CardHeader, PageHeader, StatusPill } from '../components/ui';
import { relativeTime } from '../lib/format';

export function Immich() {
  const { snapshot } = useDashboard();
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const immich = snapshot!.immichDetail;
  const healthy = immich.status === 'healthy';

  async function copyUrl() {
    if (!immich.publicUrl) return;
    const copied = await copyText(immich.publicUrl);
    if (copied) {
      setCopied(true);
      notify('Immich URL copied');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      notify('Unable to copy URL in this browser');
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="IMMICH"
        title="Immich"
        description="Status and quick access for your existing photo library."
      />

      <section className="immich-hero card card--glow">
        <div className="immich-hero__mark"><Images size={34} /></div>
        <div className="immich-hero__content">
          <span className="eyebrow">EXTERNAL SERVICE</span>
          <h2>Immich installation</h2>
          <p>Your photos stay in Immich. This page only reports availability and links to it.</p>
          <div className="immich-hero__meta">
            <StatusPill status={healthy ? 'healthy' : 'unhealthy'} label={healthy ? 'Available' : 'Unavailable'} />
            <span>{immich.version ? `Version ${immich.version}` : 'Version unavailable'}</span>
            <span className="muted">Checked {relativeTime(immich.timestamp)}</span>
          </div>
          {immich.reason && !healthy && <p className="immich-hero__reason">{immich.reason}</p>}
          <div className="immich-hero__actions">
            <a className="button button--primary" href={immich.publicUrl || '/'} target="_blank" rel="noopener noreferrer">
              Open Immich <ArrowUpRight size={16} />
            </a>
            <button className="button button--ghost" onClick={() => void copyUrl()} disabled={!immich.publicUrl}>
              {copied ? <Check size={16} /> : <Clipboard size={16} />}
              {copied ? 'Copied' : 'Copy URL'}
            </button>
          </div>
        </div>
      </section>

      <div className="split-grid">
        <Card>
          <CardHeader title="Connection" subtitle="How the dashboard checks Immich" />
          <div className="info-rows">
            <div className="info-row"><span>Public URL</span><strong className="truncate">{immich.publicUrl || 'Not configured'}</strong></div>
            <div className="info-row"><span>Availability</span><strong>{immich.status}</strong></div>
            <div className="info-row"><span>Version</span><strong>{immich.version || 'Unavailable'}</strong></div>
            <div className="info-row"><span>Last check</span><strong>{new Date(immich.timestamp).toLocaleString()}</strong></div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Boundaries" subtitle="What this dashboard will not do" />
          <div className="boundary-list">
            <div><LockKeyhole size={17} /><span>No database access or modifications.</span></div>
            <div><Info size={17} /><span>No changes to Immich authentication or configuration.</span></div>
            <div><Images size={17} /><span>No media indexing, uploads or downloads through the dashboard.</span></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
