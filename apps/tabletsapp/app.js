"use strict";
/* Linea Menager v2 — doc-store mbi Supabase RPC (tablets_*) */
/* config.js gjenerohet gjatë build-it në Vercel nga env: SB_URL, SB_KEY (çelësi publishable) */
const SB_URL = (window.LINEA_CFG || {}).url;
const SB_KEY = (window.LINEA_CFG || {}).key;
const VAT = 18;

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r4 = n => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;
const nf = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur = n => "€" + nf.format(r2(n || 0));
const eur0 = n => "€" + new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(Math.round(n || 0));
const int = n => new Intl.NumberFormat("de-DE").format(Math.round(n || 0));
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
/* Zona e biznesit: Kosova (Europe/Pristina = CET/CEST, njësoj si Europe/Belgrade). Disa shfletues s'e njohin "Europe/Pristina". */
const TZ = ["Europe/Pristina", "Europe/Belgrade"].find(z => { try { new Intl.DateTimeFormat("en", { timeZone: z }); return true; } catch (e) { return false; } }) || undefined;
const today = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(x => [x.type, x.value])); return p.year + "-" + p.month + "-" + p.day; };
const addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MON = ["Jan", "Shk", "Mar", "Pri", "Maj", "Qer", "Kor", "Gsh", "Sht", "Tet", "Nën", "Dhj"];
const fmtD = s => { if (!s) return "—"; const [y, m, d] = s.split("-"); return Number(d) + " " + MON[Number(m) - 1] + " " + y; };
const uid = p => p + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
const slug = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const pw = () => { try { return localStorage.getItem("linea_pw") || ""; } catch (e) { return ""; } };
const user = () => { try { return localStorage.getItem("linea_user") || "—"; } catch (e) { return "—"; } };

async function rpc(fn, args) {
  const r = await fetch(SB_URL + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const t = await r.text();
  if (!r.ok) {
    if (t.includes("unauthorized")) { try { localStorage.removeItem("linea_pw"); } catch (e) { } location.reload(); }
    throw new Error(t || ("HTTP " + r.status));
  }
  return t ? JSON.parse(t) : null;
}
const api = {
  list: c => rpc("tablets_list", { p_pw: pw(), p_coll: c }).then(a => (a || []).map(x => ({ id: x.id, ...x.data }))),
  get: (c, id) => rpc("tablets_get", { p_pw: pw(), p_coll: c, p_id: id }),
  batch: ops => rpc("tablets_batch", { p_pw: pw(), p_ops: ops }),
  next: k => rpc("tablets_next", { p_pw: pw(), p_key: k }),
};
const setOp = (coll, id, data) => ({ op: "set", coll, id, data });
const delOp = (coll, id) => ({ op: "delete", coll, id });
const strip = o => { const { id, ...rest } = o; return rest; };
const logOp = (veprimi, detaje, para) => setOp("log", uid("log"), { veprimi, detaje, nga: user(), krijuar: Date.now(), ...(para ? { para } : {}) });

/* ---------- state ---------- */
const S = { produktet: [], klientet: [], shitjet: [], pagesat: [], levizjet: [], shpenzimet: [], log: [], config: {}, banka: {}, kompania: {}, range: "30", page: "dashboard" };

async function loadAll() {
  const [p, k, sh, pg, lv, shp, cfg, bk, kp] = await Promise.all([
    api.list("produktet"), api.list("klientet"), api.list("shitjet"), api.list("pagesat"), api.list("levizjet"), api.list("shpenzimet"),
    api.get("stoku", "config"), api.get("stoku", "banka"), api.get("cilesimet", "kompania")]);
  S.produktet = p.sort((a, b) => (a.emri || "").localeCompare(b.emri || ""));
  S.klientet = k.sort((a, b) => (a.emri || "").localeCompare(b.emri || ""));
  S.shitjet = sh.map(normSale).sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.krijuar || 0) - (a.krijuar || 0));
  S.pagesat = pg.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  S.levizjet = lv.sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.krijuar || 0) - (a.krijuar || 0));
  S.shpenzimet = shp.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  S.config = cfg || {}; S.banka = bk || {}; S.kompania = kp || {};
}

/* Shitjet e vjetra (pa items) kthehen në formatin e ri vetëm në memorie */
function normSale(s) {
  if (!Array.isArray(s.items) || !s.items.length) {
    const base = Number(s.cmimiBase || s.cmimi || 0);
    s.items = [{ produktId: "retainer-tablets", emri: "Linea Retainer Tablets", sasia: Number(s.sasia) || 0, cmimi: base, rabat: Number(s.rabat) || 0, kosto: Number(s.kosto || 1.94) }];
  }
  return s;
}
/* Llogaritjet: items[].cmimi = çmimi neto (pa TVSH) para rabatit */
function lineNet(it) { return r2(Number(it.sasia) * Number(it.cmimi) * (1 - (Number(it.rabat) || 0) / 100)); }
function saleCalc(s) {
  const neto = r2(s.items.reduce((a, it) => a + lineNet(it), 0));
  const tvsh = r2(s.items.reduce((a, it) => a + lineNet(it) * (it.tvsh ?? VAT) / 100, 0));
  const bruto = r2(neto + tvsh);
  const kosto = r2(s.items.reduce((a, it) => a + Number(it.sasia) * Number(it.kosto || 0), 0));
  const pays = S.pagesat.filter(p => p.shitjeId === s.id);
  let paguar = r2(pays.reduce((a, p) => a + Number(p.shuma || 0), 0));
  if (!pays.length && s.pagese === "paguar") paguar = bruto; // shitje të vjetra
  const mbetur = r2(Math.max(0, bruto - paguar));
  const statusi = mbetur <= 0.004 ? "paguar" : paguar > 0 ? "pjeserisht" : "pa-paguar";
  const kuti = s.items.reduce((a, it) => a + Number(it.sasia || 0), 0);
  return { neto, tvsh, bruto, kosto, paguar, mbetur, statusi, kuti, fitim: r2(neto - kosto) };
}
function receipts() {
  const out = S.pagesat.map(p => ({ ...p }));
  S.shitjet.forEach(s => { if (s.pagese === "paguar" && !S.pagesat.some(p => p.shitjeId === s.id)) out.push({ id: "legacy-" + s.id, shitjeId: s.id, klientId: s.klientId, shuma: saleCalc(s).bruto, data: s.data, metoda: "e vjetër", legacy: true }); });
  return out.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
}
const nrS = s => !s ? "—" : s.nrOrigjinal || String(s.nr || "—").padStart(4, "0");
const statusTag = st => st === "paguar" ? '<span class="tag ok">Paguar</span>' : st === "pjeserisht" ? '<span class="tag warn">Pjesërisht</span>' : '<span class="tag bad">Pa paguar</span>';
const stock = pid => S.levizjet.filter(m => m.produktId === pid).reduce((a, m) => a + Number(m.sasia || 0), 0);
/* Batch-et: çdo "hyrje" është një batch; daljet ndahen FEFO (skadenca e parë) ose FIFO kur s'ka skadencë */
function batches() {
  const out = [];
  S.produktet.forEach(p => {
    const mv = S.levizjet.filter(m => m.produktId === p.id);
    const bs = mv.filter(m => m.sasia > 0 && m.tipi === "hyrje").map(m => ({ id: m.id, produktId: p.id, batch: m.batch || m.shenime || "", data: m.data, skadon: m.skadon || "", furnitori: m.furnitori || "", kosto: m.kosto, hyrje: m.sasia, mbetur: m.sasia }))
      .sort((a, b) => (a.skadon || "9999").localeCompare(b.skadon || "9999") || (a.data || "").localeCompare(b.data || ""));
    let out_ = -mv.filter(m => !(m.sasia > 0 && m.tipi === "hyrje")).reduce((a, m) => a + Number(m.sasia), 0);
    for (const b of bs) { const t = Math.min(b.mbetur, Math.max(0, out_)); b.mbetur -= t; out_ -= t; }
    out.push(...bs);
  });
  return out;
}
const prod = id => S.produktet.find(p => p.id === id);
const klient = id => S.klientet.find(k => k.id === id);
const sale = id => S.shitjet.find(s => s.id === id);
const clientOf = s => klient(s.klientId) || S.klientet.find(k => k.emri === s.bleresi);
const clientSales = k => S.shitjet.filter(s => s.klientId === k.id || (!s.klientId && s.bleresi === k.emri));
const clientBalance = k => r2(clientSales(k).reduce((a, s) => a + saleCalc(s).mbetur, 0));

