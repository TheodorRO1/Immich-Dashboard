import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import type { ServiceStatus } from '../types';
import { statusLabel, statusTone } from '../lib/format';

export function Card({
  children,
  className = '',
  glow = false,
}: {
  children: ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return <section className={`card ${glow ? 'card--glow' : ''} ${className}`}>{children}</section>;
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="card-header">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function StatusDot({
  status,
  pulse = false,
}: {
  status: ServiceStatus | 'connected' | 'disconnected' | 'online' | 'offline' | 'healthy' | 'unavailable';
  pulse?: boolean;
}) {
  return <span className={`status-dot status-dot--${statusTone(status)} ${pulse ? 'status-dot--pulse' : ''}`} />;
}

export function StatusPill({
  status,
  label,
}: {
  status: ServiceStatus | 'connected' | 'disconnected' | 'online' | 'offline' | 'healthy' | 'unavailable';
  label?: string;
}) {
  return (
    <span className={`status-pill status-pill--${statusTone(status)}`}>
      <StatusDot status={status} />
      {label || statusLabel(status as ServiceStatus)}
    </span>
  );
}

export function Unavailable({ title, detail }: { title: string; detail?: string | null }) {
  return (
    <div className="unavailable">
      <div className="unavailable__icon"><Inbox size={22} /></div>
      <strong>{title}</strong>
      {detail && <p>{detail}</p>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="error-note" role="alert">
      <AlertTriangle size={16} />
      <span>{message}</span>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
