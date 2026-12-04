/**
 * e2e-extensao.mjs — a extensao instalada de verdade num Chromium, com o
 * crm.zoho.com respondido por um Zoho de mentira.
 *
 * Diferente dos outros testes, aqui nada de `chrome.*` e simulado: o popup fala
 * com o content script pelo `chrome.tabs.sendMessage` real. Cobre o caminho que
 * so quebra instalado: popup -> aba do Deal -> API -> texto preenchido.
 *
 * Roda: `node tests/e2e-extensao.mjs`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const pw = await import("playwright");

let falhas = 0;
const ok = (cond, nome, detalhe = "") => {
    console.log(`${cond ? "PASS" : "FALHA"}  ${nome}${cond || !detalhe ? "" : " — " + detalhe}`);
    if (!cond) falhas++;
};

const REGISTRO = { id: "5725767000001", Deal_Name: "Maria Silva", Stage: "Qualification" };
const CAMPOS = [
    { api_name: "Deal_Name", field_label: "Deal Name", data_type: "text" },
    { api_name: "Stage", field_label: "Stage", data_type: "picklist" },
    { api_name: "st_Bonus_Payment", field_label: "Bonus Payment", data_type: "currency" }
];
const DEAL = "https://crm.zoho.com/crm/org123/tab/Potentials/5725767000001";
const REPLIES = [{ id: "1", title: "teste", text: "#Deal_Name teste [#st_Bonus_Payment]", category: "Geral", author: "Taz" }];

const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "sq-e2e-"));
const context = await pw.chromium.launchPersistentContext(perfil, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
    permissions: ["clipboard-read", "clipboard-write"]
});

await context.route("https://crm.zoho.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/settings/modules")) return route.fulfill({ json: { modules: [{ api_name: "Deals", module_name: "Potentials", singular_label: "Deal" }] } });
    if (url.pathname.endsWith("/settings/fields")) return route.fulfill({ json: { fields: CAMPOS } });
    if (url.pathname.endsWith("/Deals/" + REGISTRO.id)) return route.fulfill({ json: { data: [REGISTRO] } });
    if (url.pathname.includes("/crm/v")) return route.fulfill({ status: 204, body: "" });
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><body><h1>Deal</h1></body></html>" });
});
// Login falso de ponta a ponta: nenhuma chamada sai para a Master Table nem para a API reais.
const pedidos = [];
await context.route("https://api.master.studyquestuk.com/**", (route) => {
    pedidos.push(route.request().url());
    return route.fulfill({ json: { token: "PB-FALSO", record: { id: "u1" } } });
});
await context.route("https://cv.attriostudio.com/**", (route) => {
    const req = route.request();
    pedidos.push(req.method() + " " + req.url() + " " + (req.headers().authorization || "-"));
    if (req.url().endsWith("/api/auth/session")) {
        return route.fulfill({ status: 201, json: { token: "EXT-FALSO", name: "Taz", email: "taz@x", expiresAt: "2999-01-01T00:00:00Z" } });
    }
    return route.fulfill({ json: REPLIES });
});

const deal = await context.newPage();
await deal.goto(DEAL);
await deal.waitForTimeout(1500); // content scripts em document_idle

// id da extensao instalada, pela pagina de extensoes (shadow DOM aberto)
const ext = await context.newPage();
await ext.goto("chrome://extensions");
const extId = await ext.locator("extensions-item").first().getAttribute("id");
ok(!!extId, "extensao carregada no Chromium", String(extId));

await ext.goto(`chrome-extension://${extId}/popup.html`);
// 0. sem sessao: so o login; entrar pelo popup instalado de verdade
await ext.waitForSelector("#loginForm:not(.is-hidden)");
ok(await ext.isHidden("#replyForm"), "extensao instalada sem sessao: so o card Entrar aparece");
await ext.fill("#loginEmail", "taz@x");
await ext.fill("#loginPassword", "senha-falsa");
await ext.press("#loginPassword", "Enter");
await ext.waitForSelector(".reply-item");
const guardado = await ext.evaluate(() => chrome.storage.local.get("sqSessao"));
ok(guardado.sqSessao && guardado.sqSessao.token === "EXT-FALSO" && !JSON.stringify(guardado).includes("PB-FALSO") && !JSON.stringify(guardado).includes("senha-falsa"),
    "login no popup instalado grava so a sessao da extensao", JSON.stringify(guardado));
ok(pedidos.some((p) => p.includes("/api/replies") && p.endsWith("Bearer EXT-FALSO")), "lista pedida com o Bearer da sessao", pedidos.join(" | "));
const tabId = await ext.evaluate(async () => (await chrome.tabs.query({ url: "https://crm.zoho.com/*" }))[0].id);

// 1. mensagem real popup -> content script
const res = await ext.evaluate((id) => chrome.tabs.sendMessage(id, { action: "fillText", texts: ["#Deal_Name teste [#st_Bonus_Payment]"] }), tabId);
ok(res && res.status === "ok" && res.texts[0] === "Maria Silva teste []", "aba do Deal devolve o texto preenchido", JSON.stringify(res));

// 2. popup com o Deal como aba ativa da janela (como quando se clica no icone)
await deal.bringToFront();
await ext.reload();
await ext.waitForSelector(".reply-item");
await ext.waitForFunction(() => !document.getElementById("fillNote").classList.contains("is-hidden"), null, { timeout: 5000 }).catch(() => {});
const lista = await ext.textContent(".reply-text");
ok(lista === "Maria Silva teste []", "lista do popup mostra a resposta ja com os dados do Deal", JSON.stringify(lista));
ok((await ext.textContent("#fillNote")).includes("dados do registro aberto"), "popup diz que esta mostrando com o registro aberto");
await ext.click(".btn-copy");
await ext.waitForFunction(() => document.querySelector(".btn-copy").textContent === "Copiado", null, { timeout: 5000 }).catch(() => {});
const clip = await ext.evaluate(() => navigator.clipboard.readText());
ok(clip === "teste\n\nMaria Silva teste []", "Copiar no popup instalado leva titulo e os dados do Deal", JSON.stringify(clip));

// 3. aba do Zoho sem o content script (aberta antes de atualizar a extensao): manda recarregar
await deal.goto("https://crm.zoho.com/home/sem-content-script");
await deal.bringToFront();
await ext.reload();
await ext.waitForFunction(() => !document.getElementById("fillNote").classList.contains("is-hidden"), null, { timeout: 5000 }).catch(() => {});
ok((await ext.textContent("#fillNote")).includes("Recarregue a página do Zoho"), "aba sem resposta: popup manda recarregar o Zoho", await ext.textContent("#fillNote"));

await deal.goto("https://crm.zoho.com/crm/org123/tab/Potentials/list");
const semRegistro = await ext.evaluate((id) => chrome.tabs.sendMessage(id, { action: "fillText", texts: ["#Deal_Name"] }), tabId);
ok(semRegistro && semRegistro.status === "sem-registro", "fora de um Deal, a aba diz que nao ha registro", JSON.stringify(semRegistro));

// 3b. Client Portal (*.zcrmportals.com): injecao real pelo manifest + popup <-> content script + painel de notas
const PORTAL_DEAL = "https://studyquestuk.zcrmportals.com/portal/studyquestuk/crm/tab/Potentials/6946750000057928185";
await context.route("https://studyquestuk.zcrmportals.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/settings/modules")) return route.fulfill({ status: 403, json: { code: "NO_PERMISSION" } });
    if (url.pathname.endsWith("/settings/fields")) return route.fulfill({ status: 403, json: { code: "NO_PERMISSION" } });
    if (url.pathname.endsWith("/Deals/6946750000057928185")) {
        return route.fulfill({ json: { data: [{ id: "6946750000057928185", Deal_Name: "Haylander Mendes Rodrigues", Stage: "Closed Lost", Speaking: "6", Number_of_applications: "2" }] } });
    }
    if (url.pathname.endsWith("/Notes")) return route.fulfill({ json: { data: [], info: { more_records: false } } });
    if (url.pathname.includes("/crm/v")) return route.fulfill({ status: 204, body: "" });
    return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html><body><div class="dv_info_value_field" data-zcqa="value_Deal Name">Haylander Mendes Rodrigues</div><lyte-note-editor><div contenteditable="true"></div><div class="lyteNoteFooterActions"></div></lyte-note-editor></body></html>'
    });
});
const portal = await context.newPage();
await portal.goto(PORTAL_DEAL);
await portal.waitForSelector(".sqn-tab", { timeout: 5000 }).catch(() => {});
await portal.waitForSelector(".quick-replies-btn", { timeout: 5000 }).catch(() => {});
ok(await portal.locator(".sqn-tab").count() === 1, "Client Portal: manifest injeta extensao e mostra aba Notas");
ok(await portal.locator(".quick-replies-btn").count() === 1, "Client Portal: botao de Quick Replies entra no editor de notas");
const portalTabId = await ext.evaluate(async () => (await chrome.tabs.query({ url: "https://studyquestuk.zcrmportals.com/*" }))[0].id);
const portalRes = await ext.evaluate((id) => chrome.tabs.sendMessage(id, { action: "fillText", texts: ["Oi #Deal_Name (#Stage)"] }), portalTabId);
ok(portalRes && portalRes.status === "ok" && portalRes.texts[0] === "Oi Haylander Mendes Rodrigues (Closed Lost)",
    "Client Portal: mensagem real popup -> content script preenche #campos", JSON.stringify(portalRes));
await portal.bringToFront();
await ext.reload();
await ext.waitForSelector(".reply-item");
await ext.waitForFunction(() => (document.querySelector(".reply-text") || {}).textContent?.includes("Haylander"), null, { timeout: 5000 }).catch(() => {});
ok((await ext.textContent(".reply-text")).includes("Haylander"), "Client Portal: popup mostra preview preenchido com o Deal do portal", await ext.textContent(".reply-text"));
ok(await ext.isHidden("#fieldHistory"), "Client Portal: popup nao mostra erro de historico de campo");
await portal.close();

// 4. extensao atualizada com o Deal aberto: o script antigo fica orfao e cada chamada
// a API lanca "Extension context invalidated" (o que o Mauro viu na tela de Erros).
await deal.goto(DEAL);
await deal.bringToFront();
await deal.waitForSelector(".sqn-tab, .sqn-panel", { timeout: 5000 }).catch(() => {});
// CDP enxerga o mundo isolado do content script (o console da pagina, nao).
const cdp = await context.newCDPSession(deal);
const erros = [];
cdp.on("Runtime.consoleAPICalled", (e) => { const t = e.args.map((a) => a.value || a.description || "").join(" "); if (/context invalidated/i.test(t)) erros.push(t); });
cdp.on("Runtime.exceptionThrown", (e) => { const t = JSON.stringify(e.exceptionDetails); if (/context invalidated/i.test(t)) erros.push(t.slice(0, 160)); });
await cdp.send("Runtime.enable");
await ext.evaluate(() => chrome.runtime.reload()).catch(() => {});
await deal.waitForTimeout(1500);
// editor de nota novo: o script antigo tentaria por o botao (getURL do icone) e quebraria
await deal.evaluate(() => { const ed = document.createElement("lyte-note-editor"); ed.innerHTML = '<div class="lyteNoteFooterActions"></div><div contenteditable="true"></div>'; document.body.appendChild(ed); });
await deal.waitForTimeout(2500);
ok(erros.length === 0, "extensao atualizada com a aba aberta: nenhum erro de contexto invalidado", erros.slice(0, 2).join(" | "));
ok(await deal.locator(".sqn-tab, .sqn-panel, .zoho-copy-btn, .quick-replies-btn").count() === 0, "botoes do script antigo saem da tela");
ok(((await deal.textContent(".quick-replies-notification").catch(() => "")) || "").includes("recarregue a página"), "aviso pede para recarregar a página");

await context.close();
fs.rmSync(perfil, { recursive: true, force: true });
console.log(falhas ? `${falhas} falha(s)` : "Tudo passou");
process.exit(falhas ? 1 : 0);
