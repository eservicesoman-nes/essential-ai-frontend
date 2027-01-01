// crm.js - light CRM, stage 1 (1 Jan 2027). Replaces the Leads page when clients.modules.crm is true.
// Every read and write goes through the backend (/api/crm/...), which enforces the rights; this file only shows them.
// All user text is rendered with esc() - never as HTML. Nothing here calls a lead, except the nesadmin-only Sara button,
// which is the same code-protected callWithSara() as on the standard Leads page.

let CRM = null;
const CRM_STAGES = ['new', 'contacted', 'qualified', 'offer_sent', 'won', 'lost'];
const CRM_COLORS = { new: '#409cff', contacted: '#8f88e8', qualified: '#39c5cf', offer_sent: '#d29922', won: '#3fb950', lost: '#8b949e' };
const CRM_LEVELS = { hot: '#f85149', warm: '#f0883e', cold: '#39c5cf' };
const CRM_CHANNELS = { call: 'ti-phone', email: 'ti-mail', whatsapp: 'ti-brand-whatsapp', meeting: 'ti-users' };

function crmEnabled() {
  return Boolean(window.clientModules && window.clientModules.crm === true && userClientId && ['ceo', 'manager', 'staff', 'nesadmin'].includes(userRole));
}
// Export and delete are for the CEO, managers and nesadmin only, as in the database rules (also used by the standard Leads page).
function canExportLeads() { return ['ceo', 'manager', 'nesadmin'].includes(userRole); }

// Menu name: "Leads & CRM" for people who can open or ask for the CRM, plain "Leads" for everyone else.
function crmNavLabel() {
  const el = document.querySelector('[data-view="leads"] [data-i18n]');
  if (!el) return;
  const key = crmEnabled() || canExportLeads() ? 'crm.nav' : 'nav.leads';
  el.setAttribute('data-i18n', key);
  el.textContent = key === 'crm.nav' ? crt('nav', 'Leads & CRM') : t(key);
}

