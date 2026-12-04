/**
 * test-portal.mjs — suporte ao Zoho CRM Client Portal (*.zcrmportals.*).
 *
 * Prova de ponta a ponta:
 *  1. SQZoho: isPortal(), cookie `crmcsr` -> X-ZCSRF-TOKEN, sem X-CRM-ORG,
 *     protecao contra redirect HTML (login.sas) e fallback de modulos em 403.
 *  2. SQFieldHistory: silenciosamente desativado no portal (0 chamadas a
 *     /__timeline, 0 relogios, status().unsupported === "portal").
 *  3. SQNotesPanel + SQDealInfo: painel de notas sem "$is_shared_to_client" nem
 *     checkbox de compartilhar; Deal info com fallback sem `?fields=`, contagem
 *     por `Number_of_applications` sem COQL e bloqueio de edicao quando `$editable: false`.
 *  4. SQPlaceholders: com `/settings/fields` 403 (usa chaves do registro + rotulos DOM)
 *     e com GET do registro bloqueado (fallback lendo `data-zcqa="value_..."` / `cx-prop-value`).
 *  5. content.js no DOM do portal: botao de Quick Replies, copiar valor limpo e WhatsApp.
 *  6. popup.js com aba ativa em `studyquestuk.zcrmportals.com`: reconhece o portal,
 *     preenche `#campos`, esconde diagnostico de historico (unsupported: portal) e
 *     avisa F5 se o content script nao responder.
 *
 * Roda: `node tests/test-portal.mjs`.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const cs = manifest.content_scripts[0];
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const SESSAO = { token: "tk", name: "Andreza", email: "a@sq", expiresAt: "2999-01-01T00:00:00Z" };
const STORAGE_MOCK = `
if (!localStorage.__sq) localStorage.__sq = JSON.stringify({ sqSessao: ${JSON.stringify(SESSAO)} });
window.chrome = { runtime: { id: "t", getURL: (p) => "/" + p, onMessage: { addListener() {} } },
  storage: { local: {
    get(keys) { const all = JSON.parse(localStorage.__sq || "{}"); const out = {}; [].concat(keys).forEach((k) => { if (k in all) out[k] = all[k]; }); return Promise.resolve(out); },
    set(items) { const all = JSON.parse(localStorage.__sq || "{}"); Object.assign(all, items); localStorage.__sq = JSON.stringify(all); return Promise.resolve(); },
    remove(keys) { const all = JSON.parse(localStorage.__sq || "{}"); [].concat(keys).forEach((k) => { delete all[k]; }); localStorage.__sq = JSON.stringify(all); return Promise.resolve(); }
  },
  onChanged: { addListener() {} } } };`;

const PORTAL_DOM = `
<div class="dv_section">
  <div class="dv_row">
    <label class="dv_info_label_field">Deal Name</label>
    <div class="dv_info_value_field" data-zcqa="value_Deal Name">Haylander Mendes Rodrigues</div>
  </div>
  <div class="dv_row">
    <label class="dv_info_label_field">Stage</label>
    <div class="dv_info_value_field" data-zcqa="value_Stage">Closed Lost</div>
  </div>
  <div class="dv_row">
    <label class="dv_info_label_field">University</label>
    <div class="dv_info_value_field" data-zcqa="value_University">Solent University</div>
  </div>
  <div class="dv_row">
    <label class="dv_info_label_field">Course</label>
    <div class="dv_info_value_field" data-zcqa="value_Course">BSc (Hons) Psychology</div>
  </div>
  <div class="dv_row">
    <label class="dv_info_label_field">Preparation Booking Contact</label>
    <div class="dv_info_value_field">
      <crux-text-area-component
        id="subvalue_POTENTIALCF192"
        data-zcqa="value_Preparation Booking Contact"
        cx-prop-zcqa="Preparation Booking Contact"
        cx-prop-value="Manuela 09/06/26 - contacted to book prep">
        Manuela 09/06/26 - contacted to book prep Show More Show Less
      </crux-text-area-component>
    </div>
  </div>
  <div class="dv_row">
    <label class="dv_info_label_field">Mobile</label>
    <div class="dv_info_value_field">
      <crux-phone-component cx-prop-value="+44 7700 900123"></crux-phone-component>
    </div>
  </div>
  <lyte-note-editor id="portal-note-editor">
    <div contenteditable="true"></div>
    <div class="lyteNoteFooterActions"></div>
  </lyte-note-editor>
</div>`;

const pageHtml = (withContent) => `<!doctype html><html><head><meta charset="utf-8">${cs.css.map((f) => `<style>${read(f)}</style>`).join("")}</head>
<body style="margin:0"><script>${STORAGE_MOCK}</script>${PORTAL_DOM}
${cs.js.filter((f) => withContent || f !== "content.js").map((f) => `<script>${read(f)}</script>`).join("\n")}</body></html>`;

const server = http.createServer((req, res) => {
    const url = req.url.split("?")[0];
    const file = path.join(ROOT, url);
    if (url !== "/" && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "text/plain" });
        return res.end(fs.readFileSync(file));
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(pageHtml(url.includes("/com-content/")));
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let falhas = 0;
const ok = (cond, nome, detalhe = "") => {
    console.log(`${cond ? "PASS" : "FALHA"}  ${nome}${cond || !detalhe ? "" : " — " + detalhe}`);
    if (!cond) falhas++;
};

// ---- 0. manifest cobre zcrmportals em host_permissions, web_accessible_resources e content_scripts ----
ok(manifest.host_permissions.includes("https://*.zcrmportals.com/*"), "manifest host_permissions inclui *.zcrmportals.com");
ok(manifest.web_accessible_resources[0].matches.includes("https://*.zcrmportals.com/*"), "manifest web_accessible_resources inclui *.zcrmportals.com");
ok(cs.matches.includes("https://*.zcrmportals.com/portal/*/crm/*"), "manifest content_scripts inclui *.zcrmportals.com/portal/*/crm/*");

const pw = await import("playwright");
const browser = await pw.chromium.launch();

// ---- 1. SQZoho + SQFieldHistory + SQNotesPanel + SQDealInfo no portal ----
{
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const log = { urls: [], headers: [], posts: [], puts: [], timeline: 0, coql: 0, dealFieldGets: 0, dealPlainGets: 0 };
    const DEAL_DATA = {
        id: "6946750000057928185",
        $editable: false,
        Deal_Name: "Haylander Mendes Rodrigues",
        Owner: { name: "Marcos Henrique", id: "1" },
        Submitted_by: "Alberto da Costa (Old)",
        Stage: "Closed Lost",
        Formula_19: 176,
        Sales_person1: { name: "Andreza Aparecida Gonzaga De Oliveira", id: "2" },
        Contact_Pipeline: "Waiting for COL",
        Days_on_This_stage: 206,
        DSA: null,
        Speaking: "6",
        All_Conditions_Met: "Requested",
        Number_of_applications: "2",
        Important_Notes1: "Applicant under 6 month ban",
        Course: "BSc (Hons) Psychology"
    };
    const NOTAS = [
        { id: "n1", Note_Title: "Update", Note_Content: "Pode deixar fechado essa aplicação.", Created_Time: "2026-06-26T10:00:00Z", Created_By: { name: "Andreza" }, $is_shared_to_client: true }
    ];

    await page.route("**/crm/v*/**", async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        log.urls.push(req.method() + " " + url.pathname + url.search);
        log.headers.push(req.headers());

        if (url.pathname.includes("/__timeline")) { log.timeline++; return route.fulfill({ status: 403, json: {} }); }
        if (url.pathname.endsWith("/coql")) { log.coql++; return route.fulfill({ status: 403, json: {} }); }
        if (url.pathname.endsWith("/settings/modules")) return route.fulfill({ status: 403, json: { code: "NO_PERMISSION" } });
        if (url.pathname.endsWith("/settings/fields")) return route.fulfill({ status: 403, json: { code: "NO_PERMISSION" } });
        if (url.pathname.endsWith("/Deals/6946750000057928185")) {
            if (url.searchParams.has("fields")) {
                log.dealFieldGets++;
                return route.fulfill({ status: 400, json: { code: "INVALID_DATA", message: "no permission for field" } });
            }
            log.dealPlainGets++;
            return route.fulfill({ json: { data: [DEAL_DATA] } });
        }
        if (url.pathname.endsWith("/Deals/6946750000057928185/Notes") && req.method() === "GET") {
            return route.fulfill({ json: { data: NOTAS, info: { more_records: false } } });
        }
        if (url.pathname.endsWith("/Deals/6946750000057928185/Notes") && req.method() === "POST") {
            const body = JSON.parse(req.postData());
            log.posts.push(body);
            NOTAS.push({ id: "n2", Note_Title: body.data[0].Note_Title || "", Note_Content: body.data[0].Note_Content, Created_Time: "2026-06-27T10:00:00Z", Created_By: { name: "Andreza" } });
            return route.fulfill({ status: 201, json: { data: [{ code: "SUCCESS", details: { id: "n2" } }] } });
        }
        if (url.pathname.endsWith("/Notes/n1") && req.method() === "PUT") {
            const body = JSON.parse(req.postData());
            log.puts.push(body);
            NOTAS[0].Note_Content = body.data[0].Note_Content;
            return route.fulfill({ json: { data: [{ code: "SUCCESS", details: { id: "n1" } }] } });
        }
        return route.fulfill({ status: 204, body: "" });
    });

    await page.goto(`${BASE}/portal/studyquestuk/crm/tab/Potentials/6946750000057928185`);
    await page.evaluate(() => { document.cookie = "crmcsr=portal-csrf-xyz; path=/"; });

    // SQZoho deteccao e modulos fallback
    const info = await page.evaluate(async () => ({
        portal: SQZoho.isPortal(),
        rec: SQZoho.recordFromUrl(),
        pot: await SQZoho.module("Potentials"),
        lead: await SQZoho.module("Leads")
    }));
    ok(info.portal === true, "SQZoho.isPortal() retorna true em /portal/<nome>/crm/...");
    ok(info.rec && info.rec.tab === "Potentials" && info.rec.id === "6946750000057928185", "recordFromUrl() le Deal do portal", JSON.stringify(info.rec));
    ok(info.pot.api === "Deals" && info.pot.label === "Deal" && info.lead.api === "Leads" && info.lead.label === "Lead",
        "fallback de module() funciona com /settings/modules em 403", JSON.stringify(info));

    // SQFieldHistory desativado no portal
    const fh = await page.evaluate(() => { SQFieldHistory.tick(); return SQFieldHistory.status(); });
    ok(fh.unsupported === "portal" && fh.icons === 0 && log.timeline === 0,
        "field-history fica desativado no portal sem chamar /__timeline", JSON.stringify({ fh, timeline: log.timeline }));

    // SQNotesPanel + SQDealInfo no portal
    await page.evaluate(() => SQNotesPanel.tick());
    await page.click(".sqn-tab");
    await page.waitForSelector(".sqn-note");
    await page.waitForSelector(".sqn-pill");

    ok(log.headers.some((h) => h["x-zcsrf-token"] === "crmcsrfparam=portal-csrf-xyz"), "cookie crmcsr vira header X-ZCSRF-TOKEN");
    ok(log.headers.every((h) => !h["x-crm-org"]), "sem /org<id>/ na URL, nao envia X-CRM-ORG");
    ok(!log.urls.some((u) => u.includes("$is_shared_to_client")), "GET de notas no portal nao pede $is_shared_to_client");
    ok(await page.isHidden(".sqn-share"), "checkbox 'Compartilhar com o cliente' fica escondido no portal");
    ok((await page.$$(".sqn-badge")).length === 0, "nao mostra selo redundante 'Visivel no portal' dentro do proprio portal");

    ok(log.dealFieldGets === 0 && log.dealPlainGets === 1, "deal-info pede GET /Deals/{id} sem ?fields= no portal (1 chamada, sem 400)", JSON.stringify({ f: log.dealFieldGets, p: log.dealPlainGets }));
    ok(log.coql === 0, "deal-info usa Number_of_applications no portal sem chamar COQL", String(log.coql));
    const pills = await page.$$eval(".sqn-pill", (els) => els.map((e) => e.textContent.trim()));
    ok(pills.includes("Speaking6") && pills.includes("Qnt. Deals2"), "cabecalho do Deal renderiza Speaking e Qnt. Deals no portal", pills.join("|"));
    ok((await page.$$(".sqn-imp-edit")).length === 0 && (await page.textContent(".sqn-imp-text")).includes("6 month ban"),
        "Important notes exibe texto mas esconde botao Edit quando $editable === false");

    // Criar e editar nota no portal sem enviar $is_shared_to_client
    await page.fill(".sqn-input", "Nota pelo portal");
    await page.click(".sqn-send");
    await page.waitForFunction(() => document.querySelectorAll(".sqn-note").length === 2);
    ok(log.posts.length === 1 && !("$is_shared_to_client" in log.posts[0].data[0]),
        "POST de nota no portal nao envia $is_shared_to_client", JSON.stringify(log.posts[0]));

    await page.click('.sqn-note:last-child .sqn-actions .sqn-link-btn:has-text("Editar")');
    await page.fill(".sqn-input", "Editado pelo portal");
    await page.click(".sqn-send");
    await page.waitForFunction(() => document.querySelector(".sqn-status") && !document.querySelector(".sqn-status").hidden);
    ok(log.puts.length === 1 && !("$is_shared_to_client" in log.puts[0].data[0]),
        "PUT de nota no portal nao envia $is_shared_to_client", JSON.stringify(log.puts[0]));

    // SQPlaceholders com /settings/fields em 403 (record API OK)
    const ph = await page.evaluate(async () => ({
        filled: await SQPlaceholders.fillAll(["Oi #Deal_Name, curso #Course (#Stage)"]),
        fields: await SQPlaceholders.fields()
    }));
    ok(ph.filled.status === "ok" && ph.filled.texts[0] === "Oi Haylander Mendes Rodrigues, curso BSc (Hons) Psychology (Closed Lost)",
        "#campos funciona no portal mesmo com /settings/fields em 403", JSON.stringify(ph.filled));
    ok(ph.fields && ph.fields.module === "Deal" && ph.fields.fields.some((f) => f.api === "Course" && f.value === "BSc (Hons) Psychology") && !ph.fields.fields.some((f) => f.api.startsWith("$") || f.api === "id"),
        "seletor de campos funciona no portal mesmo com /settings/fields em 403", JSON.stringify(ph.fields && ph.fields.fields.map((f) => f.api)));

    await ctx.close();
}

// ---- 2. SQPlaceholders fallback DOM quando GET do registro tambem falha no portal + protecao HTML ----
{
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.route("**/crm/v*/**", (route) => {
        // Simula redirect para login.sas (200 text/html) ou 403
        return route.fulfill({ status: 200, contentType: "text/html", body: "<html><body>Login</body></html>" });
    });
    await page.goto(`${BASE}/portal/studyquestuk/crm/tab/Potentials/6946750000057928185`);
    const res = await page.evaluate(async () => {
        let apiErr = null;
        try { await SQZoho.get("/Deals/6946750000057928185"); } catch (e) { apiErr = e.message; }
        const filled = await SQPlaceholders.fillAll(["Aluno #Deal_Name — #Course em #University (#Stage) | #Preparation_Booking_Contact"]);
        const fields = await SQPlaceholders.fields();
        return { apiErr, filled, fields };
    });
    ok(res.apiErr && res.apiErr.includes("não-JSON"), "SQZoho.get recusa resposta HTML 200 (login redirect)", String(res.apiErr));
    ok(res.filled.status === "ok" && res.filled.texts[0] === "Aluno Haylander Mendes Rodrigues — BSc (Hons) Psychology em Solent University (Closed Lost) | Manuela 09/06/26 - contacted to book prep",
        "fallback DOM do portal preenche #campos sem 'Show More Show Less'", JSON.stringify(res.filled));
    ok(res.fields && res.fields.fields.some((f) => f.api === "University" && f.value === "Solent University"),
        "fallback DOM do portal tambem abastece o seletor de campos", JSON.stringify(res.fields));
    await ctx.close();
}

// ---- 3. content.js no DOM do portal (Quick Replies + Copiar + WhatsApp) ----
{
    const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage();
    await page.route("**/crm/v*/**", (route) => route.fulfill({ status: 204, body: "" }));
    await page.goto(`${BASE}/com-content/portal/studyquestuk/crm/tab/Potentials/6946750000057928185`);
    await page.waitForSelector(".quick-replies-btn", { timeout: 5000 });
    await page.waitForSelector(".zoho-copy-btn", { timeout: 5000 });
    await page.waitForSelector(".zoho-wa-btn", { timeout: 5000 });
    const waHref = await page.getAttribute(".zoho-wa-btn", "href");
    ok(waHref === "https://wa.me/447700900123", "botao WhatsApp montado no portal", String(waHref));
    // Clicar no botao copiar do crux-text-area-component (cx-prop-value limpo)
    await page.locator(".dv_row", { hasText: "Preparation Booking Contact" }).locator(".zoho-copy-btn").click();
    await page.waitForTimeout(200);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    ok(copied === "Manuela 09/06/26 - contacted to book prep", "copiar campo no portal le cx-prop-value limpo", JSON.stringify(copied));
    await ctx.close();
}

// ---- 4. popup.js reconhece aba do Client Portal (*.zcrmportals.com) ----
{
    const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
    const p = await ctx.newPage();
    await p.addInitScript((sessao) => {
        const store = { sqSessao: sessao };
        window.chrome = {
            runtime: { id: "t", getURL: (u) => "/" + u, onMessage: { addListener() {} } },
            storage: {
                local: {
                    get: (k) => Promise.resolve(Object.fromEntries([].concat(k).filter((x) => x in store).map((x) => [x, store[x]]))),
                    set: (o) => { Object.assign(store, o); return Promise.resolve(); },
                    remove: (k) => { [].concat(k).forEach((x) => delete store[x]); return Promise.resolve(); }
                },
                onChanged: { addListener() {} }
            },
            tabs: {
                query: () => Promise.resolve([{ id: 7, url: "https://studyquestuk.zcrmportals.com/portal/studyquestuk/crm/tab/Potentials/6946750000057928185" }]),
                sendMessage: (id, msg) => {
                    if (msg.action === "fillText") return Promise.resolve({ status: "ok", texts: msg.texts.map((t) => t.replace(/#Deal_Name/g, "Haylander")) });
                    if (msg.action === "recordFields") return Promise.resolve({ module: "Deal", fields: [{ api: "Deal_Name", label: "Deal Name", value: "Haylander" }] });
                    if (msg.action === "fieldHistoryStatus") return Promise.resolve({ page: null, labels: 0, icons: 0, apiError: null, scraped: 0, unsupported: "portal" });
                    return Promise.resolve(null);
                }
            }
        };
    }, SESSAO);
    await p.route("https://cv.attriostudio.com/**", (route) => route.fulfill({
        json: [{ id: "1", title: "Ola", text: "Oi #Deal_Name", category: "Geral", author: "Andreza" }]
    }));
    await p.goto(`${BASE}/popup.html`);
    await p.waitForSelector(".reply-item");
    await p.waitForFunction(() => document.querySelector(".reply-text").textContent === "Oi Haylander");
    ok((await p.textContent(".reply-text")) === "Oi Haylander", "popup reconhece studyquestuk.zcrmportals.com e preenche #campos");
    ok(await p.isHidden("#fieldHistory"), "popup mantem caixa de historico escondida no portal (unsupported: portal)");
    await p.click("#btnFields");
    await p.waitForSelector(".field-item");
    ok((await p.textContent(".field-item")).includes("Deal Name"), "popup lista campos do registro aberto no portal");
    await ctx.close();
}

await browser.close();
server.close();
console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo passou");
process.exit(falhas ? 1 : 0);
