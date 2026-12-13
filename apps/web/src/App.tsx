import { useState, type ReactNode } from "react";
import { cards } from "./data";
import { useAppState } from "./useAppState";
import { CollectionView } from "./components/CollectionView";
import { MypView } from "./components/MypView";
import { BackupMenu } from "./components/BackupMenu";
import type { SyncStatus } from "./storage";
import { ConfirmProvider } from "./components/ConfirmDialog";
import { ToastProvider } from "./components/Toast";
import { SettingsView } from "./components/SettingsView";
import { desktop } from "./desktop";
import { scanPercent, useScanProgress } from "./components/BestStores";

type Tab = "collection" | "myp" | "settings";

const SIDEBAR_KEY = "fm-collection:sidebar";

const SYNC_LABEL: Record<SyncStatus, [string, string]> = {
  loading: ["…", "Conectando ao servidor"],
  synced: ["☁ salvo", "Salvo no servidor"],
  saving: ["☁ salvando…", "Salvando no servidor"],
  offline: [
    "⚠ só local",
    desktop
      ? "Banco indisponível: salvando só neste computador. Veja Configurações."
      : "Servidor indisponível: salvando só neste navegador. Rode npm run server.",
  ],
  error: ["⚠ erro ao salvar", "Falha ao salvar no servidor; o navegador guardou uma cópia. Tenta de novo na próxima mudança."],
};

const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export function App() {
  const app = useAppState();
  const [tab, setTabState] = useState<Tab>("collection");
  const setTab = (t: Tab) => {
    setTabState(t);
    window.scrollTo(0, 0);
  };
  const [collapsed, setCollapsedState] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
    } catch {
      return false;
    }
  });
  const setCollapsed = (c: boolean) => {
    setCollapsedState(c);
    try {
      localStorage.setItem(SIDEBAR_KEY, c ? "collapsed" : "open");
    } catch {}
  };

  const owned = cards.filter((c) => app.state.collection[c.id]).length;
  const pct = (owned / cards.length) * 100;
  const [syncLabel, syncTitle] = SYNC_LABEL[app.sync];
  const pending = app.state.pendingScans.length > 0;
  const marketScan = useScanProgress();

  return (
    <ConfirmProvider>
      <ToastProvider>
      <div className={`shell ${collapsed ? "collapsed" : ""}`}>
        <aside className="sidebar" aria-label="Menu">
          <div className="sb-head">
            <img className="sb-logo" src="/logo.webp" alt="" width="44" height="44" />
            {!collapsed && (
              <div className="sb-brand">
                <b>FM</b> Collection
              </div>
            )}
            <button
              className="sb-toggle"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
              title={collapsed ? "Expandir menu" : "Recolher menu"}
            >
              <Icon>{collapsed ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}</Icon>
            </button>
          </div>

          <nav className="sb-nav">
            <button className={tab === "collection" ? "active" : ""} onClick={() => setTab("collection")} title="Coleção">
              <Icon>
                <rect x="3" y="3" width="7" height="9" rx="1" />
                <rect x="14" y="3" width="7" height="9" rx="1" />
                <rect x="3" y="15" width="7" height="6" rx="1" />
                <rect x="14" y="15" width="7" height="6" rx="1" />
              </Icon>
              {!collapsed && <span>Coleção</span>}
            </button>
            <button className={tab === "myp" ? "active" : ""} onClick={() => setTab("myp")} title="Comprar na MYP">
              <Icon>
                <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6" />
                <circle cx="9" cy="20" r="1.2" />
                <circle cx="17" cy="20" r="1.2" />
              </Icon>
              {!collapsed && <span>Comprar</span>}
              {marketScan ? (
                <small className="tab-progress" title="Buscando em todas as lojas da MYP">
                  {marketScan.paused ? "❚❚" : `${Math.floor(scanPercent(marketScan))}%`}
                </small>
              ) : (
                pending && <i className="tab-dot" title="Scan aguardando resultado" />
              )}
            </button>
            {desktop && (
              <button className={tab === "settings" ? "active" : ""} onClick={() => setTab("settings")} title="Configurações">
                <Icon>
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                </Icon>
                {!collapsed && <span>Configurações</span>}
              </button>
            )}
          </nav>

          <div className="sb-progress" title={`${owned} de ${cards.length} cartas · ${pct.toFixed(1)}%`}>
            {collapsed ? (
              <div className="ring" style={{ background: `conic-gradient(var(--gold) ${pct}%, var(--panel-2) 0)` }}>
                <span>{Math.round(pct)}%</span>
              </div>
            ) : (
              <>
                <div className="sb-progress-text">
                  <span>
                    <b>{owned}</b>/{cards.length} cartas
                  </span>
                  <span>{pct.toFixed(1)}%</span>
                </div>
                <div className="progress-bar">
                  <div style={{ width: `${pct}%` }} />
                </div>
              </>
            )}
          </div>

          <div className="sb-foot">
            <span className={`sync-badge ${app.sync}`} title={syncTitle} role="status">
              {collapsed ? (app.sync === "synced" ? "☁" : app.sync === "saving" ? "…" : "⚠") : syncLabel}
            </span>
            <BackupMenu app={app} compact={collapsed} />
          </div>
        </aside>

        <main className="content">
          {tab === "collection" ? (
            <CollectionView app={app} />
          ) : tab === "settings" && desktop ? (
            <SettingsView />
          ) : (
            <MypView app={app} />
          )}
        </main>
      </div>
      </ToastProvider>
    </ConfirmProvider>
  );
}
