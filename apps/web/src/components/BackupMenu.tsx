import { useRef } from "react";
import { parseState, type AppState } from "../storage";
import { useConfirm } from "./ConfirmDialog";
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
export function BackupMenu({ app, compact = false }: { app: AppActions; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fm-collection-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    let next: AppState;
    try {
      next = parseState(JSON.parse(await file.text()));
    } catch (e) {
      await confirm({
        title: "Não consegui ler o arquivo",
        message: `${file.name}: ${(e as Error).message}. Use um JSON gerado pelo Exportar.`,
        alertOnly: true,
      });
      return;
    }
    const summary = (s: AppState) => ({
      cards: Object.keys(s.collection).length,
      copies: Object.values(s.collection).reduce((a, b) => a + b, 0),
      wish: s.wishlist.length,
      scans: s.scans.length,
    });
    const cur = summary(app.state);
    const inc = summary(next);
    const ok = await confirm({
      title: "Substituir a coleção atual?",
      message: (
        <>
          <table className="confirm-table">
            <thead>
              <tr>
                <th></th>
                <th>Atual</th>
                <th>Arquivo</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Cartas</td>
                <td>{cur.cards}</td>
                <td>{inc.cards}</td>
              </tr>
              <tr>
                <td>Cópias</td>
                <td>{cur.copies}</td>
                <td>{inc.copies}</td>
              </tr>
              <tr>
                <td>★ Quero</td>
                <td>{cur.wish}</td>
                <td>{inc.wish}</td>
              </tr>
              <tr>
                <td>Lojas escaneadas</td>
                <td>{cur.scans}</td>
                <td>{inc.scans}</td>
              </tr>
            </tbody>
          </table>
          <p>
            Tudo o que está no app hoje será trocado pelo conteúdo de <b>{file.name}</b>. Se quiser guardar a versão
            atual, cancele e use Exportar antes.
          </p>
        </>
      ),
      confirmLabel: "Substituir",
      danger: true,
      focusCancel: true,
    });
    if (ok) app.setState(next);
  };

  return (
    <div className={`backup ${compact ? "compact" : ""}`}>
      <button className="ghost" onClick={exportJson} title="Exportar: baixar backup da coleção" aria-label="Exportar backup">
        <Icon d={DOWNLOAD} />
        {!compact && " Exportar"}
      </button>
      <button className="ghost" onClick={() => input.current?.click()} title="Importar: restaurar backup" aria-label="Importar backup">
        <Icon d={UPLOAD} />
        {!compact && " Importar"}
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
