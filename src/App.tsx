import { useState } from 'react';
import { I18nProvider } from '@/i18n/I18nProvider';
import { AppShell } from '@/components/layout/AppShell';
import { GlobalSearchPage } from '@/pages/GlobalSearchPage';
import { SuppliersPage } from '@/pages/SuppliersPage';
import { BuyersPage } from '@/pages/BuyersPage';
import { MatchesPage } from '@/pages/MatchesPage';
import { GraphPage } from '@/pages/GraphPage';
import { ResearchPage } from '@/pages/ResearchPage';
import { GovernancePage } from '@/pages/GovernancePage';
import { DetailPanel } from '@/pages/DetailPanel';

function DiscoveryApp() {
  const [section, setSection] = useState('search');
  const [detail, setDetail] = useState<{ type: string; id: string } | null>(null);

  const openDetail = (type: string, id: string) => setDetail({ type, id });
  const navigate = (next: string) => {
    setDetail(null);
    setSection(next);
  };

  return (
    <AppShell section={section} onNavigate={navigate}>
      {detail ? (
        <DetailPanel entityType={detail.type} entityId={detail.id} onBack={() => setDetail(null)} />
      ) : section === 'search' ? (
        <GlobalSearchPage onOpenDetail={openDetail} />
      ) : section === 'suppliers' ? (
        <SuppliersPage onOpenDetail={openDetail} />
      ) : section === 'buyers' ? (
        <BuyersPage onOpenDetail={openDetail} />
      ) : section === 'matches' ? (
        <MatchesPage />
      ) : section === 'graph' ? (
        <GraphPage onOpenDetail={openDetail} />
      ) : section === 'research' ? (
        <ResearchPage onOpenDetail={openDetail} />
      ) : (
        <GovernancePage />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <DiscoveryApp />
    </I18nProvider>
  );
}