function rangeBounds() {
  const t = today(), r = S.range;
  if (r === "all") return ["0000-00-00", "9999-99-99"];
  if (r === "sot") return [t, t];
  if (r === "jave") { const wd = (new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7; return [addDays(t, -wd), t]; }
  if (r === "mtd") return [t.slice(0, 8) + "01", t];
  if (r === "ytd") return [t.slice(0, 5) + "01-01", t];
  if (r === "custom") return [S.rNga || "0000-00-00", S.rDeri || "9999-99-99"];
  return [addDays(t, -Number(r) + 1), t];
}
const inRange = x => { const [a, b] = rangeBounds(); return (x.data || "") >= a && (x.data || "") <= b; };
const RANGES = [["sot", "Sot"], ["jave", "Kjo javë"], ["mtd", "Ky muaj"], ["30", "30 ditë"], ["ytd", "Ky vit"], ["all", "Krejt"], ["custom", "Periudhë"]];
const rangeSeg = () => `<div class="fld" style="min-width:150px"><select onchange="UI.setRange(this.value)" aria-label="Periudha">${RANGES.map(([k, l]) => `<option value="${k}" ${S.range === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>${S.range === "custom" ? `<div class="fld"><input type="date" value="${S.rNga || ""}" onchange="S.rNga=this.value;UI.render()" aria-label="Nga"></div><div class="fld"><input type="date" value="${S.rDeri || ""}" onchange="S.rDeri=this.value;UI.render()" aria-label="Deri"></div>` : ""}`;

/* ---------- icons ---------- */
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z"/>',
  sales: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.8.7 3 2.6 3.5 5.4"/>',
  box: '<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ico = (k, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${I[k]}</svg>`;

const NAV = [
  ["Përmbledhje", [["dashboard", "Paneli", "home"]]],
  ["Biznesi", [["shitjet", "Shitjet & Faturat", "sales"], ["pagesat", "Pagesat", "wallet"], ["klientet", "Klientët", "users"], ["produktet", "Produktet", "tag"]]],
  ["Inventari", [["stoku", "Stoku", "box"]]],
  ["Financat", [["shpenzimet", "Shpenzimet", "wallet"], ["raportet", "Raportet", "chart"]]],
  ["Administrimi", [["cilesimet", "Cilësimet", "gear"]]],
];
const TABS = [["dashboard", "Paneli", "home"], ["shitjet", "Shitjet", "sales"], ["klientet", "Klientët", "users"], ["stoku", "Stoku", "box"], ["more", "Më shumë", "more"]];

function renderNav() {
  const unpaid = S.shitjet.filter(s => saleCalc(s).mbetur > 0).length;
  $("side").innerHTML = `<i class="logo side-logo" role="img" aria-label="Linea"></i>` + NAV.map(([g, items]) => `<div class="nav-group">${g}</div>` + items.map(([k, l, i]) =>
    `<button class="nav-item ${S.page === k ? "active" : ""}" onclick="UI.go('${k}')">${ico(i)}${l}${k === "shitjet" && unpaid ? `<span class="nav-count">${unpaid}</span>` : ""}</button>`).join("")).join("") +
    `<div class="side-foot">${esc(user() !== "—" ? user() : "Linea G.N.")} · <button class="link small" onclick="UI.logout()">Dil</button></div>`;
  const moreActive = ["produktet", "pagesat", "shpenzimet", "raportet", "cilesimet"].includes(S.page);
  $("tabbar").innerHTML = TABS.map(([k, l, i]) => `<button class="${S.page === k || (k === "more" && moreActive) ? "active" : ""}" onclick="${k === "more" ? "UI.more()" : `UI.go('${k}')`}">${ico(i)}<span>${l}</span></button>`).join("");
}

/* ---------- pages ---------- */
const P = {};
P.dashboard = () => {
  const sales = S.shitjet.filter(inRange), calc = sales.map(saleCalc);
  const rev = calc.reduce((a, c) => a + c.neto, 0), gp = calc.reduce((a, c) => a + c.fitim, 0);
  const exp = S.shpenzimet.filter(inRange).reduce((a, e) => a + Number(e.shuma || 0), 0);
  const debt = S.shitjet.reduce((a, s) => a + saleCalc(s).mbetur, 0);
  const debtors = new Set(S.shitjet.filter(s => saleCalc(s).mbetur > 0).map(s => s.klientId || s.bleresi)).size;
  const invVal = S.produktet.reduce((a, p) => a + Math.max(0, stock(p.id)) * Number(p.kosto || 0), 0);
  const low = S.produktet.filter(p => p.aktiv !== false && stock(p.id) <= Number(p.stokMin || 0));
  const kuti = calc.reduce((a, c) => a + c.kuti, 0);
  const cash = receipts().filter(inRange).reduce((a, p) => a + Number(p.shuma || 0), 0), vatC = calc.reduce((a, c) => a + c.tvsh, 0);
  const expiring = batches().filter(b => b.mbetur > 0 && b.skadon && b.skadon <= addDays(today(), 90));
  // top products in range
  const tp = {}; sales.forEach(s => s.items.forEach(it => { const k = it.produktId; tp[k] = tp[k] || { emri: it.emri, q: 0, v: 0 }; tp[k].q += Number(it.sasia); tp[k].v += lineNet(it); }));
  const tops = Object.values(tp).sort((a, b) => b.v - a.v).slice(0, 5);
  // monthly trend (12 months)
  const months = []; { const [ty, tm] = today().split("-").map(Number); for (let i = 11; i >= 0; i--) { let m = tm - 1 - i, y = ty; while (m < 0) { m += 12; y--; } months.push([y + "-" + pad(m + 1), MON[m]]); } }
  const mv = months.map(([ym]) => S.shitjet.filter(s => (s.data || "").startsWith(ym)).reduce((a, s) => a + saleCalc(s).neto, 0));
  const mx = Math.max(...mv, 1);
  const target = Number(S.config.target || 0), ym = today().slice(0, 7);
  const tq = S.shitjet.filter(s => (s.data || "").startsWith(ym)).reduce((a, s) => a + saleCalc(s).kuti, 0);
  return `<div class="page-hd"><div><div class="page-title">Paneli</div><div class="page-sub">${fmtD(today())}</div></div><div class="actions">${rangeSeg()}<button class="btn btn-p" onclick="UI.newSale()">${ico("plus")}Shitje e re</button></div></div>
  ${low.map(p => `<div class="alert ${stock(p.id) <= 0 ? "bad" : ""}">⚠︎ <span><b>${esc(p.emri)}</b>: ${stock(p.id) <= 0 ? "stoku u shter" : `vetëm ${int(stock(p.id))} copë mbetur`} (minimumi ${int(p.stokMin)}). <button class="link" onclick="UI.stockMove('${p.id}','hyrje')">Regjistro furnizim →</button></span></div>`).join("")}
  <div class="kpis">
    <div class="kpi"><div class="kpi-l">Të hyrat (pa TVSH)</div><div class="kpi-v">${eur0(rev)}</div><div class="kpi-s">${sales.length} shitje · ${int(kuti)} copë</div></div>
    <div class="kpi"><div class="kpi-l">Fitimi bruto</div><div class="kpi-v" style="color:${gp >= 0 ? "var(--green)" : "var(--red)"}">${eur0(gp)}</div><div class="kpi-s">Neto pas shpenzimeve: ${eur0(gp - exp)}</div></div>
    <div class="kpi" onclick="UI.go('shitjet','pa')" style="cursor:pointer"><div class="kpi-l">Për t'u arkëtuar</div><div class="kpi-v" style="color:${debt > 0 ? "var(--orange)" : "inherit"}">${eur0(debt)}</div><div class="kpi-s">${debtors} klientë me borxh · me TVSH</div></div>
    <div class="kpi"><div class="kpi-l">Arkëtuar (para të hyra)</div><div class="kpi-v">${eur0(cash)}</div><div class="kpi-s">TVSH e faturuar: ${eur0(vatC)}</div></div>
  </div>
  ${expiring.map(b => `<div class="alert ${b.skadon < today() ? "bad" : ""}">⚠︎ <span><b>${esc(prod(b.produktId)?.emri || "")}</b> · ${esc(b.batch || "batch")}: ${int(b.mbetur)} copë ${b.skadon < today() ? "kanë skaduar" : "skadojnë"} më ${fmtD(b.skadon)}.</span></div>`).join("")}
  <div class="card"><div class="card-hd"><div><div class="card-title">Vlera e stokut</div><div class="card-sub">${S.produktet.length} produkte · ${S.klientet.length} klientë</div></div><div class="strong num" style="font-size:18px">${eur0(invVal)}</div></div></div>
  <div class="grid g2">
   <div class="card"><div class="card-hd"><div><div class="card-title">Shitjet mujore</div><div class="card-sub">12 muajt e fundit · pa TVSH</div></div></div>
    <div class="card-bd"><div class="bars">${mv.map((v, i) => `<div class="bar" title="${months[i][1]}: ${eur(v)}"><i class="${v ? "" : "zero"}" style="height:${Math.max(1, v / mx * 140)}px"></i><span>${months[i][1]}</span></div>`).join("")}</div></div></div>
   <div class="card"><div class="card-hd"><div class="card-title">Produktet më të shitura</div><span class="card-sub">${RANGES.find(r => r[0] === S.range)[1]}</span></div>
    ${tops.length ? tops.map(t => `<div class="list-row"><div class="grow ell strong">${esc(t.emri)}</div><span class="muted num">${int(t.q)} copë</span><span class="num strong" style="width:80px;text-align:right">${eur0(t.v)}</span></div>`).join("") : '<div class="empty">Asnjë shitje në këtë periudhë</div>'}
    ${target ? `<div class="list-row" style="display:block"><div style="display:flex;justify-content:space-between" class="small"><span>Targeti i muajit</span><span class="num">${int(tq)} / ${int(target)}</span></div><div class="meter" style="margin-top:6px"><i style="width:${Math.min(100, tq / target * 100)}%"></i></div></div>` : ""}
   </div>
  </div>
  <div class="card"><div class="card-hd"><div class="card-title">Shitjet e fundit</div><button class="link" onclick="UI.go('shitjet')">Shiko krejt</button></div>${salesTable(S.shitjet.slice(0, 6))}</div>`;
};

function salesTable(list) {
  if (!list.length) return '<div class="empty">Ende nuk ka shitje</div>';
  return `<table class="tbl resp"><thead><tr><th>Fatura</th><th>Data</th><th>Klienti</th><th>Produktet</th><th class="r">Totali (me TVSH)</th><th class="r">Mbetur</th><th>Statusi</th></tr></thead><tbody>${list.map(s => {
    const c = saleCalc(s);
    return `<tr class="click" onclick="UI.saleDetail('${esc(s.id)}')"><td class="first num">#${nrS(s)}</td><td data-l="Data">${fmtD(s.data)}</td><td data-l="Klienti" class="strong">${esc(s.bleresi)}</td><td data-l="Produktet" class="muted">${s.items.length > 1 ? s.items.length + " produkte" : esc(s.items[0].emri)} · ${int(c.kuti)}</td><td data-l="Totali" class="r num strong">${eur(c.bruto)}</td><td data-l="Mbetur" class="r num">${c.mbetur > 0 ? `<span style="color:var(--orange)">${eur(c.mbetur)}</span>` : "—"}</td><td data-l="Statusi">${statusTag(c.statusi)}</td></tr>`;
  }).join("")}</tbody></table>`;
}

P.shitjet = (arg) => {
  const f = S.fs || (S.fs = { q: "", st: arg === "pa" ? "borxh" : "", nga: "", deri: "" });
  if (arg === "pa") f.st = "borxh";
  const list = S.shitjet.filter(s => {
    const c = saleCalc(s), q = f.q.toLowerCase();
    if (q && !((s.bleresi || "").toLowerCase().includes(q) || nrS(s).includes(q) || s.items.some(i => (i.emri || "").toLowerCase().includes(q)))) return false;
    if (f.st === "borxh" && c.mbetur <= 0) return false;
    if (f.st === "paguar" && c.statusi !== "paguar") return false;
    if (f.nga && s.data < f.nga) return false; if (f.deri && s.data > f.deri) return false; return true;
  });
  const tot = list.reduce((a, s) => a + saleCalc(s).bruto, 0);
  return `<div class="page-hd"><div><div class="page-title">Shitjet & Faturat</div><div class="page-sub">${list.length} shitje · ${eur(tot)} me TVSH</div></div><div class="actions"><button class="btn btn-s" onclick="UI.exportCSV()">Eksporto CSV</button><button class="btn btn-p" onclick="UI.newSale()">${ico("plus")}Shitje e re</button></div></div>
  <div class="card"><div class="card-hd" style="padding-bottom:10px"></div><div class="filters">
   <div class="fld search">${ico("search")}<input id="f-q" placeholder="Kërko klientin, produktin ose nr. faturës" value="${esc(f.q)}" oninput="UI.filt('q',this.value)"></div>
   <div class="fld"><select onchange="UI.filt('st',this.value)"><option value="">Të gjitha</option><option value="borxh" ${f.st === "borxh" ? "selected" : ""}>Me borxh</option><option value="paguar" ${f.st === "paguar" ? "selected" : ""}>Të paguara</option></select></div>
   <div class="fld"><input type="date" value="${f.nga}" onchange="UI.filt('nga',this.value)" title="Nga"></div>
   <div class="fld"><input type="date" value="${f.deri}" onchange="UI.filt('deri',this.value)" title="Deri"></div>
  </div><div id="sales-list">${salesTable(list)}</div></div>`;
};

P.klientet = () => {
  const q = (S.kq || "").toLowerCase();
  const list = S.klientet.filter(k => !q || (k.emri || "").toLowerCase().includes(q) || (k.qyteti || "").toLowerCase().includes(q));
  return `<div class="page-hd"><div><div class="page-title">Klientët</div><div class="page-sub">Barnatore, dyqane dhe klinika</div></div><div class="actions"><button class="btn btn-p" onclick="UI.editClient()">${ico("plus")}Klient i ri</button></div></div>
  <div class="card"><div class="card-hd" style="padding-bottom:10px"></div><div class="filters"><div class="fld search">${ico("search")}<input placeholder="Kërko klientin ose qytetin" value="${esc(S.kq || "")}" oninput="S.kq=this.value;UI.rerenderList()"></div></div>
  ${list.length ? `<table class="tbl resp"><thead><tr><th>Klienti</th><th>Qyteti</th><th>Kontakti</th><th class="r">Blerje</th><th class="r">Borxhi</th><th>Statusi</th></tr></thead><tbody>${list.map(k => {
    const ss = clientSales(k), b = clientBalance(k), tot = ss.reduce((a, s) => a + saleCalc(s).bruto, 0);
    return `<tr class="click" onclick="UI.clientDetail('${esc(k.id)}')"><td class="first">${esc(k.emri)}</td><td data-l="Qyteti" class="muted">${esc(k.qyteti || "—")}</td><td data-l="Kontakti" class="muted">${esc(k.kontakti || k.telefoni || "—")}</td><td data-l="Blerje" class="r num">${eur(tot)} <span class="muted small">(${ss.length})</span></td><td data-l="Borxhi" class="r num">${b > 0 ? `<span style="color:var(--orange)" class="strong">${eur(b)}</span>` : "—"}</td><td data-l="Statusi">${k.aktiv === false ? '<span class="tag">Joaktiv</span>' : '<span class="tag ok">Aktiv</span>'}</td></tr>`;
  }).join("")}</tbody></table>` : '<div class="empty">Asnjë klient</div>'}</div>`;
};

P.produktet = () => `<div class="page-hd"><div><div class="page-title">Produktet</div><div class="page-sub">Katalogu i produkteve Linea</div></div><div class="actions"><button class="btn btn-p" onclick="UI.editProduct()">${ico("plus")}Produkt i ri</button></div></div>
  <div class="card">${S.produktet.length ? `<table class="tbl resp"><thead><tr><th>Produkti</th><th>SKU</th><th>Kategoria</th><th class="r">Kosto</th><th class="r">Shumicë (me TVSH)</th><th class="r">Stoku</th><th>Statusi</th></tr></thead><tbody>${S.produktet.map(p => {
    const st = stock(p.id);
    return `<tr class="click" onclick="UI.editProduct('${esc(p.id)}')"><td class="first">${esc(p.emri)}</td><td data-l="SKU" class="muted num">${esc(p.sku || "—")}</td><td data-l="Kategoria" class="muted">${esc(p.kategoria || "—")}</td><td data-l="Kosto" class="r num">${eur(p.kosto)}</td><td data-l="Shumicë" class="r num">${eur(p.cmimiShumice)}</td><td data-l="Stoku" class="r num strong" style="color:${st <= Number(p.stokMin || 0) ? "var(--orange)" : "inherit"}">${int(st)}</td><td data-l="Statusi">${p.aktiv === false ? '<span class="tag">Joaktiv</span>' : '<span class="tag ok">Aktiv</span>'}</td></tr>`;
  }).join("")}</tbody></table>` : '<div class="empty">Shto produktin e parë</div>'}</div>`;

const MOVE = { hyrje: ["Furnizim", "ok"], shitje: ["Shitje", "acc"], kthim: ["Kthim", "warn"], rregullim: ["Rregullim", ""], demtim: ["Dëmtim", "bad"], skaduar: ["Skaduar", "bad"] };
P.stoku = () => {
  const pf = S.mp || "";
  const mv = S.levizjet.filter(m => !pf || m.produktId === pf).slice(0, 200);
  return `<div class="page-hd"><div><div class="page-title">Stoku</div><div class="page-sub">Gjendja dhe historia e lëvizjeve</div></div><div class="actions"><button class="btn btn-s" onclick="UI.stockMove('','rregullim')">Rregullim</button><button class="btn btn-p" onclick="UI.stockMove('','hyrje')">${ico("plus")}Furnizim</button></div></div>
  <div class="card"><div class="card-hd"><div class="card-title">Gjendja aktuale</div></div>${S.produktet.map(p => {
    const st = stock(p.id), min = Number(p.stokMin || 0), inn = S.levizjet.filter(m => m.produktId === p.id && m.tipi === "hyrje").reduce((a, m) => a + Number(m.sasia), 0) || 1;
    return `<div class="list-row"><div class="grow"><div class="strong ell">${esc(p.emri)}</div><div class="meter ${st <= 0 ? "out" : st <= min ? "low" : ""}" style="margin-top:7px;max-width:420px"><i style="width:${Math.max(0, Math.min(100, st / inn * 100))}%"></i></div></div><div class="r"><div class="strong num" style="font-size:17px">${int(st)}</div><div class="small muted num">${eur0(Math.max(0, st) * Number(p.kosto || 0))}</div></div></div>`;
  }).join("") || '<div class="empty">Asnjë produkt</div>'}</div>
  <div class="card"><div class="card-hd"><div><div class="card-title">Batch-et</div><div class="card-sub">Daljet ndahen sipas skadencës (FEFO), pastaj sipas datës (FIFO)</div></div></div>${(() => { const bs = batches().filter(b => !pf || b.produktId === pf); return bs.length ? `<table class="tbl resp"><thead><tr><th>Batch</th><th>Produkti</th><th>Hyrë më</th><th>Skadon</th><th class="r">Kosto</th><th class="r">Hyrje</th><th class="r">Mbetur</th></tr></thead><tbody>${bs.map(b => `<tr><td class="first">${esc(b.batch || "—")}</td><td data-l="Produkti">${esc(prod(b.produktId)?.emri || "")}</td><td data-l="Hyrë më">${fmtD(b.data)}</td><td data-l="Skadon">${b.skadon ? `<span class="${b.skadon < today() ? "tag bad" : b.skadon <= addDays(today(), 90) ? "tag warn" : ""}">${fmtD(b.skadon)}</span>` : "—"}</td><td data-l="Kosto" class="r num">${b.kosto != null ? eur(b.kosto) : "—"}</td><td data-l="Hyrje" class="r num">${int(b.hyrje)}</td><td data-l="Mbetur" class="r num strong">${int(b.mbetur)}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Asnjë batch</div>'; })()}</div>
  <div class="card"><div class="card-hd"><div class="card-title">Lëvizjet e stokut</div><div class="fld" style="min-width:180px"><select onchange="S.mp=this.value;UI.render()"><option value="">Të gjitha produktet</option>${S.produktet.map(p => `<option value="${esc(p.id)}" ${pf === p.id ? "selected" : ""}>${esc(p.emri)}</option>`).join("")}</select></div></div>
  ${mv.length ? `<table class="tbl resp"><thead><tr><th>Data</th><th>Lloji</th><th>Produkti</th><th>Shënime</th><th class="r">Sasia</th><th></th></tr></thead><tbody>${mv.map(m => `<tr><td class="first">${fmtD(m.data)}</td><td data-l="Lloji"><span class="tag ${MOVE[m.tipi]?.[1] || ""}">${MOVE[m.tipi]?.[0] || esc(m.tipi)}</span></td><td data-l="Produkti">${esc(prod(m.produktId)?.emri || m.produktId)}</td><td data-l="Shënime" class="muted">${esc(m.shenime || "")}${m.ref ? ` <button class="link small" onclick="UI.saleDetail('${esc(m.ref)}')">shitja →</button>` : ""}</td><td data-l="Sasia" class="r num strong" style="color:${m.sasia > 0 ? "var(--green)" : "var(--text)"}">${m.sasia > 0 ? "+" : ""}${int(m.sasia)}</td><td data-l="">${m.tipi !== "shitje" && !String(m.id).startsWith("mv-init") ? `<button class="link small" style="color:var(--red)" onclick="UI.delMove('${esc(m.id)}')">Fshi</button>` : ""}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Asnjë lëvizje</div>'}</div>`;
};

P.pagesat = () => {
  const list = receipts().filter(inRange), tot = list.reduce((a, p) => a + Number(p.shuma || 0), 0);
  const debt = S.shitjet.reduce((a, s) => a + saleCalc(s).mbetur, 0);
  return `<div class="page-hd"><div><div class="page-title">Pagesat</div><div class="page-sub">Arkëtuar: ${eur(tot)} · Borxh i hapur: ${eur(debt)}</div></div><div class="actions">${rangeSeg()}</div></div>
  <div class="card">${list.length ? `<table class="tbl resp"><thead><tr><th>Data</th><th>Klienti</th><th>Fatura</th><th>Mënyra</th><th>Referenca</th><th class="r">Shuma</th></tr></thead><tbody>${list.map(p => { const s = sale(p.shitjeId); return `<tr class="click" onclick="UI.saleDetail('${esc(p.shitjeId)}')"><td class="first">${fmtD(p.data)}</td><td data-l="Klienti" class="strong">${esc(s?.bleresi || "—")}</td><td data-l="Fatura" class="num">#${nrS(s)}</td><td data-l="Mënyra" class="muted">${esc({ banke: "Bankë", cash: "Cash", tjeter: "Tjetër" }[p.metoda] || p.metoda || "—")}</td><td data-l="Referenca" class="muted">${esc(p.referenca || "—")}</td><td data-l="Shuma" class="r num strong">${eur(p.shuma)}</td></tr>`; }).join("")}</tbody></table>` : '<div class="empty">Asnjë pagesë në këtë periudhë</div>'}</div>`;
};
const EXPCAT = { transport: "Transport", dogana: "Doganë / Shpedicion", qira: "Qira", marketing: "Marketing", pagese: "Paga", furnizim: "Furnizim", tjeter: "Tjetër" };
P.shpenzimet = () => {
  const list = S.shpenzimet.filter(inRange), tot = list.reduce((a, e) => a + Number(e.shuma || 0), 0);
  return `<div class="page-hd"><div><div class="page-title">Shpenzimet</div><div class="page-sub">${list.length} regjistrime · ${eur(tot)}</div></div><div class="actions">${rangeSeg()}<button class="btn btn-p" onclick="UI.editExpense()">${ico("plus")}Shpenzim</button></div></div>
  <div class="card">${list.length ? `<table class="tbl resp"><thead><tr><th>Data</th><th>Përshkrimi</th><th>Kategoria</th><th class="r">Shuma</th></tr></thead><tbody>${list.map(e => `<tr class="click" onclick="UI.editExpense('${esc(e.id)}')"><td class="first">${fmtD(e.data)}</td><td data-l="Përshkrimi">${esc(e.pershkrimi)}</td><td data-l="Kategoria"><span class="tag">${esc(EXPCAT[e.kategoria] || e.kategoria)}</span></td><td data-l="Shuma" class="r num strong">${eur(e.shuma)}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Asnjë shpenzim në këtë periudhë</div>'}</div>`;
};

P.raportet = () => {
  const sales = S.shitjet.filter(inRange), calc = sales.map(saleCalc);
  const rev = calc.reduce((a, c) => a + c.neto, 0), cogs = calc.reduce((a, c) => a + c.kosto, 0), vat = calc.reduce((a, c) => a + c.tvsh, 0);
  const exps = S.shpenzimet.filter(inRange), exp = exps.reduce((a, e) => a + Number(e.shuma || 0), 0);
  const byP = {}; sales.forEach(s => s.items.forEach(it => { const k = it.produktId; byP[k] = byP[k] || { n: it.emri, q: 0, v: 0, c: 0 }; byP[k].q += Number(it.sasia); byP[k].v += lineNet(it); byP[k].c += Number(it.sasia) * Number(it.kosto || 0); }));
  const byK = {}; sales.forEach((s, i) => { const k = s.bleresi || "—"; byK[k] = byK[k] || { q: 0, v: 0, n: 0 }; byK[k].q += calc[i].kuti; byK[k].v += calc[i].neto; byK[k].n++; });
  const byC = {}; exps.forEach(e => byC[e.kategoria] = (byC[e.kategoria] || 0) + Number(e.shuma || 0));
  const pct = (v, t) => t > 0 ? Math.round(v / t * 100) + "%" : "—";
  const row = (l, v, s = "") => `<div class="list-row"><div class="grow ${s}">${l}</div><div class="num ${s}">${v}</div></div>`;
  return `<div class="page-hd"><div><div class="page-title">Raportet</div><div class="page-sub">Të gjitha shumat pa TVSH, përveç kur thuhet ndryshe</div></div><div class="actions">${rangeSeg()}</div></div>
  <div class="grid g2">
   <div class="card"><div class="card-hd"><div class="card-title">Pasqyra e fitimit</div></div>
    ${row("Të hyrat nga shitjet", eur(rev))}${row("Kosto e mallit të shitur", "−" + eur(cogs))}${row("Fitimi bruto", eur(rev - cogs), "strong")}${row("Shpenzimet operative", "−" + eur(exp))}${row("Fitimi neto", `<span style="color:${rev - cogs - exp >= 0 ? "var(--green)" : "var(--red)"}">${eur(rev - cogs - exp)}</span>`, "strong")}${row("TVSH e faturuar (18%)", eur(vat), "muted")}${row("Marzha bruto", pct(rev - cogs, rev), "muted")}</div>
   <div class="card"><div class="card-hd"><div class="card-title">Borxhet e hapura</div><span class="card-sub">me TVSH · krejt periudha</span></div>
    ${S.klientet.map(k => [k, clientBalance(k)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, b]) => `<div class="list-row click" style="cursor:pointer" onclick="UI.clientDetail('${esc(k.id)}')"><div class="grow strong">${esc(k.emri)}</div><div class="num strong" style="color:var(--orange)">${eur(b)}</div></div>`).join("") || '<div class="empty">Asnjë borxh 🎉</div>'}</div>
  </div>
  <div class="card"><div class="card-hd"><div class="card-title">Performanca e produkteve</div></div>${Object.keys(byP).length ? `<table class="tbl resp"><thead><tr><th>Produkti</th><th class="r">Copë</th><th class="r">Të hyrat</th><th class="r">Fitimi bruto</th><th class="r">Marzha</th></tr></thead><tbody>${Object.values(byP).sort((a, b) => b.v - a.v).map(p => `<tr><td class="first">${esc(p.n)}</td><td data-l="Copë" class="r num">${int(p.q)}</td><td data-l="Të hyrat" class="r num">${eur(p.v)}</td><td data-l="Fitimi" class="r num">${eur(p.v - p.c)}</td><td data-l="Marzha" class="r num">${pct(p.v - p.c, p.v)}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Asnjë shitje</div>'}</div>
  <div class="grid g2">
   <div class="card"><div class="card-hd"><div class="card-title">Performanca e klientëve</div></div>${Object.keys(byK).length ? `<table class="tbl resp"><thead><tr><th>Klienti</th><th class="r">Shitje</th><th class="r">Copë</th><th class="r">Të hyrat</th></tr></thead><tbody>${Object.entries(byK).sort((a, b) => b[1].v - a[1].v).map(([n, v]) => `<tr><td class="first">${esc(n)}</td><td data-l="Shitje" class="r num">${v.n}</td><td data-l="Copë" class="r num">${int(v.q)}</td><td data-l="Të hyrat" class="r num">${eur(v.v)}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Asnjë shitje</div>'}</div>
   <div class="card"><div class="card-hd"><div class="card-title">Shpenzimet sipas kategorisë</div></div>${Object.entries(byC).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(esc(EXPCAT[k] || k), eur(v) + ` <span class="muted small">${pct(v, exp)}</span>`)).join("") || '<div class="empty">Asnjë shpenzim</div>'}</div>
  </div>`;
};

P.cilesimet = () => {
  const k = S.kompania, b = S.banka;
  return `<div class="page-hd"><div><div class="page-title">Cilësimet</div><div class="page-sub">Kompania, fatura, siguria dhe të dhënat</div></div></div>
  <div class="grid g2">
  <div class="card"><div class="card-hd"><div><div class="card-title">Kompania</div><div class="card-sub">Shfaqet në çdo faturë</div></div></div><div class="card-bd"><div class="form">
   ${fld("c-emri", "Emri", k.emri)}${fld("c-nui", "NUI", k.nui)}${fld("c-adresa", "Adresa", k.adresa, "full")}${fld("c-tel", "Telefoni", k.telefoni)}${fld("c-email", "Email", k.email)}
   ${fld("b-banka", "Banka", b.banka || "TEB")}${fld("b-llog", "Xhirollogaria", b.llogaria)}${fld("c-afati", "Afati i pagesës (ditë)", k.afati ?? 30, "", "number", 'min="0" step="1"')}
  </div><div style="margin-top:14px"><button class="btn btn-p" onclick="UI.saveCompany()">Ruaj</button></div></div></div>
  <div>
  <div class="card"><div class="card-hd"><div><div class="card-title">Përdoruesi në këtë pajisje</div><div class="card-sub">Shënohet në log-un e aktivitetit</div></div></div><div class="card-bd"><div class="fld"><input id="u-name" value="${esc(user() === "—" ? "" : user())}" placeholder="p.sh. Genis" onchange="try{localStorage.setItem('linea_user',this.value.trim())}catch(e){};UI.toast('U ruajt');renderNav()"></div></div></div>
  <div class="card"><div class="card-hd"><div><div class="card-title">Targeti mujor</div><div class="card-sub">Copë të shitura në muaj (opsionale)</div></div></div><div class="card-bd" style="display:flex;gap:8px"><div class="fld" style="flex:1"><input id="t-target" type="number" min="0" value="${esc(S.config.target || "")}"></div><button class="btn btn-s" onclick="UI.saveTarget()">Ruaj</button></div></div>
  <div class="card"><div class="card-hd"><div><div class="card-title">Fjalëkalimi</div><div class="card-sub">I përbashkët për krejt ekipin</div></div></div><div class="card-bd" style="display:flex;gap:8px;flex-wrap:wrap"><div class="fld" style="flex:1;min-width:160px"><input id="pw-new" type="password" placeholder="Fjalëkalimi i ri (min. 8)" autocomplete="new-password"></div><button class="btn btn-s" onclick="UI.changePw()">Ndrysho</button><button class="btn btn-s" onclick="UI.logout()">Dil</button></div></div>
  <div class="card"><div class="card-hd"><div><div class="card-title">Backup</div><div class="card-sub">Shkarko krejt të dhënat në JSON</div></div></div><div class="card-bd"><button class="btn btn-s" onclick="UI.backup()">Shkarko backup</button></div></div>
  </div></div>
  <div class="card"><div class="card-hd"><div class="card-title">Log i aktivitetit</div><button class="link" onclick="UI.loadLog()">Ngarko</button></div><div id="log-wrap"><div class="empty">Kliko “Ngarko” për ta parë</div></div></div>`;
};
const fld = (id, label, val, cls = "", type = "text", extra = "") => `<div class="fld ${cls}"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(val ?? "")}" ${extra}></div>`;

/* ---------- sheet ---------- */
function openSheet(title, body, foot, size = "") {
  $("sheet").className = "sheet " + size;
  $("sheet").innerHTML = `<div class="sheet-hd"><div class="sheet-title">${title}</div><button class="x" onclick="UI.close()" aria-label="Mbyll">✕</button></div><div class="sheet-bd">${body}</div>${foot ? `<div class="sheet-ft">${foot}</div>` : ""}`;
  $("ov").classList.add("open");
  const f = $("sheet").querySelector("input:not([readonly]),select"); if (f && window.innerWidth > 900) setTimeout(() => f.focus(), 60);
}
$("ov").addEventListener("mousedown", e => { if (e.target.id === "ov") UI.close(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") UI.close(); });
const val = id => ($(id)?.value ?? "").trim();
const num = id => { const v = parseFloat(String($(id)?.value ?? "").replace(",", ".")); return isFinite(v) ? v : NaN; };
function bad(id, msg) { const el = $(id); if (el) { el.closest(".fld")?.classList.add("err"); el.focus(); } UI.toast(msg); return false; }

async function busy(btn, fn) {
  if (btn.disabled) return; const t = btn.innerHTML; btn.disabled = true; btn.innerHTML = "Duke ruajtur…";
  try { await fn(); } catch (e) { console.error(e); UI.toast("Gabim: " + (e.message || "provo përsëri").slice(0, 80)); } finally { btn.disabled = false; btn.innerHTML = t; }
}

/* ---------- UI actions ---------- */
const UI = {
  go(p, arg) { S.page = p; S.arg = arg; if (p !== "shitjet") S.fs = null; location.hash = p; UI.render(); window.scrollTo(0, 0); },
  render() { renderNav(); $("main").innerHTML = (P[S.page] || P.dashboard)(S.arg); S.arg = null; },
  rerenderList() { const a = document.activeElement, id = a && a.selectionStart; UI.render(); const q = document.querySelector(".search input"); if (q) { q.focus(); try { q.setSelectionRange(id, id); } catch (e) { } } },
  setRange(r) { S.range = r; UI.render(); },
  filt(k, v) { S.fs[k] = v; if (k === "q") UI.rerenderList(); else UI.render(); },
  close() { $("ov").classList.remove("open"); },
  toast(t) { const e = $("toast"); e.textContent = t; e.classList.add("show"); clearTimeout(UI._tt); UI._tt = setTimeout(() => e.classList.remove("show"), 2600); },
  more() {
    openSheet("Më shumë", [["produktet", "Produktet", "tag"], ["pagesat", "Pagesat", "wallet"], ["shpenzimet", "Shpenzimet", "wallet"], ["raportet", "Raportet", "chart"], ["cilesimet", "Cilësimet", "gear"]].map(([k, l, i]) => `<button class="nav-item" style="padding:12px 6px;font-size:15px" onclick="UI.close();UI.go('${k}')">${ico(i)}${l}</button>`).join(""), "", "sm");
  },
  logout() { try { localStorage.removeItem("linea_pw"); } catch (e) { } location.reload(); },
  async reload() { await loadAll(); UI.render(); },

  /* ---- sale editor ---- */
  newSale() { UI.editSale(); },
  editSale(id) {
    const s = id ? sale(id) : null;
    S.draft = s ? JSON.parse(JSON.stringify(s.items)).map(it => ({ ...it, cmimiMe: r2(it.cmimi * (1 + (it.tvsh ?? VAT) / 100)) }))
      : [newLine()];
    const k = s ? clientOf(s) : null;
    openSheet(s ? `Ndrysho faturën #${nrS(s)}` : "Shitje e re", `
     <div class="form" style="margin-bottom:18px">
      <div class="fld full"><label for="s-k">Klienti</label><input id="s-k" list="dl-k" value="${esc(s ? s.bleresi : "")}" placeholder="Zgjidh ose shkruaj emrin e klientit" autocomplete="off" oninput="UI.pickClient()"><datalist id="dl-k">${S.klientet.filter(x => x.aktiv !== false).map(x => `<option value="${esc(x.emri)}">`).join("")}</datalist><div class="hint" id="s-k-hint">${k ? "Klient ekzistues" + (k.nui ? " · NUI " + esc(k.nui) : "") : "Klient i ri krijohet automatikisht"}</div></div>
      ${fld("s-d", "Data", s ? s.data : today(), "", "date")}
      <div class="fld"><label for="s-kan">Kanali</label><select id="s-kan">${[["barnatore", "Barnatore"], ["dyqan", "Dyqan / Drogeri"], ["klinika", "Klinikë"], ["online", "Online"], ["tjeter", "Tjetër"]].map(([v, l]) => `<option value="${v}" ${(s ? s.kanali : (k?.lloji || "barnatore")) === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
     </div>
     <div class="card-title" style="margin-bottom:10px">Produktet</div>
     <div id="lines"></div>
     <button class="btn btn-s btn-sm" onclick="UI.addLine()">${ico("plus")}Shto produkt</button>
     <div class="sum" id="sum"></div>
     ${s ? "" : `<div class="form" style="margin-top:18px"><div class="fld"><label for="s-pay">Pagesa tani</label><select id="s-pay" onchange="$('s-payamt-w').style.display=this.value==='pjese'?'':'none'"><option value="jo">Pa paguar (me afat)</option><option value="plote">E paguar plotësisht</option><option value="pjese">Pagesë e pjesshme</option></select></div><div class="fld" id="s-payamt-w" style="display:none"><label for="s-payamt">Shuma e paguar (€)</label><input id="s-payamt" type="number" step="0.01" min="0" inputmode="decimal"></div></div>`}
     <div class="fld" style="margin-top:14px"><label for="s-sh">Shënime</label><input id="s-sh" value="${esc(s ? s.shenime : "")}" placeholder="opsionale"></div>`,
      `${s ? `<button class="btn btn-d" style="margin-right:auto" onclick="UI.delSale('${esc(s.id)}')">Fshi</button>` : ""}<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.saveSale(this,${s ? `'${esc(s.id)}'` : "null"})">${s ? "Ruaj ndryshimet" : "Regjistro shitjen"}</button>`, "lg");
    UI.drawLines();
  },
  pickClient() { const k = S.klientet.find(x => x.emri === val("s-k")); $("s-k-hint").textContent = k ? "Klient ekzistues" + (k.nui ? " · NUI " + k.nui : "") : "Klient i ri krijohet automatikisht"; if (k?.lloji) $("s-kan").value = k.lloji; },
  addLine() { UI.syncLines(); S.draft.push(newLine()); UI.drawLines(); },
  rmLine(i) { UI.syncLines(); S.draft.splice(i, 1); if (!S.draft.length) S.draft.push(newLine()); UI.drawLines(); },
  setProd(i, pid) { UI.syncLines(); const p = prod(pid); const l = S.draft[i]; l.produktId = pid; l.emri = p?.emri || ""; l.sku = p?.sku || ""; l.cmimiMe = Number(p?.cmimiShumice || 0); l.kosto = Number(p?.kosto || 0); l.tvsh = Number(p?.tvsh ?? VAT); UI.drawLines(); },
  syncLines() { S.draft.forEach((l, i) => { if (!$("l-q" + i)) return; l.sasia = parseInt($("l-q" + i).value) || 0; l.cmimiMe = parseFloat($("l-p" + i).value) || 0; l.rabat = parseFloat($("l-r" + i).value) || 0; }); },
  drawLines() {
    const active = S.produktet.filter(p => p.aktiv !== false);
    $("lines").innerHTML = S.draft.map((l, i) => {
      const avail = stock(l.produktId);
      return `<div class="li"><div class="fld prod"><label>Produkti</label><select id="l-p-sel${i}" onchange="UI.setProd(${i},this.value)"><option value="">Zgjidh…</option>${active.concat(l.produktId && !active.some(p => p.id === l.produktId) && prod(l.produktId) ? [prod(l.produktId)] : []).map(p => `<option value="${esc(p.id)}" ${p.id === l.produktId ? "selected" : ""}>${esc(p.emri)} (${int(stock(p.id))} në stok)</option>`).join("")}</select></div>
      <div class="fld"><label>Sasia</label><input id="l-q${i}" type="number" min="1" step="1" inputmode="numeric" value="${l.sasia || ""}" oninput="UI.recalc()"></div>
      <div class="fld"><label>Çmimi me TVSH</label><input id="l-p${i}" type="number" min="0" step="0.01" inputmode="decimal" value="${l.cmimiMe ?? ""}" oninput="UI.recalc()"></div>
      <div class="fld"><label>Rabat %</label><input id="l-r${i}" type="number" min="0" max="100" step="0.5" inputmode="decimal" value="${l.rabat || ""}" placeholder="0" oninput="UI.recalc()"></div>
      <div class="li-tot num" id="l-t${i}"></div>
      <button class="x" style="margin-bottom:5px" title="Hiq" onclick="UI.rmLine(${i})">✕</button></div>`;
    }).join("");
    UI.recalc();
  },
  recalc() {
    UI.syncLines();
    const items = S.draft.map(draftToItem);
    items.forEach((it, i) => { const t = $("l-t" + i); if (t) t.textContent = it.produktId ? eur(lineNet(it) * (1 + it.tvsh / 100)) : ""; });
    const c = saleCalc({ items, id: "_", pagese: "" });
    $("sum").innerHTML = `<div><span>Neto (pa TVSH)</span><span class="num">${eur(c.neto)}</span></div><div><span>TVSH 18%</span><span class="num">${eur(c.tvsh)}</span></div><div class="t"><span>Totali</span><span class="num">${eur(c.bruto)}</span></div>`;
  },
  async saveSale(btn, id) {
    UI.syncLines();
    const old = id ? sale(id) : null;
    const emri = val("s-k"), data = val("s-d");
    if (!emri) return bad("s-k", "Zgjidh klientin");
    if (!data) return bad("s-d", "Vendos datën");
    const items = S.draft.filter(l => l.produktId).map(draftToItem);
    if (!items.length) return UI.toast("Shto së paku një produkt");
    for (const [i, it] of items.entries()) {
      if (!(it.sasia > 0) || !Number.isInteger(it.sasia)) return bad("l-q" + i, "Sasia duhet të jetë numër i plotë > 0");
      if (!(it.cmimi >= 0)) return bad("l-p" + i, "Çmim i pavlefshëm");
      if (it.rabat < 0 || it.rabat > 100) return bad("l-r" + i, "Rabati 0–100%");
    }
    // stoku i mjaftueshëm (merr parasysh sasinë e vjetër kur editohet)
    const need = {}; items.forEach(it => need[it.produktId] = (need[it.produktId] || 0) + it.sasia);
    for (const pid in need) {
      const back = old ? old.items.filter(x => x.produktId === pid).reduce((a, x) => a + Number(x.sasia), 0) : 0;
      const av = stock(pid) + back;
      if (need[pid] > av) return UI.toast(`Stok i pamjaftueshëm për ${prod(pid)?.emri}: ${int(av)} copë`);
    }
    if (!old && val("s-pay") === "pjese") {
      const tot0 = saleCalc({ id: "_", items, pagese: "" }).bruto, a0 = r2(num("s-payamt"));
      if (!(a0 > 0 && a0 <= tot0)) return bad("s-payamt", "Shuma duhet të jetë mes 0 dhe " + eur(tot0));
    }
    await busy(btn, async () => {
      const ops = [];
      let k = S.klientet.find(x => x.emri === emri);
      if (!k) { k = { id: "k-" + (slug(emri) || "x") + "-" + Date.now().toString(36), emri, lloji: val("s-kan"), aktiv: true, krijuar: Date.now() }; ops.push(setOp("klientet", k.id, strip(k))); }
      const yr = data.slice(0, 4), nr = old ? old.nr : await api.next("fatura-" + yr), nrOrig = old ? old.nrOrigjinal : String(nr).padStart(3, "0") + "/" + yr;
      const sid = old ? old.id : "s-" + Date.now();
      const rec = { ...(old ? strip(old) : {}), nr, ...(nrOrig ? { nrOrigjinal: nrOrig } : {}), data, klientId: k.id, bleresi: k.emri, nui: k.nui || "", telefoni: k.telefoni || "", kanali: val("s-kan"), items, shenime: val("s-sh"), krijuar: old ? old.krijuar : Date.now(), ndryshuar: old ? Date.now() : undefined };
      // fushat e vjetra mbahen të sakta për kompatibilitet
      rec.sasia = items.reduce((a, it) => a + it.sasia, 0); rec.cmimi = items.length === 1 ? r4(items[0].cmimi * (1 - items[0].rabat / 100)) : null; rec.cmimiBase = items.length === 1 ? items[0].cmimi : null; rec.rabat = items.length === 1 ? items[0].rabat : 0;
      delete rec.ndryshuar; if (old) rec.ndryshuar = Date.now();
      ops.push(setOp("shitjet", sid, rec));
      if (old) S.levizjet.filter(m => m.ref === sid).forEach(m => ops.push(delOp("levizjet", m.id)));
      items.forEach((it, i) => ops.push(setOp("levizjet", `mv-${sid}-${i}`, { produktId: it.produktId, tipi: "shitje", sasia: -it.sasia, data, ref: sid, shenime: k.emri, krijuar: Date.now() })));
      if (!old) {
        const tot = saleCalc({ id: sid, items, pagese: "" }).bruto, pay = val("s-pay");
        let amt = pay === "plote" ? tot : pay === "pjese" ? r2(num("s-payamt")) : 0;
        if (amt > 0) ops.push(setOp("pagesat", uid("pg"), { shitjeId: sid, klientId: k.id, shuma: amt, data, metoda: "", krijuar: Date.now() }));
        rec.pagese = pay === "plote" ? "paguar" : "pa-paguar";
      }
      ops.push(logOp(old ? "editim" : "shtim", `Fatura ${nrOrig || nr}: ${k.emri} — ${rec.sasia} copë`, old ? strip(old) : null));
      await api.batch(ops);
      await UI.reload(); UI.close(); UI.toast(old ? "Shitja u përditësua" : "Shitja u regjistrua");
      UI.saleDetail(sid);
    });
  },
  delSale(id) {
    const s = sale(id);
    openSheet("Fshi shitjen?", `<p class="muted" style="margin-bottom:14px">Fatura #${nrS(s)} (${esc(s.bleresi)}) fshihet bashkë me pagesat e saj dhe stoku kthehet. Një kopje ruhet në log.</p>${fld("del-pw", "Konfirmo me fjalëkalim", "", "", "password", 'autocomplete="current-password"')}`,
      `<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-d" onclick="UI.confirmDelSale(this,'${esc(id)}')">Fshi</button>`, "sm");
  },
  async confirmDelSale(btn, id) {
    if (!(await rpc("tablets_check", { p_pw: val("del-pw") }))) return bad("del-pw", "Fjalëkalimi gabim");
    const s = sale(id);
    await busy(btn, async () => {
      const ops = [delOp("shitjet", id)];
      S.levizjet.filter(m => m.ref === id).forEach(m => ops.push(delOp("levizjet", m.id)));
      S.pagesat.filter(p => p.shitjeId === id).forEach(p => ops.push(delOp("pagesat", p.id)));
      ops.push(logOp("fshirje", `Fatura #${nrS(s)}: ${s.bleresi}`, { shitja: strip(s), pagesat: S.pagesat.filter(p => p.shitjeId === id) }));
      await api.batch(ops); await UI.reload(); UI.close(); UI.toast("Shitja u fshi");
    });
  },
  saleDetail(id) {
    const s = sale(id); if (!s) return UI.toast("Shitja nuk u gjet");
    const c = saleCalc(s), pays = S.pagesat.filter(p => p.shitjeId === id);
    openSheet(`Fatura #${nrS(s)}`, `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px"><div><div class="strong" style="font-size:16px">${esc(s.bleresi)}</div><div class="muted">${fmtD(s.data)} · ${esc(s.kanali || "")}</div></div>${statusTag(c.statusi)}</div>
      <table class="tbl" style="margin:0 -20px;width:calc(100% + 40px)"><thead><tr><th>Produkti</th><th class="r">Sasia</th><th class="r">Çmimi neto</th><th class="r">Totali neto</th></tr></thead><tbody>${s.items.map(it => `<tr><td>${esc(it.emri)}${it.rabat ? ` <span class="tag warn">−${it.rabat}%</span>` : ""}</td><td class="r num">${int(it.sasia)}</td><td class="r num">${eur(it.cmimi)}</td><td class="r num">${eur(lineNet(it))}</td></tr>`).join("")}</tbody></table>
      <div class="sum"><div><span>Neto</span><span class="num">${eur(c.neto)}</span></div><div><span>TVSH 18%</span><span class="num">${eur(c.tvsh)}</span></div><div class="t"><span>Totali</span><span class="num">${eur(c.bruto)}</span></div><div><span>Paguar</span><span class="num">${eur(c.paguar)}</span></div><div class="strong" style="color:${c.mbetur > 0 ? "var(--orange)" : "var(--green)"}"><span>Mbetur</span><span class="num">${eur(c.mbetur)}</span></div></div>
      <div class="card-title" style="margin:20px 0 6px">Pagesat</div>
      ${pays.length ? pays.map(p => `<div class="list-row" style="padding:9px 0"><div class="grow">${fmtD(p.data)} <span class="muted small">${esc(p.metoda || "")}</span></div><span class="num strong">${eur(p.shuma)}</span><button class="link small" style="color:var(--red);margin-left:10px" onclick="UI.delPay('${esc(p.id)}','${esc(id)}')">Fshi</button></div>`).join("") : `<div class="muted small">${s.pagese === "paguar" ? "E shënuar si e paguar (regjistrim i vjetër)" : "Asnjë pagesë ende"}</div>`}
      ${s.shenime ? `<div class="muted small" style="margin-top:14px">Shënime: ${esc(s.shenime)}</div>` : ""}`,
      `<button class="btn btn-s" style="margin-right:auto" onclick="UI.editSale('${esc(id)}')">Ndrysho</button>${c.mbetur > 0 ? `<button class="btn btn-s" onclick="UI.remind('${esc(id)}')">Rikujtesë</button><button class="btn btn-s" onclick="UI.addPay('${esc(id)}')">Regjistro pagesë</button>` : ""}<button class="btn btn-p" onclick="UI.invoice('${esc(id)}')">Fatura</button>`);
  },
  addPay(id) {
    const c = saleCalc(sale(id));
    openSheet("Regjistro pagesë", `<div class="form">${fld("p-sh", "Shuma (€)", c.mbetur.toFixed(2), "", "number", 'step="0.01" min="0.01" inputmode="decimal"')}${fld("p-d", "Data", today(), "", "date")}<div class="fld"><label for="p-m">Mënyra</label><select id="p-m"><option value="banke">Transfer bankar</option><option value="cash">Cash</option><option value="tjeter">Tjetër</option></select></div>${fld("p-ref", "Referenca", "", "", "text", 'placeholder="p.sh. nr. i transaksionit"')}${fld("p-not", "Shënime", "", "full")}</div><div class="hint muted small" style="margin-top:8px">Mbetur: ${eur(c.mbetur)}</div>`,
      `<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.savePay(this,'${esc(id)}')">Ruaj</button>`, "sm");
  },
  async savePay(btn, id) {
    const s = sale(id), c = saleCalc(s), amt = r2(num("p-sh")), d = val("p-d");
    if (!(amt > 0)) return bad("p-sh", "Vendos shumën");
    if (amt > c.mbetur + 0.004) return bad("p-sh", "Shuma kalon borxhin (" + eur(c.mbetur) + ")");
    if (!d) return bad("p-d", "Vendos datën");
    await busy(btn, async () => {
      const ops = [];
      // regjistrim i vjetër "paguar" pa pagesa: s'ka nevojë; "pa-paguar" vjetër: kalon në model të ri
      ops.push(setOp("pagesat", uid("pg"), { shitjeId: id, klientId: s.klientId || "", shuma: amt, data: d, metoda: val("p-m"), referenca: val("p-ref"), shenime: val("p-not"), nga: user(), krijuar: Date.now() }));
      ops.push(logOp("pagese", `Pagesë ${eur(amt)} për faturën #${nrS(s)} (${s.bleresi})`));
      await api.batch(ops); await UI.reload(); UI.toast("Pagesa u regjistrua"); UI.saleDetail(id);
    });
  },
  async delPay(pid, sid) {
    if (!confirm("Ta fshij këtë pagesë?")) return;
    const p = S.pagesat.find(x => x.id === pid);
    await api.batch([delOp("pagesat", pid), logOp("fshirje", `Pagesë ${eur(p.shuma)} (fatura ${sale(sid)?.nr})`, p)]);
    await UI.reload(); UI.saleDetail(sid); UI.toast("Pagesa u fshi");
  },
  remind(id) {
    const s = sale(id), c = saleCalc(s), tel = (s.telefoni || clientOf(s)?.telefoni || "").replace(/[^0-9]/g, "");
    const m = `Përshëndetje ${s.bleresi || ""},\n\nju kujtojmë për faturën #${nrS(s)} të datës ${fmtD(s.data)}:\n• Totali (me TVSH): ${eur(c.bruto)}\n• Paguar: ${eur(c.paguar)}\n• Mbetur për pagesë: ${eur(c.mbetur)}\n\nJu lutemi ta rregulloni pagesën${S.banka.llogaria ? ` në ${S.banka.banka || "TEB"} ${S.banka.llogaria}` : ""}. Faleminderit!\nLinea G.N. SH.P.K.`;
    if (!confirm("Hap WhatsApp me këtë mesazh?\n\n" + m)) return;
    window.open("https://wa.me/" + tel + "?text=" + encodeURIComponent(m), "_blank", "noopener");
  },

  /* ---- invoice ---- */
  invoice(id) {
    const s = sale(id), c = saleCalc(s), k = S.kompania, b = S.banka, kl = clientOf(s) || {};
    const nr = nrS(s), afati = Number(k.afati ?? 30), due = addDays(s.data, afati);
    const st = c.statusi === "paguar" ? ["Paguar", "ok"] : c.statusi === "pjeserisht" ? ["Pjesërisht paguar", "warn"] : ["Pa paguar", "bad"];
    const vats = {}; s.items.forEach(it => { const r = it.tvsh ?? VAT; vats[r] = vats[r] || { baza: 0, tvsh: 0 }; vats[r].baza += lineNet(it); vats[r].tvsh += lineNet(it) * r / 100; });
    const R = 'style="text-align:right"';
    const html = `<div class="inv" id="inv">
     <div class="inv-top"><div><img src="${LOGO_DARK}" alt="Linea"><div class="inv-co"><b>${esc(k.emri || "Linea G.N. SH.P.K.")}</b><br>${esc(k.adresa || "")}<br>NUI: ${esc(k.nui || "")} · Regjistruar për TVSH${k.telefoni ? "<br>Tel: " + esc(k.telefoni) : ""}${k.email ? "<br>" + esc(k.email) : ""}</div></div>
      <div class="inv-right"><div class="inv-h">FATURË</div><div class="inv-nr">Nr. ${nr}</div>
       <table class="inv-meta"><tr><td>Data e faturës</td><td>${fmtD(s.data)}</td></tr><tr><td>Afati i pagesës</td><td>${fmtD(due)}</td></tr><tr><td>Statusi</td><td><span class="inv-pill ${st[1]}">${st[0]}</span></td></tr></table></div></div>
     <div class="inv-bill"><small>Faturuar për</small><b>${esc(s.bleresi)}</b>${[s.nui || kl.nui ? "NUI: " + esc(s.nui || kl.nui) : "", kl.adresa || kl.qyteti ? esc([kl.adresa, kl.qyteti && !(kl.adresa || "").includes(kl.qyteti) ? kl.qyteti : ""].filter(Boolean).join(", ")) : "", s.telefoni || kl.telefoni ? "Tel: " + esc(s.telefoni || kl.telefoni) : "", kl.kontakti ? "Kontakti: " + esc(kl.kontakti) : ""].filter(Boolean).join("<br>")}</div>
     <table class="inv-items"><thead><tr><th style="width:26px">#</th><th>Përshkrimi</th><th ${R}>Sasia</th><th ${R}>Çmimi pa TVSH</th><th ${R}>Rabat</th><th ${R}>TVSH</th><th ${R}>Vlera pa TVSH</th></tr></thead><tbody>${s.items.map((it, i) => { const sku = it.sku || prod(it.produktId)?.sku, ds = prod(it.produktId)?.pershkrimi; return `<tr><td class="inv-i">${i + 1}</td><td><b>${esc(it.emri)}</b>${sku ? `<span class="inv-sku">${esc(sku)}</span>` : ""}${ds ? `<div class="inv-desc">${esc(ds)}</div>` : ""}</td><td ${R}>${int(it.sasia)} copë</td><td ${R}>${eur(it.cmimi)}</td><td ${R}>${it.rabat ? it.rabat + "%" : "—"}</td><td ${R}>${it.tvsh ?? VAT}%</td><td ${R}><b>${eur(lineNet(it))}</b></td></tr>`; }).join("")}</tbody></table>
     <div class="inv-sum"><div class="inv-pay">${b.llogaria ? `<small>Mënyra e pagesës</small><div>Transfer bankar: <b>${esc(b.banka || "TEB")}</b><br>Xhirollogaria: <b>${esc(b.llogaria)}</b><br>Përfituesi: ${esc(k.emri || "Linea G.N. SH.P.K.")}<br>Përshkrimi: Fatura nr. ${nr}</div>` : ""}<div class="inv-note">Pagesa brenda ${afati} ditëve nga data e faturës.</div>${c.statusi === "paguar" ? '<div class="inv-stamp">PAGUAR</div>' : ""}</div>
      <div class="tot"><div><span>Vlera pa TVSH</span><span>${eur(c.neto)}</span></div>${Object.entries(vats).map(([r, v]) => `<div><span>TVSH ${r}%</span><span>${eur(v.tvsh)}</span></div>`).join("")}<div class="g"><span>Totali për pagesë</span><span>${eur(c.bruto)}</span></div>${c.paguar > 0 && c.mbetur > 0 ? `<div><span>Paguar deri tani</span><span>−${eur(c.paguar)}</span></div><div class="m"><span>Mbetur për pagesë</span><span>${eur(c.mbetur)}</span></div>` : ""}</div></div>
     <div class="inv-sign"><div><span></span>Lëshoi</div><div><span></span>Pranoi</div></div>
     <div class="inv-foot">${esc(k.emri || "Linea G.N. SH.P.K.")} · NUI ${esc(k.nui || "")} · ${esc(k.web || "lineaaligners.com")}<br>Faleminderit për bashkëpunimin!</div></div>`;
    openSheet("Fatura #" + nr, `<div class="inv-wrap">${html}</div>`,
      `<button class="btn btn-s" style="margin-right:auto" onclick="UI.saleDetail('${esc(id)}')">← Kthehu</button><button class="btn btn-s" onclick="UI.print()">Printo</button><button class="btn btn-s" onclick="UI.pdf(this,'${esc(id)}')">Shkarko PDF</button><button class="btn btn-wa" onclick="UI.sendInv(this,'${esc(id)}')">WhatsApp</button>`, "lg");
  },
  print() { const a = $("print-area"); a.innerHTML = $("inv").outerHTML; a.style.display = "block"; window.print(); setTimeout(() => { a.style.display = "none"; a.innerHTML = ""; }, 500); },
  async makePdf() {
    if (!window.jspdf) await Promise.all(["https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js", "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"].map(src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); })));
    const wrap = document.createElement("div"); wrap.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff";
    wrap.innerHTML = $("inv").outerHTML; wrap.firstChild.style.width = "794px"; wrap.firstChild.style.minHeight = "1123px"; wrap.firstChild.style.padding = "52px 56px"; document.body.appendChild(wrap);
    try {
      await Promise.all([...wrap.querySelectorAll("img")].map(i => i.complete ? 0 : new Promise(r => i.onload = i.onerror = r)));
      const cv = await html2canvas(wrap.firstChild, { scale: 2, backgroundColor: "#fff" });
      const pdf = new jspdf.jsPDF({ unit: "mm", format: "a4" }); const w = 210, h = cv.height * w / cv.width;
      const pagePx = Math.floor(cv.width * 297 / w); let y = 0;
      while (y < cv.height) { const sh = Math.min(pagePx, cv.height - y), part = document.createElement("canvas"); part.width = cv.width; part.height = sh; const cx = part.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, part.width, sh); cx.drawImage(cv, 0, y, cv.width, sh, 0, 0, cv.width, sh); if (y) pdf.addPage(); pdf.addImage(part.toDataURL("image/jpeg", .95), "JPEG", 0, 0, w, sh * w / cv.width); y += sh; }
      return pdf.output("blob");
    } finally { wrap.remove(); }
  },
  pdfName(id) { const s = sale(id); return "Fature-" + nrS(s).replace(/\//g, "-") + "-" + (slug(s.bleresi) || "Linea") + ".pdf"; },
  async pdf(btn, id) { await busy(btn, async () => { const b = await UI.makePdf(); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = UI.pdfName(id); a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }); },
  async sendInv(btn, id) {
    const s = sale(id), c = saleCalc(s);
    const msg = `Përshëndetje ${s.bleresi}, ju dërgojmë faturën #${nrS(s)}: ${eur(c.bruto)} me TVSH.${S.banka.llogaria ? ` Pagesa: ${S.banka.banka || "TEB"} ${S.banka.llogaria}.` : ""} Faleminderit!`;
    await busy(btn, async () => {
      const blob = await UI.makePdf(), file = new File([blob], UI.pdfName(id), { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: msg }); } catch (e) { if (e.name !== "AbortError") throw e; } }
      else { const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = file.name; a.click(); window.open("https://wa.me/" + (s.telefoni || "").replace(/[^0-9]/g, "") + "?text=" + encodeURIComponent(msg), "_blank", "noopener"); UI.toast("PDF u shkarkua, bashkangjite në WhatsApp"); }
    });
  },

  /* ---- clients ---- */
  clientDetail(id) {
    const k = klient(id); if (!k) return;
    const ss = clientSales(k), bal = clientBalance(k), tot = ss.reduce((a, s) => a + saleCalc(s).bruto, 0);
    const pays = S.pagesat.filter(p => p.klientId === k.id || ss.some(s => s.id === p.shitjeId));
    openSheet(esc(k.emri), `
      <div class="kpis" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px"><div class="kpi"><div class="kpi-l">Blerje totale</div><div class="kpi-v" style="font-size:18px">${eur(tot)}</div></div><div class="kpi"><div class="kpi-l">Fatura</div><div class="kpi-v" style="font-size:18px">${ss.length}</div></div><div class="kpi"><div class="kpi-l">Borxhi</div><div class="kpi-v" style="font-size:18px;color:${bal > 0 ? "var(--orange)" : "inherit"}">${eur(bal)}</div></div></div>
      <dl class="dl">${[["Lloji", k.lloji], ["Kontakti", k.kontakti], ["Telefoni", k.telefoni], ["Email", k.email], ["Adresa", k.adresa], ["Qyteti", k.qyteti], ["NUI", k.nui], ["Shënime", k.shenime]].filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("") || '<dt class="muted">Pa të dhëna kontakti</dt><dd></dd>'}</dl>
      <div class="card-title" style="margin:20px 0 6px">Faturat</div><div style="margin:0 -20px">${salesTable(ss)}</div>
      <div class="card-title" style="margin:16px 0 6px">Pagesat</div>${pays.length ? pays.map(p => `<div class="list-row" style="padding:8px 0"><div class="grow">${fmtD(p.data)} <span class="muted small">fatura #${nrS(sale(p.shitjeId))}</span></div><b class="num">${eur(p.shuma)}</b></div>`).join("") : '<div class="muted small">Asnjë pagesë e regjistruar veçmas</div>'}`,
      `<button class="btn btn-s" style="margin-right:auto" onclick="UI.editClient('${esc(k.id)}')">Ndrysho</button>${k.telefoni ? `<a class="btn btn-s" href="tel:${esc(k.telefoni)}">Thirr</a>` : ""}<button class="btn btn-p" onclick="UI.close();UI.newSale();setTimeout(()=>{$('s-k').value=${esc(JSON.stringify(k.emri))};UI.pickClient()},30)">Shitje e re</button>`, "lg");
  },
  editClient(id) {
    const k = id ? klient(id) : {};
    openSheet(id ? "Ndrysho klientin" : "Klient i ri", `<div class="form">${fld("k-emri", "Emri i biznesit *", k.emri, "full")}
      <div class="fld"><label for="k-lloji">Lloji</label><select id="k-lloji">${[["barnatore", "Barnatore"], ["dyqan", "Dyqan / Drogeri"], ["klinika", "Klinikë"], ["online", "Online"], ["tjeter", "Tjetër"]].map(([v, l]) => `<option value="${v}" ${k.lloji === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      ${fld("k-nui", "NUI", k.nui)}${fld("k-kont", "Personi kontaktues", k.kontakti)}${fld("k-tel", "Telefoni", k.telefoni, "", "tel")}${fld("k-email", "Email", k.email, "", "email")}${fld("k-qyt", "Qyteti", k.qyteti)}${fld("k-adr", "Adresa", k.adresa, "full")}${fld("k-sh", "Shënime", k.shenime, "full")}
      <div class="fld"><label for="k-akt">Statusi</label><select id="k-akt"><option value="1">Aktiv</option><option value="0" ${k.aktiv === false ? "selected" : ""}>Joaktiv</option></select></div></div>`,
      `<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.saveClient(this,${id ? `'${esc(id)}'` : "null"})">Ruaj</button>`);
  },
  async saveClient(btn, id) {
    const emri = val("k-emri"); if (!emri) return bad("k-emri", "Shkruaj emrin");
    if (S.klientet.some(k => k.emri.toLowerCase() === emri.toLowerCase() && k.id !== id)) return bad("k-emri", "Ky klient ekziston");
    const old = id ? klient(id) : null;
    const rec = { ...(old ? strip(old) : { krijuar: Date.now() }), emri, lloji: val("k-lloji"), nui: val("k-nui"), kontakti: val("k-kont"), telefoni: val("k-tel"), email: val("k-email"), qyteti: val("k-qyt"), adresa: val("k-adr"), shenime: val("k-sh"), aktiv: val("k-akt") === "1" };
    const kid = id || "k-" + (slug(emri) || "x") + "-" + Date.now().toString(36);
    await busy(btn, async () => {
      const ops = [setOp("klientet", kid, rec), logOp(old ? "editim" : "shtim", "Klienti: " + emri)];
      if (old && old.emri !== emri) clientSales(old).forEach(s => ops.push(setOp("shitjet", s.id, { ...strip(s), klientId: kid }))); // fatura ruan emrin historik
      await api.batch(ops); await UI.reload(); UI.toast("Klienti u ruajt"); UI.clientDetail(kid);
    });
  },

  /* ---- products ---- */
  editProduct(id) {
    const p = id ? prod(id) : { tvsh: VAT, aktiv: true, stokMin: 0 };
    const cats = [...new Set(S.produktet.map(x => x.kategoria).filter(Boolean))];
    openSheet(id ? "Ndrysho produktin" : "Produkt i ri", `<div class="form">${fld("p-emri", "Emri *", p.emri, "full")}${fld("p-sku", "SKU / Kodi", p.sku)}
      <div class="fld"><label for="p-kat">Kategoria</label><input id="p-kat" list="dl-cat" value="${esc(p.kategoria || "")}"><datalist id="dl-cat">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
      ${fld("p-desc", "Përshkrimi (shfaqet në faturë)", p.pershkrimi, "full")}
      ${fld("p-kosto", "Kosto blerjeje / copë (€)", p.kosto, "", "number", 'step="0.01" min="0" inputmode="decimal"')}${fld("p-tvsh", "TVSH %", p.tvsh ?? VAT, "", "number", 'step="1" min="0" max="100"')}
      ${fld("p-sh", "Çmimi me shumicë, me TVSH (€)", p.cmimiShumice, "", "number", 'step="0.01" min="0" inputmode="decimal"')}${fld("p-pk", "Çmimi me pakicë, me TVSH (€)", p.cmimiPakice, "", "number", 'step="0.01" min="0" inputmode="decimal"')}
      ${fld("p-min", "Stoku minimal (alarm)", p.stokMin, "", "number", 'step="1" min="0"')}
      <div class="fld"><label for="p-akt">Statusi</label><select id="p-akt"><option value="1">Aktiv</option><option value="0" ${p.aktiv === false ? "selected" : ""}>Joaktiv</option></select></div>
      ${id ? "" : fld("p-st", "Stoku fillestar (copë)", "", "", "number", 'step="1" min="0"')}</div>
      ${id ? (() => { let q = 0, v = 0, c = 0; S.shitjet.forEach(s => s.items.filter(it => it.produktId === id).forEach(it => { q += Number(it.sasia); v += lineNet(it); c += Number(it.sasia) * Number(it.kosto || 0); })); return `<div class="kpis" style="grid-template-columns:repeat(3,1fr);margin:16px 0 8px"><div class="kpi"><div class="kpi-l">Stoku</div><div class="kpi-v" style="font-size:18px">${int(stock(id))}</div></div><div class="kpi"><div class="kpi-l">Shitur gjithsej</div><div class="kpi-v" style="font-size:18px">${int(q)}</div></div><div class="kpi"><div class="kpi-l">Fitimi bruto</div><div class="kpi-v" style="font-size:18px">${eur0(v - c)}</div></div></div><div class="muted small">Stoku ndryshohet te faqja Stoku. Ndryshimi i kostos/çmimit vlen vetëm për shitjet e reja; faturat e vjetra ruajnë vlerat origjinale. Produktet me shitje nuk fshihen. Bëji “Joaktiv” për t'i arkivuar.</div>`; })() : ""}`,
      `<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.saveProduct(this,${id ? `'${esc(id)}'` : "null"})">Ruaj</button>`);
  },
  async saveProduct(btn, id) {
    const emri = val("p-emri"); if (!emri) return bad("p-emri", "Shkruaj emrin");
    const kosto = num("p-kosto"), sh = num("p-sh"), tv = num("p-tvsh");
    if (!(kosto >= 0)) return bad("p-kosto", "Vendos koston");
    if (!(sh >= 0)) return bad("p-sh", "Vendos çmimin me shumicë");
    if (!(tv >= 0 && tv <= 100)) return bad("p-tvsh", "TVSH e pavlefshme");
    const sku = val("p-sku");
    if (sku && S.produktet.some(p => (p.sku || "").toLowerCase() === sku.toLowerCase() && p.id !== id)) return bad("p-sku", "SKU ekziston");
    const old = id ? prod(id) : null;
    const pid = id || (slug(emri) || "p") + "-" + Date.now().toString(36);
    const rec = { ...(old ? strip(old) : { krijuar: Date.now() }), emri, sku, kategoria: val("p-kat"), pershkrimi: val("p-desc"), kosto: r4(kosto), tvsh: tv, cmimiShumice: r2(sh), cmimiPakice: isFinite(num("p-pk")) ? r2(num("p-pk")) : null, stokMin: parseInt(val("p-min")) || 0, aktiv: val("p-akt") === "1" };
    await busy(btn, async () => {
      const ops = [setOp("produktet", pid, rec), logOp(old ? "editim" : "shtim", "Produkti: " + emri, old ? strip(old) : null)];
      const st = parseInt(val("p-st")); if (!old && st > 0) ops.push(setOp("levizjet", uid("mv"), { produktId: pid, tipi: "hyrje", sasia: st, kosto: r4(kosto), data: today(), shenime: "Stoku fillestar", krijuar: Date.now() }));
      await api.batch(ops); await UI.reload(); UI.close(); UI.toast("Produkti u ruajt");
    });
  },

  /* ---- stock ---- */
  stockMove(pid, tipi) {
    openSheet(tipi === "hyrje" ? "Furnizim i ri" : "Lëvizje stoku", `<div class="form">
      <div class="fld full"><label for="m-p">Produkti</label><select id="m-p">${S.produktet.map(p => `<option value="${esc(p.id)}" ${p.id === pid ? "selected" : ""}>${esc(p.emri)} (${int(stock(p.id))})</option>`).join("")}</select></div>
      <div class="fld"><label for="m-t">Lloji</label><select id="m-t" onchange="$('m-k-w').style.display=$('m-b-w').style.display=this.value==='hyrje'?'':'none';$('m-hint').textContent=this.value==='rregullim'?'Përdor numër negativ për ta ulur stokun':''">${[["hyrje", "Furnizim / batch i ri"], ["kthim", "Kthim nga klienti"], ["demtim", "Dëmtim"], ["skaduar", "Skaduar"], ["rregullim", "Rregullim (inventarizim)"]].map(([v, l]) => `<option value="${v}" ${v === tipi ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="fld"><label for="m-q">Sasia (copë)</label><input id="m-q" type="number" step="1" inputmode="numeric"><div class="hint" id="m-hint">${tipi === "rregullim" ? "Përdor numër negativ për ta ulur stokun" : ""}</div></div>
      ${fld("m-d", "Data", today(), "", "date")}
      <div class="fld" id="m-k-w" style="${tipi === "hyrje" ? "" : "display:none"}"><label for="m-k">Kosto / copë (€)</label><input id="m-k" type="number" step="0.01" min="0" inputmode="decimal"><div class="hint">Përditëson koston e produktit për shitjet e reja</div></div>
      <div id="m-b-w" class="full" style="${tipi === "hyrje" ? "" : "display:none"}"><div class="form">${fld("m-b", "Nr. i batch-it", "", "", "text", 'placeholder="p.sh. Batch 2"')}${fld("m-exp", "Skadon më (opsionale)", "", "", "date")}${fld("m-f", "Furnitori", "", "full")}</div></div>
      ${fld("m-sh", "Shënime / arsyeja", "", "full")}</div>`,
      `<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.saveMove(this)">Ruaj</button>`);
    if (pid && tipi === "hyrje") $("m-k").value = prod(pid)?.kosto ?? "";
  },
  async saveMove(btn) {
    const pid = val("m-p"), t = val("m-t"), q = parseInt(val("m-q")), d = val("m-d");
    if (!pid) return UI.toast("Zgjidh produktin");
    if (!q || (t !== "rregullim" && q < 0)) return bad("m-q", "Sasi e pavlefshme");
    if (!d) return bad("m-d", "Vendos datën");
    const signed = (t === "demtim" || t === "skaduar") ? -Math.abs(q) : t === "rregullim" ? q : Math.abs(q);
    if (stock(pid) + signed < 0) return bad("m-q", "Stoku s'mund të dalë negativ (" + int(stock(pid)) + " në stok)");
    const ops = [], rec = { produktId: pid, tipi: t, sasia: signed, data: d, shenime: val("m-sh"), nga: user(), krijuar: Date.now() };
    if (t === "hyrje") { rec.batch = val("m-b"); rec.skadon = val("m-exp"); rec.furnitori = val("m-f"); }
    if (t === "hyrje" && isFinite(num("m-k")) && num("m-k") >= 0) { rec.kosto = r4(num("m-k")); const p = prod(pid); if (p && Number(p.kosto) !== rec.kosto) ops.push(setOp("produktet", pid, { ...strip(p), kosto: rec.kosto })); }
    ops.push(setOp("levizjet", uid("mv"), rec), logOp("stok", `${MOVE[t][0]}: ${prod(pid)?.emri} ${signed > 0 ? "+" : ""}${signed}`));
    await busy(btn, async () => { await api.batch(ops); await UI.reload(); UI.close(); UI.toast("Stoku u përditësua"); });
  },
  async delMove(id) {
    const m = S.levizjet.find(x => x.id === id); if (!m || !confirm("Ta fshij këtë lëvizje stoku?")) return;
    if (stock(m.produktId) - m.sasia < 0) return UI.toast("S'mund të fshihet: stoku do dilte negativ");
    await api.batch([delOp("levizjet", id), logOp("fshirje", "Lëvizje stoku: " + (prod(m.produktId)?.emri || "") + " " + m.sasia, m)]); await UI.reload(); UI.toast("U fshi");
  },

  /* ---- expenses ---- */
  editExpense(id) {
    const e = id ? S.shpenzimet.find(x => x.id === id) : {};
    openSheet(id ? "Ndrysho shpenzimin" : "Shpenzim i ri", `<div class="form">${fld("e-p", "Përshkrimi *", e.pershkrimi, "full")}<div class="fld"><label for="e-k">Kategoria</label><select id="e-k">${Object.entries(EXPCAT).map(([v, l]) => `<option value="${v}" ${e.kategoria === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>${fld("e-s", "Shuma (€) *", e.shuma, "", "number", 'step="0.01" min="0" inputmode="decimal"')}${fld("e-d", "Data", e.data || today(), "", "date")}${fld("e-sh", "Shënime", e.shenime)}</div>`,
      `${id ? `<button class="btn btn-d" style="margin-right:auto" onclick="UI.delExpense(this,'${esc(id)}')">Fshi</button>` : ""}<button class="btn btn-s" onclick="UI.close()">Anulo</button><button class="btn btn-p" onclick="UI.saveExpense(this,${id ? `'${esc(id)}'` : "null"})">Ruaj</button>`, "sm");
  },
  async saveExpense(btn, id) {
    const p = val("e-p"), s = num("e-s"), d = val("e-d");
    if (!p) return bad("e-p", "Shkruaj përshkrimin"); if (!(s > 0)) return bad("e-s", "Vendos shumën"); if (!d) return bad("e-d", "Vendos datën");
    const old = id ? S.shpenzimet.find(x => x.id === id) : null;
    const rec = { pershkrimi: p, kategoria: val("e-k"), shuma: r2(s), data: d, shenime: val("e-sh"), krijuar: old ? old.krijuar : Date.now() };
    await busy(btn, async () => { await api.batch([setOp("shpenzimet", id || "sh-" + Date.now(), rec), logOp(old ? "editim" : "shtim", `Shpenzim: ${p} ${eur(s)}`, old ? strip(old) : null)]); await UI.reload(); UI.close(); UI.toast("U ruajt"); });
  },
  async delExpense(btn, id) {
    if (!confirm("Ta fshij këtë shpenzim?")) return; const e = S.shpenzimet.find(x => x.id === id);
    await busy(btn, async () => { await api.batch([delOp("shpenzimet", id), logOp("fshirje", `Shpenzim: ${e.pershkrimi} ${eur(e.shuma)}`, strip(e))]); await UI.reload(); UI.close(); UI.toast("U fshi"); });
  },

  /* ---- settings ---- */
  async saveCompany() {
    const k = { emri: val("c-emri"), nui: val("c-nui"), adresa: val("c-adresa"), telefoni: val("c-tel"), email: val("c-email"), web: S.kompania.web || "lineaaligners.com", afati: parseInt(val("c-afati")) >= 0 ? parseInt(val("c-afati")) : 30 };
    const b = { banka: val("b-banka") || "TEB", llogaria: val("b-llog") };
    await api.batch([setOp("cilesimet", "kompania", k), setOp("stoku", "banka", b), logOp("editim", "Të dhënat e kompanisë")]); S.kompania = k; S.banka = b; UI.toast("U ruajt");
  },
  async saveTarget() { const t = parseInt(val("t-target")) || 0; const c = { ...S.config, target: t }; await api.batch([setOp("stoku", "config", c)]); S.config = c; UI.toast("Targeti u ruajt"); },
  async changePw() {
    const v = $("pw-new").value; if (v.length < 8) return bad("pw-new", "Së paku 8 karaktere");
    await rpc("tablets_set_pw", { p_pw: pw(), p_new: v }); try { localStorage.setItem("linea_pw", v); } catch (e) { }
    $("pw-new").value = ""; await api.batch([logOp("editim", "Fjalëkalimi u ndryshua")]); UI.toast("Fjalëkalimi u ndryshua");
  },
  backup() {
    const d = { versioni: 2, eksportuar: new Date().toISOString(), ...Object.fromEntries(["produktet", "klientet", "shitjet", "pagesat", "levizjet", "shpenzimet", "config", "banka", "kompania"].map(k => [k, S[k]])) };
    const u = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); const a = document.createElement("a"); a.href = u; a.download = "linea-backup-" + today() + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  },
  async loadLog() {
    const l = (await api.list("log")).sort((a, b) => (b.krijuar || 0) - (a.krijuar || 0)).slice(0, 60);
    $("log-wrap").innerHTML = l.length ? `<table class="tbl resp"><thead><tr><th>Koha</th><th>Veprimi</th><th>Detaje</th><th>Nga</th></tr></thead><tbody>${l.map(x => { const d = new Date(x.krijuar); return `<tr><td class="first num">${fmtD(ymd(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}</td><td data-l="Veprimi"><span class="tag ${x.veprimi === "fshirje" ? "bad" : x.veprimi === "shtim" ? "ok" : ""}">${esc(x.veprimi)}</span></td><td data-l="Detaje">${esc(x.detaje)}</td><td data-l="Nga" class="muted">${esc(x.nga || "—")}</td></tr>`; }).join("")}</tbody></table>` : '<div class="empty">Asnjë aktivitet</div>';
  },
  exportCSV() {
    const h = ["Nr", "Data", "Klienti", "NUI", "Kanali", "Produkti", "Sasia", "Çmimi neto", "Rabat %", "Neto", "TVSH", "Totali", "Paguar", "Mbetur", "Statusi"];
    const rows = []; S.shitjet.forEach(s => { const c = saleCalc(s); s.items.forEach((it, i) => { const n = lineNet(it), v = r2(n * (it.tvsh ?? VAT) / 100); rows.push([s.nr, s.data, s.bleresi, s.nui || "", s.kanali || "", it.emri, it.sasia, nf.format(it.cmimi), it.rabat || 0, nf.format(n), nf.format(v), nf.format(n + v), i === 0 ? nf.format(c.paguar) : "", i === 0 ? nf.format(c.mbetur) : "", i === 0 ? c.statusi : ""]); }); });
    const csv = [h, ...rows].map(r => r.map(x => '"' + String(x ?? "").replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const u = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = u; a.download = "linea-shitjet-" + today() + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  },
};
function newLine() { const p = S.produktet.filter(x => x.aktiv !== false); const d = p.length === 1 ? p[0] : null; return { produktId: d?.id || "", emri: d?.emri || "", sasia: 0, cmimiMe: d ? Number(d.cmimiShumice || 0) : 0, rabat: 0, kosto: Number(d?.kosto || 0), tvsh: Number(d?.tvsh ?? VAT) }; }
/* çmimi futet ME TVSH; ruhet neto me 4 decimale (p.sh. 4.00 → 3.3898) */
function draftToItem(l) { const tv = Number(l.tvsh ?? VAT); return { produktId: l.produktId, emri: l.emri || prod(l.produktId)?.emri || "", sku: l.sku ?? prod(l.produktId)?.sku ?? "", sasia: Number(l.sasia) || 0, cmimi: r4((Number(l.cmimiMe) || 0) / (1 + tv / 100)), rabat: Number(l.rabat) || 0, kosto: Number(l.kosto ?? prod(l.produktId)?.kosto ?? 0), tvsh: tv }; }
window.UI = UI; window.S = S; window.$ = $; window.renderNav = renderNav;

/* ---------- boot ---------- */
/* Logo origjinal (/logo.svg, i bardhë) ngjyroset në vjollcën Linea për faturë */
let LOGO_DARK = "/logo.svg";
fetch("/logo.svg").then(r => r.text()).then(t => { LOGO_DARK = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(t.replace(/#ffffff/gi, "#4E4F9E").replace(/<\?xml[^>]*>/, "").replace(/\swidth="[^"]*"\s*height="[^"]*"/, ' width="333" height="212" preserveAspectRatio="xMinYMid meet"')); }).catch(() => { });
async function gate() {
  if (pw() && await rpc("tablets_check", { p_pw: pw() }).catch(() => false)) return;
  $("loader").style.display = "none"; $("gate").style.display = "flex"; $("gate-pw").focus();
  await new Promise(res => {
    const go = async () => {
      const v = $("gate-pw").value; if (!v) return; $("gate-msg").textContent = ""; $("gate-btn").disabled = true; $("gate-btn").textContent = "Duke kontrolluar…";
      const ok = await rpc("tablets_check", { p_pw: v }).catch(() => false);
      $("gate-btn").disabled = false; $("gate-btn").textContent = "Hyr";
      if (ok) { try { localStorage.setItem("linea_pw", v); } catch (e) { } $("gate").style.display = "none"; res(); }
      else { $("gate-msg").textContent = "Fjalëkalimi gabim."; $("gate-pw").value = ""; $("gate-pw").focus(); }
    };
    $("gate-btn").onclick = go; $("gate-pw").onkeydown = e => { if (e.key === "Enter") go(); };
  });
}
(async function boot() {
  try {
    await gate(); $("loader").style.display = "flex";
    await loadAll();
    const h = location.hash.slice(1); if (P[h]) S.page = h;
    UI.render();
  } catch (e) { console.error(e); $("main").innerHTML = `<div class="card"><div class="empty">S'u ngarkuan të dhënat. Kontrollo internetin dhe <button class="link" onclick="location.reload()">provo përsëri</button>.</div></div>`; }
  $("loader").style.opacity = 0; setTimeout(() => $("loader").style.display = "none", 300);
})();
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (P[h] && h !== S.page) { S.page = h; UI.render(); } });
