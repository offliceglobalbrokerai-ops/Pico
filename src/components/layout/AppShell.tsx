import type { ReactNode } from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function AppShell({
  section,
  onNavigate,
  children,
}: {
  section: string;
  onNavigate: (section: string) => void;
  children: ReactNode;
}) {
  const { t, lang, setLang } = useI18n();

  const navItems: Array<{ id: string; label: string }> = [
    { id: 'search', label: t('nav.search') },
    { id: 'suppliers', label: t('nav.suppliers') },
    { id: 'buyers', label: t('nav.buyers') },
    { id: 'matches', label: t('nav.matches') },
    { id: 'graph', label: t('nav.graph') },
    { id: 'research', label: t('nav.research') },
    { id: 'governance', label: t('nav.governance') },
  ];

  return (
    <div className="min-h-screen bg-[#0a1220] text-slate-200">
      <header className="sticky top-0 z-30 border-b border-slate-700/60 bg-[#0a1220]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-sky-600 font-bold text-[#0a1220]">
                X
              </div>
              <div>
                <div className="text-sm font-bold tracking-widest text-cyan-300">{t('app.title')}</div>
                <div className="text-xs text-slate-400">{t('app.subtitle')}</div>
              </div>
            </div>
            <button
              onClick={() => setLang(lang === 'cs' ? 'en' : 'cs')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400 hover:text-cyan-300"
            >
              <Globe className="h-3.5 w-3.5" />
              {t('lang.switch')}
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${
                  section === item.id
                    ? 'bg-cyan-500/15 font-medium text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-700/40 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-6">{children}</main>
      <footer className="border-t border-slate-700/40 px-4 py-4 text-center text-xs text-slate-500">
        {t('app.demoNotice')}
      </footer>
    </div>
  );
}
