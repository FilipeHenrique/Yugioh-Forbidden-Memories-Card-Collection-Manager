import { useRef } from "react";
import { parseState } from "../storage";
import type { AppActions } from "../useAppState";

const Icon = ({ d }: { d: string }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
// download (seta para baixo numa bandeja) e upload (seta para cima)
const DOWNLOAD = "M12 3v12M7 10l5 5 5-5M4 17v3h16v-3";
const UPLOAD = "M12 21V9M7 14l5-5 5 5M4 7V4h16v3";

/** Exporta/importa a coleção inteira como JSON (backup do localStorage). */
export function BackupMenu({ app }: { app: AppActions }) {
  const input = useRef<HTMLInputElement>(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fm-collection-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const next = parseState(JSON.parse(await file.text()));
      if (confirm(`Substituir a coleção atual por ${Object.keys(next.collection).length} cartas do arquivo?`)) {
        app.setState(next);
      }
    } catch (e) {
      alert(`Não consegui ler o arquivo: ${(e as Error).message}`);
    }
  };

  return (
    <div className="backup">
      <button className="ghost" onClick={exportJson} title="Baixar backup da coleção">
        <Icon d={DOWNLOAD} /> Exportar
      </button>
      <button className="ghost" onClick={() => input.current?.click()} title="Restaurar backup">
        <Icon d={UPLOAD} /> Importar
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importJson(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
