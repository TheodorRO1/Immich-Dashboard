import { useState } from 'react';
import { ChevronDown, Container, Globe2, Server, ShieldAlert } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { Card, ErrorNote, PageHeader, StatusPill } from '../components/ui';
import { relativeTime } from '../lib/format';
import type { ServiceDetail } from '../types';

type Filter = 'all' | 'healthy' | 'stopped' | 'unknown';

function matches(service: ServiceDetail, filter: Filter) {
  if (filter === 'all') return true;
  if (filter === 'healthy') return ['running', 'healthy'].includes(service.status);
  if (filter === 'stopped') return ['stopped', 'unhealthy'].includes(service.status);
  return service.status === 'unknown';
}

function ServiceIcon({ kind }: { kind: ServiceDetail['kind'] }) {
  if (kind === 'docker') return <Container size={18} />;
  if (kind === 'tunnel') return <Globe2 size={18} />;
  return <Server size={18} />;
}

export function Services() {
  const { snapshot } = useDashboard();
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const data = snapshot!.servicesDetail;
  const healthy = data.services.filter((service) => ['running', 'healthy'].includes(service.status)).length;
  const stopped = data.services.filter((service) => ['stopped', 'unhealthy'].includes(service.status)).length;
  const unknown = data.services.filter((service) => service.status === 'unknown').length;
  const visible = data.services.filter((service) => matches(service, filter));

  const tabs: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All services', count: data.services.length },
    { key: 'healthy', label: 'Healthy', count: healthy },
    { key: 'stopped', label: 'Stopped', count: stopped },
    { key: 'unknown', label: 'Unknown', count: unknown },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="SERVICES"
        title="Services"
        description="Docker containers, the public tunnel and the dashboard backend."
      />

      {!data.available && <ErrorNote message={`Docker status unavailable: ${data.reason || 'unknown reason'}`} />}

      <div className="stat-strip">
        <div className="stat-strip__item"><span>Healthy</span><strong className="tone-good">{healthy}</strong></div>
        <div className="stat-strip__item"><span>Stopped</span><strong className="tone-warn">{stopped}</strong></div>
        <div className="stat-strip__item"><span>Unknown</span><strong>{unknown}</strong></div>
        <div className="stat-strip__item"><span>Last check</span><strong>{relativeTime(data.timestamp)}</strong></div>
      </div>

      <Card>
        <div className="filter-tabs" role="tablist" aria-label="Filter services">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={filter === tab.key}
              className={`filter-tab ${filter === tab.key ? 'filter-tab--active' : ''}`}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label}<span>{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="service-table">
          {visible.length === 0 && (
            <div className="empty-state"><ShieldAlert size={22} /><span>No services match this filter.</span></div>
          )}
          {visible.map((service) => (
            <div className={`service-table__item ${expanded === service.id ? 'service-table__item--open' : ''}`} key={service.id}>
              <button className="service-table__main" onClick={() => setExpanded((id) => (id === service.id ? null : service.id))}>
                <span className={`service-table__icon service-table__icon--${service.kind}`}><ServiceIcon kind={service.kind} /></span>
                <span className="service-table__identity">
                  <strong>{service.name}</strong>
                  <small>
                    {service.container
                      ? `container · ${service.container}`
                      : service.kind === 'docker'
                        ? 'container status unavailable'
                        : service.kind === 'tunnel'
                          ? 'public tunnel'
                          : 'dashboard process'}
                  </small>
                </span>
                <span className="service-table__detail">{service.detail}</span>
                <StatusPill status={service.status} />
                <ChevronDown size={17} className="service-table__chevron" />
              </button>
              {expanded === service.id && (
                <div className="service-table__expanded">
                  <div><span>Type</span><strong>{service.kind === 'docker' ? 'Docker container' : service.kind === 'tunnel' ? 'ngrok tunnel' : 'Backend process'}</strong></div>
                  <div><span>Container</span><strong>{service.container || '—'}</strong></div>
                  <div><span>Status detail</span><strong>{service.detail || '—'}</strong></div>
                  <div><span>Last update</span><strong>{new Date(service.lastUpdate).toLocaleString()}</strong></div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      <p className="footer-note">Statuses are read from Docker and the ngrok status endpoint. No health information is inferred.</p>
    </div>
  );
}