function crt(key, fallback) { return t('crm.' + key, fallback); }
function crmStage(s) { return crt('stage_' + s, { new: 'New', contacted: 'Contacted', qualified: 'Qualified', offer_sent: 'Offer sent', won: 'Won', lost: 'Lost' }[s] || s); }
function crmLevel(s) { return crt('level_' + s, { hot: 'Hot', warm: 'Warm', cold: 'Cold' }[s] || s); }
function crmChannel(s) { return crt('ch_' + s, { call: 'Call', email: 'Email', whatsapp: 'WhatsApp', meeting: 'Meeting' }[s] || s); }
function crmMoney(v) { return CRM.currency + ' ' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 3 }); }
function crmDate(d) {
  try { return new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString(getDateLocale('en-GB'), { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
}
function crmWho(id) {
  if (!id) return crt('notAssigned', 'Not assigned');
  const p = CRM.team.find((u) => u.id === id);
  if (!p && id === CRM.me) return crt('you', 'You');
  return p ? p.name : crt('former', 'Not in the team');
}
const crmOpen = (l) => l.stage !== 'won' && l.stage !== 'lost';

async function crmApi(method, path, body) {
  const opts = { method, headers: { 'Authorization': 'Bearer ' + session.access_token } };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const r = await fetch(API_URL + '/api/crm' + path + (CRM && CRM.client ? '?client_id=' + encodeURIComponent(CRM.client) : ''), opts);
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw Object.assign(new Error(j.error || ('HTTP ' + r.status)), { status: r.status });
  return j;
}
function crmErr(e) { showToast('❌ ' + crt('error', 'Something went wrong') + ': ' + ((e && e.message) || e)); }

const CRM_CSS = `
.crm,.crm-pn,#crmCompany,#crmDash{--ui:'Inter','Syne','Cairo',sans-serif;font-family:var(--ui);--crm-blue:color-mix(in srgb,var(--nes-blue) 50%,#9cc8ff)}
[data-theme="light"] :is(.crm,.crm-pn,#crmCompany,#crmDash){--crm-blue:var(--nes-blue)}
.crm{display:flex;flex-direction:column;gap:16px;color:var(--text)}
.crm-row{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
.crm-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
.crm-card{background:var(--card);border:1px solid var(--border);border-radius:9px;padding:14px 18px;text-align:start;color:var(--text);font:inherit;font-size:.88rem;cursor:pointer}
.crm-card:hover{border-color:var(--crm-blue,var(--nes-blue))}
.crm-card b{display:block;font-size:1.75rem;line-height:1.25;color:var(--text)}
.crm-btn{min-height:38px;padding:0 16px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text);font:600 .84rem var(--ui);cursor:pointer}
.crm-tabs .crm-btn:not(.on){border-color:color-mix(in srgb,var(--crm-blue,var(--nes-blue)) 45%,transparent);color:var(--crm-blue,var(--nes-blue))}
.crm-btn:hover{border-color:var(--crm-blue,var(--nes-blue))}
.crm-btn.on,.crm-btn.pri{background:#1a56db;border-color:#1a56db;color:#fff}
.crm-btn.bad{border-color:#f85149;color:#f85149}
.crm-btn:disabled{opacity:.5;cursor:not-allowed}
.crm-chip{--c:var(--crm-blue,var(--nes-blue));min-height:38px;padding:0 15px;border-radius:19px;border:1px solid color-mix(in srgb,var(--c) 75%,transparent);background:color-mix(in srgb,var(--c) 12%,transparent);color:var(--c);font:700 .84rem var(--ui);cursor:pointer}
.crm-chip b{color:var(--text);margin-inline-start:5px}.crm-chip.on b{color:inherit}.crm-chip:hover{box-shadow:0 0 9px color-mix(in srgb,var(--c) 45%,transparent)}
.crm-div{width:1px;height:24px;background:var(--border2);margin:0 4px}
.crm-chip.on{background:var(--c);color:#0a0e2a}
.crm-in{box-sizing:border-box;min-height:40px;background:var(--card2);border:1px solid var(--border);border-radius:7px;color:var(--text);padding:0 10px;font:500 .86rem var(--ui);max-width:100%}
textarea.crm-in{padding:8px 10px;width:100%;resize:vertical}
.crm-tw{overflow-x:auto;background:var(--card);border:1px solid var(--border);border-radius:10px}
.crm-t{width:100%;min-width:860px;border-collapse:separate;border-spacing:0;font-size:.9rem}
.crm-t th{padding:14px 18px;text-align:start;font-size:.82rem;color:var(--muted);border-bottom:1px solid var(--border);font-weight:600}
.crm-t td{padding:16px 18px;border-bottom:1px solid var(--border);vertical-align:middle}
.crm-t tr:last-child td{border-bottom:0}
.crm-t tbody tr{cursor:pointer}.crm-t tbody tr:hover{background:var(--accent-lo)}
.crm-nm{background:none;border:0;padding:0;font:700 .95rem var(--ui);color:var(--text);cursor:pointer;text-align:start}
.crm-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#d29922;margin-inline-end:6px}
.crm-sara{border-color:#3fb950;color:#3fb950}
.crm-sub{font-size:.8rem;color:var(--muted);margin-top:3px;overflow-wrap:anywhere}
.crm-pill{display:inline-block;padding:5px 13px;border-radius:16px;border:1px solid;font-size:.82rem;font-weight:700;background:color-mix(in srgb,currentColor 12%,transparent);box-shadow:0 0 7px color-mix(in srgb,currentColor 35%,transparent)}
.crm-bars{display:flex;gap:6px}.crm-bars i{width:22px;height:7px;border-radius:4px;background:var(--border2)}.crm-bars i.on{background:#3fb950;box-shadow:0 0 6px rgba(63,185,80,.6)}
.crm-empty{padding:30px 14px;text-align:center;color:var(--muted);font-size:.82rem}
.crm-board{display:grid;grid-template-columns:repeat(6,minmax(165px,1fr));gap:10px;overflow-x:auto;padding-bottom:6px;align-items:start}
.crm-col h3{margin:0 0 8px;padding-top:8px;border-top:3px solid;font-size:.82rem;display:flex;justify-content:space-between}
.crm-bc{display:block;width:100%;box-sizing:border-box;text-align:start;background:var(--card);border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:8px;color:var(--text);font:inherit;font-size:.78rem;cursor:pointer}
.crm-bc:hover{border-color:var(--crm-blue,var(--nes-blue))}
.crm-ov{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:2000;display:flex;justify-content:flex-end}
.crm-pn{background:var(--surface);color:var(--text);width:min(620px,100vw);height:100%;overflow-y:auto;box-sizing:border-box;padding:18px 20px 30px;display:flex;flex-direction:column;gap:14px;border-inline-start:1px solid var(--border)}
.crm-pn h2{margin:0;font-size:1.1rem}.crm-pn h3{margin:0;font-size:.84rem}
.crm-sec{border:1px solid var(--border);border-radius:10px;padding:13px;display:flex;flex-direction:column;gap:10px}
.crm-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.crm-f{display:flex;flex-direction:column;gap:5px;font-size:.73rem;color:var(--muted)}.crm-f .crm-in{width:100%}
.crm-a{display:grid;grid-template-columns:22px minmax(0,1fr);gap:9px;font-size:.8rem;line-height:1.45}
.crm-a>i{color:var(--crm-blue,var(--nes-blue));font-size:1rem;padding-top:1px}
.crm-a div{overflow-wrap:anywhere}
.crm button:focus-visible,.crm-pn button:focus-visible,.crm .crm-in:focus-visible,.crm-pn .crm-in:focus-visible{outline:2px solid var(--crm-blue,var(--nes-blue));outline-offset:1px}
.crm-nav{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--border)}
.crm-nav button{min-height:44px;padding:0 18px;background:none;border:0;border-bottom:3px solid transparent;color:var(--muted);font:700 .95rem var(--ui);cursor:pointer}
.crm-nav button.on{color:var(--crm-blue,var(--nes-blue));border-color:var(--crm-blue,var(--nes-blue))}
.crm-offer{display:flex;flex-wrap:wrap;gap:32px;align-items:center;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:clamp(18px,3vw,34px)}
.crm-offer>div{display:flex;flex-direction:column;gap:16px;min-width:0}
.crm-offer h2{margin:0;font-size:1.6rem;line-height:1.25}.crm-offer p{margin:0;font-size:.92rem;line-height:1.6;color:var(--muted)}
.crm-offer ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px;font-size:.92rem;line-height:1.5}
.crm-offer li{display:flex;gap:10px}.crm-offer li i{color:#3fb950;font-size:1.15rem;padding-top:1px}.crm-offer li span span{display:block;color:var(--muted)}
.crm-demo{flex:1.35 1 440px;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px}
.crm-demo>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px;align-items:start}
.crm-demo h3{margin:0 0 8px;padding-top:7px;border-top:3px solid;font-size:.84rem}
@media (max-width:900px){.crm-btn,.crm-chip,.crm-in{min-height:42px}}
`;

function crmStyle() {
  if (document.getElementById('crmCss')) return;
  const st = document.createElement('style');
  st.id = 'crmCss'; st.textContent = CRM_CSS; document.head.appendChild(st);
}

// nesadmin: choose the list of every company's leads, or the CRM of one company that has it.
async function crmCompanyPicker(current) {
  const slot = document.getElementById('crmCompany');
  if (!slot || userRole !== 'nesadmin') return;
  const { data } = await sb.from('clients').select('id,name').contains('modules', { crm: true }).order('name');
  if (!data || !data.length || !document.body.contains(slot)) return;
  slot.innerHTML = `<select class="crm-in" id="crmCompanySel" aria-label="${esc(crt('company', 'Company'))}"><option value="">${esc(crt('allCompanies', 'All companies (leads only)'))}</option>${data.map((c) => `<option value="${esc(c.id)}" ${c.id === current ? 'selected' : ''}>CRM: ${esc(c.name)}</option>`).join('')}</select>`;
}

// ---------- the locked Sales CRM tab, for companies that do not have it ----------
function crmOfferTabs(on) {
  if (!['ceo', 'manager'].includes(userRole) || !userClientId) return '';
  return `<div class="crm-nav"><button class="${on ? '' : 'on'}" onclick="showLeadsPage()" ${on ? '' : 'aria-current="page"'}>${esc(crt('tabLeads', 'Leads'))}</button><button class="${on ? 'on' : ''}" onclick="crmShowOffer()" ${on ? 'aria-current="page"' : ''}>${esc(crt('salesCrm', 'Sales CRM'))} <i class="ti ti-lock"></i></button></div>`;
}
async function crmShowOffer() {
  const el = document.getElementById('leadsContent');
  if (!el) return;
  const card = (name, value, who, next, color) => `<div class="crm-bc" style="cursor:default"><b>${esc(name)}</b><div style="margin:4px 0">${esc(value)}</div><div class="crm-sub">${esc(who)}</div><div style="font-weight:700;color:${color};margin-top:4px">${esc(next)}</div></div>`;
  const col = (k, cards) => `<div><h3 style="border-color:${CRM_COLORS[k]}">${esc(crmStage(k))}</h3>${cards}</div>`;
  const good = (a, b) => `<li><i class="ti ti-check"></i><span><b>${esc(a)}</b><span>${esc(b)}</span></span></li>`;
  el.innerHTML = `${crmOfferTabs(true)}<section class="crm-offer"><div dir="auto" style="flex:1 1 330px">
      <h2>${esc(crt('offerTitle', 'Follow every lead until it is won'))}</h2><p>${esc(crt('offerText', 'Sales CRM works on the leads you already have. Nothing to import.'))}</p>
      <ul>${good(crt('offer1', 'Board by stage'), crt('offer1b', 'See every deal from New to Won.'))}${good(crt('offer2', 'An owner for each lead'), crt('offer2b', 'Your team knows who must act.'))}${good(crt('offer3', 'Next step on every lead'), crt('offer3b', 'Late or missing steps show in red.'))}${good(crt('offer4', 'Deal value and sales total'), crt('offer4b', 'Open and won sales on your CEO Dashboard.'))}</ul>
      <div id="crmAsk" style="min-height:96px"><p>${esc(t('common.loading'))}</p></div><p>${esc(crt('offerFree', 'Your Leads page stays free.'))}</p></div>
    <div class="crm-demo"><p>${esc(crt('sample', 'Sample'))}</p><div>${col('new', card('Seeb Motors', 'OMR 600', 'Maha', crt('today', 'Today'), '#d29922'))}${col('contacted', card('Batinah Foods', 'OMR 1,200', 'Maha', crt('overdue', 'Overdue'), '#f85149') + card('Ruwi Trading', 'OMR 900', 'Yusuf', crt('noNext', 'No next step'), '#f85149'))}${col('offer_sent', card('Muttrah Hotel', 'OMR 3,400', 'Yusuf', crt('sampleNext', 'Follow up'), 'var(--crm-blue,var(--nes-blue))'))}${col('won', card('Sohar Dental', 'OMR 1,800', 'Maha', crmStage('won'), '#3fb950'))}</div></div></section>`;
  const ask = document.getElementById('crmAsk');
  const sent = () => { ask.innerHTML = `<div class="crm-sec" role="status" style="border-color:#3fb950;font-size:.9rem"><b>${esc(crt('askSent', 'Request sent'))}</b>${esc(crt('askSentText', 'NES will contact you to switch it on.'))}</div>`; };
  // 409 = NES switched the CRM on while this page was open: open the CRM instead of showing an error.
  const nowOn = (e) => { if (e.status !== 409) return false; window.clientModules = { ...window.clientModules, crm: true }; if (document.body.contains(ask)) showLeadsPage(); return true; };
  let o;
  try { o = await crmApi('GET', '/offer'); } catch (e) { if (nowOn(e)) return; ask.innerHTML = `<p style="color:#f85149">${esc(crt('error', 'Something went wrong'))}</p>`; return; }
  if (o.requested) return sent();
  ask.innerHTML = `${o.price ? `<p style="margin-bottom:14px"><b style="font-size:1.5rem;color:var(--text)">${esc(o.currency)} ${esc(o.price)}</b> ${esc(crt('perMonth', 'a month + VAT, for all users in your plan'))}</p>` : ''}<button class="crm-btn pri" style="min-height:46px;padding:0 24px;font-size:.95rem">${esc(crt('ask', 'Ask for upgrade'))}</button>`;
  const btn = ask.querySelector('button');
  btn.onclick = async () => {
    btn.disabled = true;
    try { await crmApi('POST', '/offer/request', {}); sent(); } catch (e) { if (nowOn(e)) return; btn.disabled = false; crmErr(e); }
  };
}

async function showCrmPage(clientId) {
  const mc = document.getElementById('mainContent');
  mc.style.overflow = 'auto';
  crmStyle();
  CRM = { client: clientId || '', leads: [], team: [], summary: {}, currency: window.clientCurrency || 'OMR', me: null, editAll: false, tab: 'all', chip: '', q: '', owner: '', stage: '', source: '', sort: '', view: 'list', panel: null };
  mc.innerHTML = `
    <div style="padding-block:11px;padding-inline-end:var(--header-clearance);padding-inline-start:60px;border-bottom:1px solid var(--border);flex-shrink:0;min-height:36px;display:flex;align-items:center;">
      <div style="font-family:var(--mono);font-size:.8rem;color:var(--crm-blue,var(--nes-blue));font-weight:800;">${esc(t('sectionTitle.leads'))}</div>
    </div>
    <div class="page scrollable"><div id="crmCompany" style="margin-bottom:10px"></div><div class="crm" id="crm"><div class="crm-empty">${esc(t('loading.leads'))}</div></div></div>`;
  crmCompanyPicker(CRM.client);
  await crmLoad();
}

async function crmLoad() {
  const state = CRM;
  try {
    const [o, l] = await Promise.all([crmApi('GET', '/overview'), crmApi('GET', '/leads')]);
    if (state !== CRM) return; // the page was opened again meanwhile
    Object.assign(CRM, { summary: o.summary || {}, team: o.team || [], currency: o.currency, me: o.me, editAll: o.edit_all === true, leads: l.leads || [], limit: l.limit });
    crmRender();
  } catch (e) {
    const el = document.getElementById('crm');
    if (el && state === CRM) el.innerHTML = `<div class="crm-empty" style="color:#f85149">${esc(crt('error', 'Something went wrong'))}: ${esc(e.message)}</div>`;
  }
}

// What should happen next with this lead. rank sorts the list: most urgent first.
function crmNext(l) {
  const today = CRM.summary.today || '';
  const task = l.next_task;
  if (l.archived_at) return { rank: 9, text: crt('archived', 'Archived'), color: 'var(--muted)' };
  if (l.stage === 'won') return { rank: 8, text: crmStage('won') + (l.closed_at ? ' ' + crmDate(l.closed_at) : ''), color: '#3fb950' };
  if (l.stage === 'lost') return { rank: 8, text: crmStage('lost') + (l.lost_reason ? ': ' + l.lost_reason : ''), color: 'var(--muted)' };
  if (task && task.due_date && task.due_date < today) return { rank: 0, text: task.body, when: crt('overdue', 'Overdue'), color: '#f85149', due: true, late: true };
  if (task && task.due_date === today) return { rank: 1, text: task.body, when: crt('today', 'Today'), color: '#d29922', due: true };
  if (!l.owner_id) return { rank: 2, text: crt('assignOwner', 'Assign an owner'), color: 'var(--crm-blue,var(--nes-blue))' };
  if (!task) return { rank: 3, text: crt('noNext', 'No next step'), color: '#f85149' };
  return { rank: 4, text: task.body, when: task.due_date ? crmDate(task.due_date) : '', color: 'var(--text)' };
}

const CRM_TABS = {
  all: (l) => !l.archived_at && crmOpen(l),
  due: (l) => !l.archived_at && crmOpen(l) && crmNext(l).due === true,
  unassigned: (l) => !l.archived_at && crmOpen(l) && !l.owner_id,
  nonext: (l) => !l.archived_at && crmOpen(l) && !l.next_task,
  finished: (l) => !l.archived_at && !crmOpen(l),
  archived: (l) => Boolean(l.archived_at),
};
// Quick filters that the standard Leads page also has.
const CRM_QUICK = {
  today: (l) => new Date(l.created_at).toLocaleDateString('en-CA') === CRM.summary.today,
  week: (l) => Date.now() - new Date(l.created_at) < 7 * 86400000,
  repeats: (l) => crmRepeat(l),
  reception: (l) => l.source === 'receptionist',
  high: (l) => LEADS_HIGH_VALUE.includes(l.industry),
};
function crmRepeat(l) { const p = (l.phone || '').trim(); return Boolean(p) && CRM.leads.filter((x) => (x.phone || '').trim() === p).length > 1; }
function crmInChip(l, c) { if (c && c.startsWith('x:')) return CRM_QUICK[c.slice(2)](l); return !c || (c.startsWith('t:') ? (l.start_timeline || '') === c.slice(2) : l.temperature === c); }

function crmFiltered() {
  const q = CRM.q.trim().toLowerCase();
  const board = CRM.view === 'board';
  return CRM.leads.filter((l) => (board ? !l.archived_at : CRM_TABS[CRM.tab](l)) && crmInChip(l, CRM.chip)
    && (!q || [l.name, l.phone, l.email, l.company].some((v) => String(v || '').toLowerCase().includes(q)))
    && (!CRM.owner || (l.owner_id || '') === CRM.owner) && (board || !CRM.stage || l.stage === CRM.stage) && (!CRM.source || l.source === CRM.source))
    .map((l) => ({ l, n: crmNext(l) }))
    .sort((a, b) => (CRM.sort === 'value' ? Number(b.l.deal_value || 0) - Number(a.l.deal_value || 0) : 0) || (CRM.sort ? String(b.l.created_at).localeCompare(String(a.l.created_at)) : 0) || a.n.rank - b.n.rank || String((a.l.next_task || {}).due_date || '9').localeCompare(String((b.l.next_task || {}).due_date || '9')) || String(b.l.created_at).localeCompare(String(a.l.created_at)))
    .map((x) => x.l);
}

function crmRender() {
  const el = document.getElementById('crm');
  if (!el) return;
  const s = CRM.summary, board = CRM.view === 'board';
  const tools =
    `<button class="crm-btn ${board ? '' : 'on'}" data-crm="view:list" aria-pressed="${!board}">${esc(crt('list', 'List'))}</button>
     <button class="crm-btn ${board ? 'on' : ''}" data-crm="view:board" aria-pressed="${board}">${esc(crt('board', 'Board'))}</button>`
    + (canExportLeads() ? `<button class="crm-btn" data-crm="export"><i class="ti ti-download"></i> ${esc(t('leads.exportCsv'))}</button>` : '');
  const card = (tab, n, label, color) => `<button class="crm-card" data-crm="tab:${tab}"><b${color && n ? ` style="color:${color}"` : ''}>${Number(n || 0)}</b>${esc(label)}</button>`;
  const tabs = { all: crt('tabAll', 'Open leads'), due: crt('tabDue', 'Due now'), unassigned: crt('notAssigned', 'Not assigned'), nonext: crt('noNext', 'No next step'), finished: crt('tabFinished', 'Finished'), archived: crt('archived', 'Archived') };
  const pool = CRM.leads.filter((l) => (board ? !l.archived_at : CRM_TABS[CRM.tab](l)));
  const times = [...new Set(CRM.leads.map((l) => l.start_timeline).filter(Boolean))].slice(0, 6);
  const chip = (key, label, color) => `<button class="crm-chip ${CRM.chip === key ? 'on' : ''}" style="--c:${color}" data-crm="chip:${esc(key)}" aria-pressed="${CRM.chip === key}">${esc(label)}<b>${pool.filter((l) => crmInChip(l, key)).length}</b></button>`;
  const gap = '<span class="crm-div"></span>';
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label)}</option>`;
  const sources = [...new Set(CRM.leads.map((l) => l.source).filter(Boolean))];
  el.innerHTML = `
    <div class="crm-cards">
      ${card('all', s.open, tabs.all)}${card('due', s.due_today, crt('dueToday', 'Due today'), '#d29922')}${card('due', s.overdue, crt('overdue', 'Overdue'), '#f85149')}
      ${card('unassigned', s.unassigned, tabs.unassigned, '#d29922')}${card('nonext', s.no_next_step, tabs.nonext, '#f85149')}${card('finished', s.won, crmStage('won'), '#3fb950')}
    </div>
    <div class="crm-row crm-tabs">${board ? '' : Object.keys(tabs).map((k) => `<button class="crm-btn ${CRM.tab === k ? 'on' : ''}" data-crm="tab:${k}" aria-pressed="${CRM.tab === k}">${esc(tabs[k])}</button>`).join('')}<span class="crm-row" style="margin-inline-start:auto">${tools}</span></div>
    <div class="crm-row">${times.length ? times.map((v) => chip('t:' + v, v, '#8f7ff5')).join('') + gap : ''}${Object.keys(CRM_LEVELS).map((k) => chip(k, crmLevel(k), CRM_LEVELS[k])).join('')}${gap}${[['today', t('leads.tabToday')], ['week', t('leads.tabWeek')], ['repeats', t('leads.tabRepeats')], ['reception', t('leads.tabReceptionist', 'Receptionist')], ['high', crt('keyIndustries', 'Key industries')]].map((x) => chip('x:' + x[0], x[1], '#8f7ff5')).join('')}</div>
    <div class="crm-row">
      <input class="crm-in" id="crmQ" style="flex:1 1 220px" aria-label="${esc(crt('search', 'Search name, phone, email or company'))}" placeholder="${esc(crt('search', 'Search name, phone, email or company'))}" value="${esc(CRM.q)}">
      <select class="crm-in" data-crm-f="owner" aria-label="${esc(crt('owner', 'Owner'))}">${opt('', crt('anyOwner', 'Any owner'), CRM.owner)}${CRM.team.map((u) => opt(u.id, u.name, CRM.owner)).join('')}</select>
      ${board ? '' : `<select class="crm-in" data-crm-f="stage" aria-label="${esc(crt('stage', 'Stage'))}">${opt('', crt('anyStage', 'Any stage'), CRM.stage)}${CRM_STAGES.map((k) => opt(k, crmStage(k), CRM.stage)).join('')}</select>`}
      <select class="crm-in" data-crm-f="source" aria-label="${esc(crt('source', 'Source'))}">${opt('', crt('anySource', 'Any source'), CRM.source)}${sources.map((v) => opt(v, crmSource(v), CRM.source)).join('')}</select>
      <select class="crm-in" data-crm-f="sort" aria-label="${esc(crt('sort', 'Sort'))}">${[['', crt('sortNext', 'Sort: next step')], ['new', crt('sortNew', 'Sort: newest')], ['value', crt('sortValue', 'Sort: deal value')]].map((x) => opt(x[0], x[1], CRM.sort)).join('')}</select>
    </div>
    <div id="crmRows">${crmRows()}</div>
    ${CRM.leads.length >= CRM.limit ? `<div class="crm-sub">${esc(crt('limit', 'Showing the newest {n} leads. The counts at the top include all leads.').replace('{n}', CRM.limit))}</div>` : ''}`;
}
function crmSource(v) { return crt('src_' + v, String(v).replace(/_/g, ' ')); }

function crmRows() {
  const list = crmFiltered();
  const level = (l) => l.temperature ? `<span class="crm-pill" style="color:${CRM_LEVELS[l.temperature]};border-color:${CRM_LEVELS[l.temperature]}">${esc(crmLevel(l.temperature))}</span>` : '<span class="crm-sub">—</span>';
  const next = (l) => { const n = crmNext(l); return `<div style="font-weight:700;color:${n.color}">${esc(n.text)}</div>${n.when ? `<div class="crm-sub" ${n.due ? `style="color:${n.color}"` : ''}>${esc(n.when)}</div>` : ''}`; };
  if (CRM.view === 'board') {
    return `<div class="crm-board">${CRM_STAGES.map((k) => {
      const col = list.filter((l) => l.stage === k);
      const sum = col.reduce((a, l) => a + Number(l.deal_value || 0), 0);
      return `<section class="crm-col"><h3 style="border-color:${CRM_COLORS[k]}"><span>${esc(crmStage(k))}</span><span>${col.length}</span></h3><div class="crm-sub" style="margin:-4px 0 8px">${esc(crmMoney(sum))}</div>
        ${col.map((l) => `<button class="crm-bc" data-crm="open:${l.id}"><b>${esc(l.name || l.phone || '—')}</b>${l.company ? `<div class="crm-sub">${esc(l.company)}</div>` : ''}<div class="crm-row" style="margin:5px 0">${l.deal_value != null ? `<span>${esc(crmMoney(l.deal_value))}</span>` : ''}${l.temperature ? level(l) : ''}</div><div class="crm-sub" style="margin-bottom:5px">${esc(crmWho(l.owner_id))}</div>${next(l)}</button>`).join('')}</section>`;
    }).join('')}</div>`;
  }
  if (!list.length) return `<div class="crm-tw"><div class="crm-empty">${esc(crt('none', 'No leads match.'))}</div></div>`;
  return `<div class="crm-tw"><table class="crm-t"><thead><tr>
      <th scope="col">${esc(crt('lead', 'Lead'))}</th><th scope="col">${esc(crt('value', 'Deal value'))}</th><th scope="col">${esc(crt('level', 'Level'))}</th><th scope="col">${esc(crt('stage', 'Stage'))}</th>
      <th scope="col">${esc(crt('owner', 'Owner'))}</th><th scope="col">${esc(crt('followups', 'Follow-ups'))}</th><th scope="col">${esc(crt('next', 'Next'))}</th></tr></thead><tbody>
    ${list.map((l) => `<tr data-crm="open:${l.id}">
      <td><button class="crm-nm" data-crm="open:${l.id}">${crmRepeat(l) ? `<span class="crm-dot" title="${esc(t('ui.leads.repeatTip'))}"></span>` : ''}${esc(l.name || l.phone || '—')}</button><div class="crm-sub">${esc([l.company, l.phone].filter(Boolean).join(' · '))}</div></td>
      <td>${l.deal_value != null ? esc(crmMoney(l.deal_value)) : '<span class="crm-sub">—</span>'}${l.start_timeline ? `<div class="crm-sub">${esc(l.start_timeline)}</div>` : ''}</td>
      <td>${level(l)}</td><td style="color:${CRM_COLORS[l.stage]};font-weight:600">${esc(crmStage(l.stage))}</td>
      <td ${l.owner_id ? '' : 'style="color:#d29922"'}>${esc(crmWho(l.owner_id))}</td>
      <td><div class="crm-bars" role="img" aria-label="${Number(l.followups)}">${[1, 2, 3].map((n) => `<i class="${l.followups >= n ? 'on' : ''}"></i>`).join('')}</div>${l.followups > 3 ? `<div class="crm-sub">${Number(l.followups)}</div>` : ''}</td>
      <td>${next(l)}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- one lead ----------
async function crmOpenLead(id) {
  const lead = CRM.leads.find((l) => l.id === id);
  if (!lead) return;
  CRM.panel = { id, acts: null, canEdit: false, mode: '' };
  crmPanel();
  await crmLoadPanel();
}
async function crmLoadPanel() {
  const p = CRM.panel;
  if (!p) return;
  try {
    const d = await crmApi('GET', '/leads/' + p.id + '/activities');
    if (CRM.panel !== p) return;
    p.acts = d.activities || []; p.canEdit = d.can_edit === true;
    crmPanel();
  } catch (e) { crmErr(e); crmClose(); }
}
function crmClose() {
  if (CRM) CRM.panel = null;
  const o = document.getElementById('crmOv');
  if (o) o.remove();
}

function crmPanel() {
  const p = CRM.panel, l = CRM.leads.find((x) => x.id === p.id);
  if (!l) return crmClose();
  let ov = document.getElementById('crmOv');
  const top = ov ? ov.firstElementChild.scrollTop : 0;
  const typed = ['crmNote', 'crmTask'].map((id) => (document.getElementById(id) || {}).value || ''); // keep unsaved text
  if (!ov) { ov = document.createElement('div'); ov.id = 'crmOv'; ov.className = 'crm-ov'; document.body.appendChild(ov); }
  const dis = p.canEdit ? '' : 'disabled', own = p.canEdit && CRM.editAll ? '' : 'disabled';
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === (cur || '') ? 'selected' : ''}>${esc(label)}</option>`;
  const people = CRM.team.map((u) => [u.id, u.name]);
  if (l.owner_id && !CRM.team.some((u) => u.id === l.owner_id)) people.push([l.owner_id, crmWho(l.owner_id)]);
  ov.innerHTML = `<div class="crm-pn" role="dialog" aria-modal="true" aria-label="${esc(l.name || '')}">
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
      <div><h2>${esc(l.name || l.phone || '—')}</h2><div class="crm-sub">${esc([l.company, l.industry, l.source ? crmSource(l.source) : '', crmDate(l.created_at)].filter(Boolean).join(' · '))}</div></div>
      <button class="crm-btn" data-crm="close" aria-label="${esc(crt('close', 'Close'))}"><i class="ti ti-x"></i></button>
    </div>
    ${l.archived_at ? `<div class="crm-sec" style="border-color:#d29922;color:#d29922;font-size:.8rem">${esc(crt('isArchived', 'This lead is archived. It is hidden from the lists and the totals.'))}</div>` : ''}
    <div class="crm-row">${CRM_STAGES.map((k) => `<button class="crm-btn ${l.stage === k ? 'on' : ''}" data-crm="stage:${k}" aria-pressed="${l.stage === k}" ${dis}>${esc(crmStage(k))}</button>`).join('')}</div>
    ${p.mode === 'lost' ? `<div class="crm-sec"><label class="crm-f">${esc(crt('whyLost', 'Why was it lost? (required)'))}<input class="crm-in" id="crmLost" maxlength="300"></label>
      <div class="crm-row"><button class="crm-btn pri" data-crm="lostSave">${esc(crt('save', 'Save'))}</button><button class="crm-btn" data-crm="mode:">${esc(crt('cancel', 'Cancel'))}</button></div></div>` : ''}
    ${l.stage === 'lost' && l.lost_reason ? `<div class="crm-sub">${esc(crt('reason', 'Reason'))}: ${esc(l.lost_reason)}</div>` : ''}
    <div class="crm-sec">
      <div class="crm-g">
        <label class="crm-f">${esc(crt('owner', 'Owner'))}<select class="crm-in" data-crm-p="owner_id" ${own}>${opt('', crt('notAssigned', 'Not assigned'), l.owner_id)}${people.map((u) => opt(u[0], u[1], l.owner_id)).join('')}</select></label>
        <label class="crm-f">${esc(crt('value', 'Deal value'))} (${esc(CRM.currency)})<input class="crm-in" data-crm-p="deal_value" inputmode="decimal" value="${l.deal_value != null ? esc(Number(l.deal_value)) : ''}" ${dis}></label>
        <label class="crm-f">${esc(crt('level', 'Level'))}<select class="crm-in" data-crm-p="temperature" ${dis}>${opt('', '—', l.temperature)}${Object.keys(CRM_LEVELS).map((k) => opt(k, crmLevel(k), l.temperature)).join('')}</select></label>
      </div>
      <div style="font-size:.8rem;line-height:1.7;overflow-wrap:anywhere">${l.phone ? `<div><i class="ti ti-phone"></i> <bdi>${esc(l.phone)}</bdi></div>` : ''}${l.email ? `<div><i class="ti ti-mail"></i> <bdi>${esc(l.email)}</bdi></div>` : ''}${l.message ? `<div style="white-space:pre-line;color:var(--muted)">${esc(l.message)}</div>` : ''}</div>
      ${userRole === 'nesadmin' && l.phone ? `<div><button class="crm-btn crm-sara" data-crm="sara"><i class="ti ti-phone"></i> Sara</button></div>` : ''}
    </div>
    ${p.acts && !p.canEdit ? `<div class="crm-sub">${esc(crt('readOnly', 'You can edit only the leads you own.'))}</div>` : ''}
    ${p.canEdit ? `<div class="crm-sec">
      <h3>${esc(crt('nextStep', 'Add the next step'))}</h3>
      <input class="crm-in" id="crmTask" maxlength="2000" aria-label="${esc(crt('taskPh', 'For example: call back'))}" placeholder="${esc(crt('taskPh', 'For example: call back'))}">
      <div class="crm-row"><input class="crm-in" type="date" id="crmDue" aria-label="${esc(crt('due', 'Due date'))}" value="${esc(CRM.summary.today || '')}">
        <select class="crm-in" id="crmFor" aria-label="${esc(crt('person', 'For'))}">${CRM.team.map((u) => opt(u.id, u.name, l.owner_id || CRM.me)).join('')}</select>
        <button class="crm-btn pri" data-crm="addTask">${esc(crt('addTask', 'Add task'))}</button></div>
      <h3>${esc(crt('logFollowup', 'Record a follow-up you made'))}</h3>
      <div class="crm-row">${Object.keys(CRM_CHANNELS).map((k) => `<button class="crm-btn" data-crm="follow:${k}"><i class="ti ${CRM_CHANNELS[k]}"></i> ${esc(crmChannel(k))}</button>`).join('')}</div>
      <div class="crm-sub">${esc(crt('followHint', 'This only records it. Nothing is sent and nobody is called. Text in the note box is saved with it.'))}</div>
      <h3>${esc(crt('note', 'Note'))}</h3>
      <textarea class="crm-in" id="crmNote" rows="2" maxlength="2000" aria-label="${esc(crt('note', 'Note'))}"></textarea>
      <div><button class="crm-btn pri" data-crm="addNote">${esc(crt('addNote', 'Save note'))}</button></div>
    </div>` : ''}
    <div class="crm-sec"><h3>${esc(crt('history', 'History'))}</h3>${p.acts === null ? `<div class="crm-sub">${esc(t('common.loading'))}</div>` : p.acts.length ? p.acts.map(crmAct).join('') : `<div class="crm-sub">${esc(crt('noHistory', 'Nothing recorded yet.'))}</div>`}</div>
    ${p.canEdit && CRM.editAll ? crmDanger(l, p) : ''}
  </div>`;
  ov.firstElementChild.scrollTop = top;
  ['crmNote', 'crmTask'].forEach((id, i) => { const e = document.getElementById(id); if (e && typed[i]) e.value = typed[i]; });
  if (p.mode === 'lost') document.getElementById('crmLost').focus();
}

function crmDanger(l, p) {
  if (p.mode === 'delete') {
    return `<div class="crm-sec" style="border-color:#f85149"><h3 style="color:#f85149">${esc(crt('delTitle', 'Delete {name} for good?').replace('{name}', () => l.name || l.phone || '—'))}</h3>
      <div style="font-size:.8rem;line-height:1.55">${esc(crt('delText', 'The lead, its notes, tasks and history are removed and cannot be brought back. Call and booking records are kept. If you only want it out of the way, archive it.'))}</div>
      <label style="display:flex;gap:8px;align-items:center;font-size:.8rem"><input type="checkbox" id="crmSure" style="width:18px;height:18px"> ${esc(crt('delSure', 'I understand this cannot be undone'))}</label>
      <div class="crm-row"><button class="crm-btn bad" id="crmDelGo" data-crm="deleteGo" disabled>${esc(crt('delGo', 'Delete for good'))}</button>
      ${l.archived_at ? '' : `<button class="crm-btn" data-crm="archive">${esc(crt('archive', 'Archive'))}</button>`}<button class="crm-btn" data-crm="mode:">${esc(crt('cancel', 'Cancel'))}</button></div></div>`;
  }
  return `<div class="crm-row">${l.archived_at ? `<button class="crm-btn" data-crm="restore">${esc(crt('restore', 'Restore'))}</button>` : `<button class="crm-btn" data-crm="archive"><i class="ti ti-archive"></i> ${esc(crt('archive', 'Archive'))}</button>`}
    <button class="crm-btn bad" data-crm="mode:delete"><i class="ti ti-trash"></i> ${esc(crt('delete', 'Delete'))}</button></div>`;
}

function crmAct(a) {
  const by = `<div class="crm-sub">${esc(a.created_by ? crmWho(a.created_by) : crt('former', 'Not in the team'))} · ${esc(crmDate(a.created_at))}</div>`;
  const body = (s) => esc(s).replace(/\n/g, '<br>');
  if (a.kind === 'stage') return `<div class="crm-a"><i class="ti ti-arrow-right"></i><div>${esc(crmStage(a.from_stage))} → <b>${esc(crmStage(a.to_stage))}</b>${a.body ? ': ' + body(a.body) : ''}${by}</div></div>`;
  if (a.kind === 'followup') return `<div class="crm-a"><i class="ti ${CRM_CHANNELS[a.channel] || 'ti-check'}"></i><div><b>${esc(crmChannel(a.channel))}</b>${a.body ? ': ' + body(a.body) : ''}${by}</div></div>`;
  if (a.kind === 'task') {
    const mine = CRM.panel.canEdit || a.assigned_to === CRM.me;
    return `<div class="crm-a"><input type="checkbox" data-crm-task="${a.id}" ${a.done_at ? 'checked' : ''} ${mine ? '' : 'disabled'} style="width:18px;height:18px" aria-label="${esc(crt('done', 'Done'))}"><div><span ${a.done_at ? 'style="text-decoration:line-through;color:var(--muted)"' : ''}>${body(a.body)}</span><div class="crm-sub">${esc([crmWho(a.assigned_to), a.due_date ? crt('due', 'Due date') + ': ' + crmDate(a.due_date) : ''].filter(Boolean).join(' · '))}</div></div></div>`;
  }
  return `<div class="crm-a"><i class="ti ti-note"></i><div>${body(a.body)}${by}</div></div>`;
}

// One write at a time: buttons are ignored while a save is running, so nothing is saved twice.
async function crmSave(fn, msg) {
  if (!CRM || CRM.busy) return false;
  CRM.busy = true;
  try {
    await fn();
    if (msg) showToast('✅ ' + msg);
    if (CRM.panel) CRM.panel.mode = '';
    await crmLoad();
    if (CRM.panel) await crmLoadPanel();
    return true;
  } catch (e) { crmErr(e); if (CRM.panel) crmPanel(); return false; } finally { CRM.busy = false; }
}
function crmPatch(patch) { return crmSave(() => crmApi('PATCH', '/leads/' + CRM.panel.id, patch), crt('saved', 'Saved') + (patch.stage ? ': ' + crmStage(patch.stage) : '')); }
function crmAdd(row) {
  return crmSave(async () => {
    await crmApi('POST', '/leads/' + CRM.panel.id + '/activities', row);
    const e = document.getElementById(row.kind === 'task' ? 'crmTask' : 'crmNote');
    if (e) e.value = '';
  }, crt('saved', 'Saved'));
}

function crmExport() {
  if (!canExportLeads()) return;
  const cell = (v) => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s) && !/^\+?[\d\s()-]+$/.test(s)) s = "'" + s; // stops a spreadsheet running text as a formula
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const head = [crt('lead', 'Lead'), 'Company', 'Phone', 'Email', crt('stage', 'Stage'), crt('level', 'Level'), crt('owner', 'Owner'), crt('value', 'Deal value') + ' (' + CRM.currency + ')', crt('source', 'Source'), crt('reason', 'Reason'), 'Created'];
  const rows = crmFiltered().map((l) => [l.name, l.company, l.phone, l.email, crmStage(l.stage), l.temperature ? crmLevel(l.temperature) : '', l.owner_id ? crmWho(l.owner_id) : '', l.deal_value, l.source, l.lost_reason, l.created_at]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = 'leads-' + (CRM.summary.today || '') + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

document.addEventListener('click', (ev) => {
  if (!CRM) return;
  if (ev.target.id === 'crmOv') return crmClose();
  const b = ev.target.closest('[data-crm]');
  if (!b || b.disabled) return;
  const raw = b.getAttribute('data-crm'), i = raw.indexOf(':');
  const act = i < 0 ? raw : raw.slice(0, i), val = i < 0 ? '' : raw.slice(i + 1);
  const field = (id) => (document.getElementById(id) || {}).value || '';
  if (act === 'view') { CRM.view = val; CRM.chip = ''; crmRender(); }
  else if (act === 'tab') { CRM.view = 'list'; CRM.tab = val; CRM.chip = ''; CRM.stage = ''; crmRender(); }
  else if (act === 'chip') { CRM.chip = CRM.chip === val ? '' : val; crmRender(); }
  else if (act === 'export') crmExport();
  else if (act === 'open') crmOpenLead(val);
  else if (act === 'close') crmClose();
  else if (act === 'sara') { const l = CRM.leads.find((x) => x.id === CRM.panel.id); callWithSara(l.id, encodeURIComponent(l.phone), l.name || 'Lead'); }
  else if (act === 'mode') { CRM.panel.mode = val; crmPanel(); if (val) { const pn = document.querySelector('.crm-pn'); if (val === 'delete' && pn) pn.scrollTop = pn.scrollHeight; } }
  else if (act === 'stage') {
    const l = CRM.leads.find((x) => x.id === CRM.panel.id);
    if (val === 'lost' && l.stage !== 'lost') { CRM.panel.mode = 'lost'; crmPanel(); } else if (val !== l.stage) crmPatch({ stage: val });
  }
  else if (act === 'lostSave') { const r = field('crmLost').trim(); if (r) crmPatch({ stage: 'lost', lost_reason: r }); else document.getElementById('crmLost').focus(); }
  else if (act === 'archive') crmSave(() => crmApi('PATCH', '/leads/' + CRM.panel.id, { archived: true }), crt('archived', 'Archived')).then((ok) => { if (ok) crmClose(); });
  else if (act === 'restore') crmPatch({ archived: false });
  else if (act === 'deleteGo') {
    if (!document.getElementById('crmSure').checked) return;
    const id = CRM.panel.id;
    crmSave(async () => { await crmApi('DELETE', '/leads/' + id, { confirm: true }); crmClose(); }, crt('deleted', 'Lead deleted'));
  }
  else if (act === 'addTask') { const v = field('crmTask').trim(); if (v) crmAdd({ kind: 'task', body: v, due_date: field('crmDue') || null, assigned_to: field('crmFor') || undefined }); else document.getElementById('crmTask').focus(); }
  else if (act === 'follow') crmAdd({ kind: 'followup', channel: val, body: field('crmNote').trim() || undefined });
  else if (act === 'addNote') { const v = field('crmNote').trim(); if (v) crmAdd({ kind: 'note', body: v }); else document.getElementById('crmNote').focus(); }
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.id === 'crmCompanySel') { if (el.value) showCrmPage(el.value); else showLeadsPage(); return; }
  if (!CRM) return;
  if (el.id === 'crmSure') { document.getElementById('crmDelGo').disabled = !el.checked; return; }
  if (el.dataset.crmF) { CRM[el.dataset.crmF] = el.value; crmRender(); return; }
  if (el.dataset.crmTask) { crmSave(() => crmApi('PATCH', '/tasks/' + el.dataset.crmTask, { done: el.checked }), crt('saved', 'Saved')); return; }
  const f = el.dataset.crmP;
  if (!f || !CRM.panel) return;
  let v = el.value.trim() || null;
  if (f === 'deal_value' && v !== null) {
    v = Number(v.replace(/,/g, ''));
    if (!Number.isFinite(v) || v < 0) { showToast('❌ ' + crt('badValue', 'Enter a number, for example 1200')); crmPanel(); return; }
  }
  crmPatch({ [f]: v });
});
document.addEventListener('input', (ev) => {
  if (CRM && ev.target.id === 'crmQ') { CRM.q = ev.target.value; const r = document.getElementById('crmRows'); if (r) r.innerHTML = crmRows(); }
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && CRM && CRM.panel) crmClose(); });

// ---------- CEO dashboard ----------
function crmDashSlot() { CRM = null; setTimeout(crmLoadDash, 0); return `<div id="crmDash" class="dash-card" style="grid-column:1/-1;color:var(--muted);font-size:.75rem">${esc(t('common.loading'))}</div>`; }
async function crmLoadDash() {
  const el = document.getElementById('crmDash');
  if (!el) return;
  try {
    const o = await crmApi('GET', '/overview'), s = o.summary;
    const money = (v) => o.currency + ' ' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
    const open = CRM_STAGES.slice(0, 4), max = Math.max(1, ...open.map((k) => Number((s.by_stage[k] || {}).count || 0)));
    const name = (id) => { const u = o.team.find((x) => x.id === id); return id ? (u ? u.name : crt('former', 'Not in the team')) : crt('notAssigned', 'Not assigned'); };
    const box = (v, label, c) => `<div><div style="font-size:1.05rem;font-weight:700;color:${c}">${esc(v)}</div><div style="font-size:.66rem;color:var(--muted)">${esc(label)}</div></div>`;
    el.innerHTML = `<div class="dc-title">${esc(crt('dashTitle', 'Sales'))}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:8px;text-align:center;margin-bottom:12px">
        ${box(money(s.open_value), crt('openValue', 'Open value'), 'var(--crm-blue,var(--nes-blue))')}${box(money(s.won_value), crt('wonValue', 'Won value'), '#3fb950')}${box(s.won, crt('dealsWon', 'Deals won'), '#3fb950')}
        ${box(s.overdue, crt('overdue', 'Overdue'), s.overdue ? '#f85149' : 'var(--text)')}${box(s.no_next_step, crt('noNext', 'No next step'), s.no_next_step ? '#f85149' : 'var(--text)')}
      </div>
      ${open.map((k) => { const b = s.by_stage[k] || { count: 0, value: 0 }; return `<div style="display:grid;grid-template-columns:80px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:.72rem;margin-bottom:5px;color:var(--text)"><span>${esc(crmStage(k))}</span><span style="height:9px;border-radius:5px;background:var(--border2)"><span style="display:block;height:100%;border-radius:5px;width:${Math.round(b.count / max * 100)}%;background:${CRM_COLORS[k]}"></span></span><span style="color:var(--muted)">${Number(b.count)} · ${esc(money(b.value))}</span></div>`; }).join('')}
      ${s.by_owner.length ? `<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px;font-size:.72rem">${s.by_owner.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:2px 0;color:var(--text)"><span>${esc(name(w.owner_id))}</span><span style="color:var(--muted)">${Number(w.open)} ${esc(crt('openShort', 'open'))} · ${esc(money(w.open_value))}</span></div>`).join('')}</div>` : ''}`;
  } catch (e) { el.textContent = crt('error', 'Something went wrong'); }
}
