import { Activity, ArrowDownLeft, ArrowUpRight, Cpu, MemoryStick, Monitor, Timer } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { CoreBars, ProgressBar, RadialGauge, Sparkline } from '../components/charts';
import { Card, CardHeader, PageHeader } from '../components/ui';
import { formatBytes, formatRate, formatUptime } from '../lib/format';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function System() {
  const { snapshot, history } = useDashboard();
  const s = snapshot!.system;
  const cpu = s.cpu;
  const mem = s.memory;
  const net = s.network;

  return (
    <div className="page">
      <PageHeader
        eyebrow="SYSTEM"
        title="System"
        description="Real hardware and operating-system information collected from the server."
      />

      <div className="system-grid">
        <Card className="system-cpu">
          <CardHeader title="Processor" subtitle={cpu.model} action={<Cpu size={19} />} />
          <div className="system-cpu__body">
            <RadialGauge value={cpu.usage} size={146} label={`${Math.round(cpu.usage)}%`} sublabel="utilization" />
            <div className="system-cpu__specs">
              <InfoRow label="Physical cores" value={String(cpu.cores)} />
              <InfoRow label="Logical threads" value={String(cpu.threads)} />
              <InfoRow label="Current speed" value={cpu.speedGHz ? `${cpu.speedGHz} GHz` : 'Unavailable'} />
              <InfoRow label="Idle" value={`${Math.round(cpu.idle)}%`} />
            </div>
          </div>
          <div className="system-cpu__cores">
            <span className="eyebrow">PER-THREAD LOAD</span>
            <CoreBars values={cpu.perCore} />
          </div>
        </Card>

        <Card className="system-memory">
          <CardHeader title="Memory" subtitle="Physical RAM and swap" action={<MemoryStick size={19} />} />
          <div className="system-memory__big">
            <strong>{Math.round(mem.percent)}%</strong>
            <span>used</span>
          </div>
          <ProgressBar value={mem.percent} tone={mem.percent > 85 ? 'bad' : mem.percent > 70 ? 'warn' : 'accent'} />
          <div className="info-rows">
            <InfoRow label="Total" value={formatBytes(mem.total)} />
            <InfoRow label="Used" value={formatBytes(mem.used)} />
            <InfoRow label="Available" value={formatBytes(mem.available)} />
            <InfoRow label="Cached" value={formatBytes(mem.cached)} />
            <InfoRow label="Swap" value={mem.swapTotal ? `${formatBytes(mem.swapUsed)} / ${formatBytes(mem.swapTotal)}` : 'Not configured'} />
          </div>
        </Card>

        <Card className="system-os">
          <CardHeader title="Operating system" subtitle="Host identity" action={<Monitor size={19} />} />
          <div className="info-rows">
            <InfoRow label="Hostname" value={s.system.hostname} />
            <InfoRow label="OS" value={s.system.os} />
            <InfoRow label="Kernel" value={s.system.kernel} />
            <InfoRow label="Architecture" value={s.system.arch} />
            <InfoRow label="Platform" value={s.system.platform} />
            <InfoRow label="Node.js" value={s.node || '—'} />
          </div>
        </Card>

        <Card className="system-network">
          <CardHeader title="Network" subtitle={`${net.interfaceCount} active interface${net.interfaceCount === 1 ? '' : 's'}`} action={<Activity size={19} />} />
          <div className="network-rates">
            <div><ArrowDownLeft size={16} /><span>Receive</span><strong>{formatRate(net.rxRate)}</strong></div>
            <div><ArrowUpRight size={16} /><span>Transmit</span><strong>{formatRate(net.txRate)}</strong></div>
          </div>
          <div className="network-chart">
            <span className="eyebrow">RECEIVE ACTIVITY</span>
            <Sparkline values={history.rx.length ? history.rx : [net.rxRate]} color="#43d9a8" height={70} />
          </div>
          <div className="info-rows">
            <InfoRow label="Total received" value={formatBytes(net.rxBytes)} />
            <InfoRow label="Total transmitted" value={formatBytes(net.txBytes)} />
          </div>
        </Card>
      </div>

      <div className="uptime-banner">
        <Timer size={18} />
        <span>Server uptime</span>
        <strong>{formatUptime(s.system.uptimeSeconds)}</strong>
        <span className="muted">· Dashboard process {formatUptime(s.dashboardUptimeSeconds)}</span>
      </div>
    </div>
  );
}
