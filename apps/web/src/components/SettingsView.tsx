import { useEffect, useState } from "react";
import { desktop, type DesktopInfo, type StorageDriver } from "../desktop";
import { useToast } from "./Toast";

/**
 * Configurações da versão desktop: onde a coleção é salva (neste computador ou
 * num MongoDB). Só aparece quando o app roda no Electron (`desktop` definido).
 */
export function SettingsView() {
  const toast = useToast();
  const [info, setInfo] = useState<DesktopInfo | null>(null);
  const [driver, setDriver] = useState<StorageDriver>("file");
  const [uri, setUri] = useState("");
  const [db, setDb] = useState("fm-collection");
  const [busy, setBusy] = useState<"test" | "save" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    desktop?.getInfo().then((i) => {
      setInfo(i);
      setDriver(i.driver);
      setDb(i.mongoDb);
    });
  }, []);

  if (!desktop) return null;
  if (!info) return <div className="settings">Carregando…</div>;

  const form = { driver, mongoUri: uri.trim(), mongoDb: db.trim() || "fm-collection" };
  const needsUri = driver === "mongo" && !form.mongoUri && !info.hasMongoUri;
  const changed =
    driver !== info.driver || (driver === "mongo" && (form.mongoUri !== "" || form.mongoDb !== info.mongoDb));

  const test = async () => {
    setBusy("test");
    setResult(null);
    const r = await desktop!.test(form);
    setBusy(null);
    setResult(r.ok ? { ok: true, text: `Conectou: ${r.name}` } : { ok: false, text: r.error });
  };

  const save = async () => {
    setBusy("save");
    setResult(null);
    const r = await desktop!.save(form);
    setBusy(null);
    if (!r.ok) return setResult({ ok: false, text: r.error });
    toast(`Salvando em: ${r.name}`);
    // recarrega para o app ler a coleção do novo lugar
    setTimeout(() => location.reload(), 600);
  };

  return (
    <div className="settings">
      <h1>Configurações</h1>

      <section className="settings-card">
        <h2>Onde salvar a coleção</h2>
        <p className="settings-now">
          Agora: <b>{info.storageName}</b>
          {info.error && <span className="settings-err"> · não conectou: {info.error}. Salvando só neste computador.</span>}
        </p>

        <div className="settings-options" role="radiogroup">
          <label className={driver === "file" ? "on" : ""}>
            <input type="radio" name="driver" checked={driver === "file"} onChange={() => setDriver("file")} />
            <span>
              <b>Neste computador</b>
              <small>Um arquivo na pasta do app. Não precisa de conta nem internet.</small>
            </span>
          </label>
          <label className={driver === "mongo" ? "on" : ""}>
            <input type="radio" name="driver" checked={driver === "mongo"} onChange={() => setDriver("mongo")} />
            <span>
              <b>MongoDB</b>
              <small>Ex.: MongoDB Atlas. A mesma coleção em vários computadores e na versão web.</small>
            </span>
          </label>
        </div>

        {driver === "mongo" && (
          <div className="settings-fields">
            <label>
              Connection string
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={uri}
                onChange={(e) => setUri(e.target.value)}
                placeholder={info.hasMongoUri ? `${info.mongoUriMasked} (deixe vazio para manter)` : "mongodb+srv://usuario:senha@cluster0.xxxxx.mongodb.net/"}
              />
            </label>
            <label>
              Banco
              <input value={db} onChange={(e) => setDb(e.target.value)} placeholder="fm-collection" spellCheck={false} />
            </label>
            <p className="settings-hint">
              No Atlas: seu cluster → <b>Connect</b> → <b>Drivers</b> → copie a connection string e troque{" "}
              <code>&lt;db_password&gt;</code> pela senha. Libere seu IP em <b>Network Access</b>.
              {info.encrypted ? " Ela fica guardada criptografada pelo sistema." : ""}
            </p>
          </div>
        )}

        {changed && (
          <p className="settings-hint">
            {driver === "mongo"
              ? "Se esse banco já tiver uma coleção, ela passa a ser a usada aqui. Se estiver vazio, a coleção atual é enviada para ele."
              : "O arquivo deste computador passa a ser usado. Se ele estiver vazio, a coleção atual é copiada para ele."}
          </p>
        )}

        {result && <p className={result.ok ? "settings-ok" : "settings-err"}>{result.text}</p>}

        <div className="settings-actions">
          {driver === "mongo" && (
            <button className="ghost" onClick={test} disabled={busy !== null || needsUri}>
              {busy === "test" ? "Testando…" : "Testar conexão"}
            </button>
          )}
          <button className="primary" onClick={save} disabled={busy !== null || needsUri || (!changed && !info.error)}>
            {busy === "save" ? "Conectando…" : "Salvar"}
          </button>
        </div>
      </section>

      <section className="settings-card">
        <h2>Pasta do app</h2>
        <p className="settings-hint">
          Configurações e o arquivo da coleção (quando salva neste computador) ficam em <code>{info.configDir}</code>.
        </p>
        <div className="settings-actions">
          <button className="ghost" onClick={() => desktop!.openDataFolder()}>
            Abrir pasta
          </button>
        </div>
        <p className="settings-version">FM Collection {info.version}</p>
      </section>
    </div>
  );
}
