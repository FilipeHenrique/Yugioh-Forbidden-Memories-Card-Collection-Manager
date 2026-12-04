/**
 * Script que roda NO NAVEGADOR DO USUÁRIO, numa página da MYP Cards com ele logado,
 * e adiciona ao carrinho os anúncios escolhidos no app.
 *
 * Usa a mesma chamada do botão "Comprar" da MYP:
 *   GET /carrinho/adicionar?idestoque=<id>&qtd=1&override=0
 * que responde JSON com errCode 1 ("Sucesso") quando dá certo.
 *
 * Os itens são adicionados um por vez, com intervalo; em 429/503 o script espera e
 * repete o mesmo item. Como `mypScanner`, é serializado com Function.toString(), então
 * precisa ser autocontido.
 */
export type CartItem = { stockId: string; name: string; price: number | null };

type CartInput = { items: CartItem[]; delayMs: number };

function mypCart(input: CartInput) {
  if (!location.hostname.endsWith("mypcards.com")) {
    alert("Abra uma página da MYP Cards (logado na sua conta) e rode de novo.");
    return;
  }
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  document.getElementById("fm-cart-panel")?.remove();
  const panel = document.createElement("div");
  panel.id = "fm-cart-panel";
  panel.style.cssText =
    "position:fixed;top:16px;right:16px;z-index:2147483647;width:360px;max-height:80vh;overflow:auto;" +
    "background:#14161c;color:#e8e8ea;font:13px/1.4 system-ui,sans-serif;border:1px solid #3a3f4b;" +
    "border-radius:10px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.5)";
  document.body.appendChild(panel);
  let cancelled = false;
  const render = (html: string) => {
    panel.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">` +
      `<b>FM Collection · carrinho</b><button id="fm-cart-close" style="background:none;border:0;color:#aaa;font-size:18px;cursor:pointer">×</button></div>` +
      html;
    panel.querySelector("#fm-cart-close")!.addEventListener("click", () => {
      cancelled = true;
      panel.remove();
    });
  };

  const ok: { item: CartItem; total: string }[] = [];
  const failed: { item: CartItem; msg: string }[] = [];
  let delay = input.delayMs;

  const add = async (item: CartItem, i: number) => {
    let backoff = 10000;
    let errors = 0;
    while (!cancelled) {
      render(
        `<div>Adicionando ${i + 1}/${input.items.length}: <i>${esc(item.name)}</i></div>` +
          `<div style="margin-top:6px;height:6px;background:#2a2e38;border-radius:3px"><div style="height:100%;width:${((i / input.items.length) * 100).toFixed(1)}%;background:#c9a227;border-radius:3px"></div></div>` +
          `<div style="margin-top:6px;color:#9aa">${ok.length} no carrinho${failed.length ? ` · ${failed.length} com erro` : ""}</div>`,
      );
      let status = 0;
      try {
        const res = await fetch(`/carrinho/adicionar?idestoque=${encodeURIComponent(item.stockId)}&qtd=1&override=0`, {
          credentials: "include",
          headers: { "X-Requested-With": "XMLHttpRequest" },
        });
        status = res.status;
        if (res.ok) {
          const text = await res.text();
          let data: { errCode?: number; errmessage?: string; total?: string } | null = null;
          try {
            data = JSON.parse(text);
          } catch {}
          if (data && data.errCode === 1) {
            ok.push({ item, total: data.total ?? "" });
            delay = Math.max(input.delayMs, delay * 0.9);
            return;
          }
          // resposta 200 mas recusada pela MYP (ex.: sem estoque, não logado)
          failed.push({ item, msg: data?.errmessage || "resposta inesperada (está logado?)" });
          return;
        }
      } catch (e) {
        console.warn("[FM] erro de rede", item, e);
      }
      if (status === 429 || status === 503) {
        delay = Math.min(6000, Math.max(delay * 1.5, 1500));
        const end = Date.now() + backoff;
        while (!cancelled && Date.now() < end) {
          render(`<div style="padding:8px;border-radius:6px;background:#3a2a10;color:#f0c674">A MYP pediu para ir mais devagar. Tentando de novo em <b>${Math.ceil((end - Date.now()) / 1000)}s</b>…</div>`);
          await sleep(1000);
        }
        backoff = Math.min(backoff * 2, 120000);
        continue;
      }
      if (++errors >= 3) {
        failed.push({ item, msg: `erro ${status || "de rede"}` });
        return;
      }
      await sleep(3000 * errors);
    }
  };

  (async () => {
    for (let i = 0; i < input.items.length && !cancelled; i++) {
      await add(input.items[i], i);
      await sleep(delay);
    }
    const total = ok.length ? ok[ok.length - 1].total : "";
    render(
      `<div>${cancelled ? "Interrompido. " : "Pronto! "}<b>${ok.length}</b> de ${input.items.length} adicionados ao carrinho` +
        `${total ? ` · total do carrinho <b>R$ ${esc(total)}</b>` : ""}.</div>` +
        (failed.length
          ? `<div style="margin-top:8px;color:#f0a0a0">Não entraram (${failed.length}):</div><ul style="margin:4px 0 0;padding-left:16px">` +
            failed.map((f) => `<li>${esc(f.item.name)} <span style="color:#9aa">· ${esc(f.msg)}</span></li>`).join("") +
            `</ul>`
          : "") +
        `<a href="/carrinho" style="display:block;margin-top:12px;text-align:center;padding:8px;background:#c9a227;color:#111;border-radius:6px;font-weight:600;text-decoration:none">Abrir o carrinho</a>`,
    );
  })();
}

/** Gera o código para colar no console (F12) de uma página da MYP, logado. */
export function buildCartScript(items: CartItem[], opts?: { delayMs?: number }): string {
  const input: CartInput = { items, delayMs: opts?.delayMs ?? 800 };
  return `(${mypCart.toString()})(${JSON.stringify(input)});`;
}
