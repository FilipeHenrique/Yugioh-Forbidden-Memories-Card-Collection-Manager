import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  image?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Só um botão (aviso), sem "Cancelar". */
  alertOnly?: boolean;
  /** Foco inicial no "Cancelar" (para Enter não confirmar sem querer). */
  focusCancel?: boolean;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => true);

/** `const confirm = useConfirm(); if (await confirm({ title: "..." })) ...` */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending({ ...o, resolve });
      }),
    [],
  );

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <Dialog p={pending} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

function Dialog({ p, onClose }: { p: Pending; onClose: (ok: boolean) => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (p.focusCancel ? cancelRef : okRef).current?.focus();
    // captura antes de outros modais (ex.: detalhe da carta) para o Esc fechar só este
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, p.focusCancel]);

  return (
    <div className="modal-backdrop confirm-backdrop" onClick={() => onClose(false)}>
      <div className="confirm" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {p.image && <img src={p.image} alt="" />}
        <div>
          <h3>{p.title}</h3>
          {p.message && <div className="confirm-msg">{p.message}</div>}
          <div className="confirm-actions">
            {!p.alertOnly && (
              <button ref={cancelRef} className="ghost" onClick={() => onClose(false)}>
                {p.cancelLabel ?? "Cancelar"}
              </button>
            )}
            <button ref={okRef} className={p.danger ? "danger" : "primary"} onClick={() => onClose(true)}>
              {p.confirmLabel ?? (p.alertOnly ? "OK" : "Confirmar")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
