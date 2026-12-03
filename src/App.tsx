import { useState } from "react";
import { cards } from "./data";
import { useAppState } from "./useAppState";
import { CollectionView } from "./components/CollectionView";
import { MypView } from "./components/MypView";
import { BackupMenu } from "./components/BackupMenu";

type Tab = "collection" | "myp";

export function App() {
  const app = useAppState();
  const [tab, setTabState] = useState<Tab>("collection");
  const setTab = (t: Tab) => {
    setTabState(t);
    window.scrollTo(0, 0);
  };
  const owned = cards.filter((c) => app.state.collection[c.id]).length;
  const pct = (owned / cards.length) * 100;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          FM <span>Collection</span>
        </div>
        <nav className="tabs">
          <button className={tab === "collection" ? "active" : ""} onClick={() => setTab("collection")}>
            Coleção
          </button>
          <button className={tab === "myp" ? "active" : ""} onClick={() => setTab("myp")}>
            Crawler MYP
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
        <BackupMenu app={app} />
      </header>
      <main>{tab === "collection" ? <CollectionView app={app} /> : <MypView app={app} />}</main>
    </div>
  );
}
