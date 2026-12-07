import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { NotFound } from './NotFound';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import type { EntityType } from '../types';

const Page03CommunityProfile = lazy(() =>
  import('../pages/Page03CommunityProfile').then((m) => ({ default: m.Page03CommunityProfile })),
);
const Page04CreatorProfile = lazy(() =>
  import('../pages/Page04CreatorProfile').then((m) => ({ default: m.Page04CreatorProfile })),
);
const Page05BusinessProfile = lazy(() =>
  import('../pages/Page05BusinessProfile').then((m) => ({ default: m.Page05BusinessProfile })),
);
const Page06MediaProfile = lazy(() =>
  import('../pages/Page06MediaProfile').then((m) => ({ default: m.Page06MediaProfile })),
);
const Page07PartnerProfile = lazy(() =>
  import('../pages/Page07PartnerProfile').then((m) => ({ default: m.Page07PartnerProfile })),
);

const PageFallback: React.FC = () => (
  <div className="max-w-lg mx-auto px-4 py-24 text-center text-sm text-muted-foreground" role="status">
    Memuat halaman…
  </div>
);

interface ProfileSpec {
  entityType: EntityType;
  render: () => React.ReactNode;
}

const SPECS: Record<string, ProfileSpec> = {
  komunitas: { entityType: 'community', render: () => <Page03CommunityProfile /> },
  kreator: { entityType: 'creator', render: () => <Page04CreatorProfile /> },
  usaha: { entityType: 'business', render: () => <Page05BusinessProfile /> },
  media: { entityType: 'media', render: () => <Page06MediaProfile /> },
  partner: { entityType: 'strategic', render: () => <Page07PartnerProfile /> },
};

export const EntityProfileRoute: React.FC = () => {
  const { type, id } = useParams<{ type: string; id: string }>();
  const { entities } = useApp();
  const [missing, setMissing] = useState(false);

  const spec = type ? SPECS[type] : undefined;
  const entity = id ? entities.find((item) => item.id === id) : undefined;
  const matches = Boolean(entity && spec && entity.type === spec.entityType);

  useEffect(() => {
    setMissing(false);
    if (!spec || !id) return;
    if (entities.some((item) => item.id === id)) return;
    let cancelled = false;
    dataService
      .getEntityById(id)
      .then((found) => {
        if (!cancelled) setMissing(!found);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, spec, entities]);

  if (!spec || missing) return <NotFound />;
  if (!matches) {
    if (id && entities.some((item) => item.id === id)) return <NotFound />;
    return <PageFallback />;
  }
  return <Suspense fallback={<PageFallback />}>{spec.render()}</Suspense>;
};
