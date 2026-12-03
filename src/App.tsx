import { useEffect, useRef, useState } from "react";
import { cards } from "./data";
import { useAppState } from "./useAppState";
import { CollectionView } from "./components/CollectionView";
import { MypView } from "./components/MypView";
import { BackupMenu } from "./components/BackupMenu";
import type { SyncStatus } from "./storage";
import { ConfirmProvider } from "./components/ConfirmDialog";

type Tab = "collection" | "myp";

const SYNC_LABEL: Record<SyncStatus, [string, string]> = {
  loading: ["…", "Conectando ao servidor"],
  synced: ["☁ salvo", "Salvo no servidor"],
  saving: ["☁ salvando…", "Salvando no servidor"],
  offline: ["⚠ só local", "Servidor indisponível: salvando só neste navegador. Rode npm run server."],
  error: ["⚠ erro ao salvar", "Falha ao salvar no servidor; o navegador guardou uma cópia. Tenta de novo na próxima mudança."],
};

function SyncBadge({ status }: { status: SyncStatus }) {
  const [label, title] = SYNC_LABEL[status];
  return (
    <span className={`sync-badge ${status}`} title={title}>
      {label}
    </span>
  );
}

export function App() {
  const app = useAppState();
  const [tab, setTabState] = useState<Tab>("collection");
  const setTab = (t: Tab) => {
    setTabState(t);
    window.scrollTo(0, 0);
  };
  // altura do topo, para elementos "sticky" logo abaixo dele
  const topbarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = topbarRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      document.documentElement.style.setProperty("--topbar-h", `${el.offsetHeight}px`),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const owned = cards.filter((c) => app.state.collection[c.id]).length;
  const pct = (owned / cards.length) * 100;

  return (
    <ConfirmProvider>
    <div className="app">
      <header className="topbar" ref={topbarRef}>
        <div className="brand">
          FM <span>Collection</span>
        </div>
        <nav className="tabs">
          <button className={tab === "collection" ? "active" : ""} onClick={() => setTab("collection")}>
            Coleção
          </button>
          <button className={tab === "myp" ? "active" : ""} onClick={() => setTab("myp")}>
            Comprar
            {app.state.pendingScans.length > 0 && <span className="tab-dot" title="Scan aguardando resultado" />}
          </button>
        </nav>
        <div className="progress" title={`${owned} de ${cards.length} cartas`}>
          <div className="progress-text">
            <b>{owned}</b>/{cards.length} · {pct.toFixed(1)}%
          </div>
          <div className="progress-bar">
            <div style={{ width: `${pct}%` }} />
          </div>
        </div>
        <SyncBadge status={app.sync} />
        <BackupMenu app={app} />
      </header>
      <main>{tab === "collection" ? <CollectionView app={app} /> : <MypView app={app} />}</main>
    </div>
    </ConfirmProvider>
  );
}
