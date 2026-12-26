import { type Ref, useEffect, useRef } from 'react';

import { useCatalogStore } from '@/entities/catalog';
import { FinishFilters } from '@/entities/part';
import { DrawingsDialog } from '@/features/view-drawings';
import { BuilderPage } from '@/pages/builder';
import { GlassPage } from '@/pages/glass';
import { LoadingPage } from '@/pages/loading';
import { PartsPage } from '@/pages/parts';
import { SanitaryPage } from '@/pages/sanitary';
import { ShowersPage } from '@/pages/showers';
import { SpecificationPage } from '@/pages/specification';
import { prefersReducedMotion } from '@/shared/lib/motion';
import { Toaster, TooltipProvider } from '@/shared/ui';
import { Header } from '@/widgets/header';
import { PartDialog } from '@/widgets/part-dialog';

import { type SectionId, SECTIONS, useRoute } from './model/route';

import s from './App.module.css';

function Section({ id, workspaceRef }: { id: SectionId; workspaceRef: Ref<HTMLDivElement> }) {
  switch (id) {
    case 'showers':
      return <ShowersPage workspaceRef={workspaceRef} />;
    case 'catalog':
      return <PartsPage />;
    case 'glass':
      return <GlassPage />;
    case 'sanitary':
      return <SanitaryPage />;
    case 'builder':
      return <BuilderPage workspaceRef={workspaceRef} />;
    case 'list':
      return <SpecificationPage />;
  }
}

/** Прокручивает к выбранной душевой, а при смене раздела в начало */
function useRouteScroll(ready: boolean) {
  const { section, jump } = useRoute();
  const workspace = useRef<HTMLDivElement>(null);
  const previous = useRef<{ section: SectionId; jump: number } | null>(null);

  useEffect(() => {
    if (!ready) return;
    const before = previous.current;
    previous.current = { section, jump };
    if (!before) return;
    if (before.jump !== jump) {
      const smooth = before.section === section && !prefersReducedMotion();
      workspace.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    } else if (before.section !== section) window.scrollTo(0, 0);
  }, [ready, section, jump]);

  return { section, workspace };
}

export function App() {
  const ready = useCatalogStore((state) => state.status === 'ready');
  const { section, workspace } = useRouteScroll(ready);
  return (
    <TooltipProvider delayDuration={300}>
      <FinishFilters />
      <Header links={SECTIONS} current={section} />
      <main className={s.main}>
        {ready ? <Section id={section} workspaceRef={workspace} /> : <LoadingPage />}
      </main>
      {ready && (
        <>
          <PartDialog />
          <DrawingsDialog />
        </>
      )}
      <Toaster />
    </TooltipProvider>
  );
}
