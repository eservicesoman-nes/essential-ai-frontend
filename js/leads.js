// leads.js — extracted from index.html, NES Locale Phase 0
// 8 functions, zero logic changes

async function showLeadsPage(){
  if(typeof crmEnabled==='function'&&crmEnabled())return showCrmPage();
  const mc=document.getElementById('mainContent');
  mc.style.overflow='auto';
  mc.innerHTML=`
    <div style="padding-block:11px;padding-inline-end:var(--header-clearance);padding-inline-start:60px;border-bottom:1px solid var(--border);flex-shrink:0;display:flex;align-items:center;justify-content:space-between;">
      <div><div style="font-family:var(--mono);font-size:.8rem;color:var(--nes-blue);font-weight:800;">${t('sectionTitle.leads')}</div><div style="font-family:var(--mono);font-size:.65rem;color:var(--muted);" id="leadsSubtitle">${t('common.loading')}</div></div>
      ${canExportLeads()?`<button onclick="exportLeads()" style="font-size:.7rem;padding:4px 9px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted);cursor:pointer;font-family:var(--mono);display:flex;align-items:center;gap:5px;"><i class="ti ti-download" style="font-size:13px"></i> ${t('leads.exportCsv')}</button>`:''}
    </div>
    <div class="page scrollable" id="leadsContent"><div style="text-align:center;padding:40px;color:var(--muted);font-family:var(--mono);font-size:.8rem;">${t('loading.leads')}</div></div>`;
  try{
    let leadsQ=sb.from('leads').select('*').order('created_at',{ascending:false}).limit(100);
    if(userClientId && userRole !== 'nesadmin')leadsQ=leadsQ.eq('client_id',userClientId);
    const{data:leads,error}=await leadsQ;
    if(error)throw error;
    const today=new Date().toISOString().split('T')[0];
    const todayLeads=(leads||[]).filter(l=>l.created_at?.startsWith(today)).length;
    document.getElementById('leadsSubtitle').textContent=`${leads?.length||0} ${t('leads.total')} · ${todayLeads} ${t('leads.today')}`;
    const hotLeads=(leads||[]).filter(l=>['Government','Ports & Customs','Aviation & Airports'].includes(l.industry)).length;
    document.getElementById('leadsContent').innerHTML=`
      <div class="leads-stats">
        <div class="kcard hot"><div class="klbl" style="display:flex;align-items:center;gap:4px;"><i class="ti ti-users" style="font-size:11px;color:var(--nes-blue);filter:drop-shadow(0 0 3px var(--nes-blue))"></i>${t('leadsKpi.totalLeads')}</div><div class="kval" style="color:var(--nes-blue)">${leads?.length||0}</div><div class="kdelta kup">${todayLeads} ${t('leads.today')}</div></div>
        <div class="kcard"><div class="klbl" style="display:flex;align-items:center;gap:4px;"><i class="ti ti-flame" style="font-size:11px;color:#3fb950;filter:drop-shadow(0 0 3px #3fb950)"></i>${t('leadsKpi.highValue')}</div><div class="kval" style="color:#3fb950">${hotLeads}</div><div class="kdelta kneu">${t('leadsKpi.govPortsAviation')}</div></div>
        <div class="kcard"><div class="klbl" style="display:flex;align-items:center;gap:4px;"><i class="ti ti-calendar-week" style="font-size:11px;color:#7f77dd;filter:drop-shadow(0 0 3px #7f77dd)"></i>${t('leadsKpi.thisWeek')}</div><div class="kval">${(leads||[]).filter(l=>new Date(l.created_at)>new Date(Date.now()-7*24*60*60*1000)).length}</div><div class="kdelta kneu">${t('leadsKpi.last7Days')}</div></div>
      </div>
      <div class="tabs-bar">
        <button class="tab-btn active" onclick="filterLeads('all',this)">${t('leads.tabAll')}</button>
        <button class="tab-btn" onclick="filterLeads('today',this)">${t('leads.tabToday')}</button>
        <button class="tab-btn" onclick="filterLeads('week',this)">${t('leads.tabWeek')}</button>
        <button class="tab-btn" onclick="filterLeads('repeats',this)">${t('leads.tabRepeats')}</button>
        <button class="tab-btn" onclick="filterLeads('receptionist',this)"><i class="ti ti-phone-incoming" style="font-size:12px"></i> ${t('leads.tabReceptionist','Receptionist')}</button>
      </div>
      <div class="leads-table">
        <div class="lt-header"><div>${t('leadsTableHeader.nameEmail')}</div><div>${t('leadsTableHeader.industry')}</div><div>${t('leadsTableHeader.phone')}</div><div>${t('leadsTableHeader.date')}</div><div>${t('leadsTableHeader.status')}</div></div>
        <div id="leadsRows">${renderLeadRows(leads||[])}</div>
      </div>`;
    window._allLeads=leads||[];
  }catch(e){document.getElementById('leadsContent').innerHTML=`<div style="text-align:center;padding:40px;color:#f85149;font-family:var(--mono);">${t('popup.error')}: ${e.message}</div>`;}
}

function getRepeatPhones(){
  const all=window._allLeads||[];
  const counts={};
  all.forEach(l=>{
    const p=(l.phone||'').trim();
    if(!p)return;
    counts[p]=(counts[p]||0)+1;
  });
  return new Set(Object.keys(counts).filter(p=>counts[p]>1));
}

function renderLeadRows(leads){
  if(!leads.length)return`<div style="padding:20px;text-align:center;color:var(--muted);font-family:var(--mono);font-size:.8rem;">${t('empty.noLeadsFound')}</div>`;
  const repeatPhones=getRepeatPhones();
  return leads.map(l=>{
    const date=new Date(l.created_at);const timeAgo=getTimeAgo(date);const badge=getBadge(l,date);
    const _msg=(l.message||'').trim();const _msgId='msg-'+l.id;
    const isRepeat=l.phone&&repeatPhones.has(l.phone.trim());
    const repeatDot=isRepeat?`<span title="${t('ui.leads.repeatTip')}" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#d29922;margin-inline-end:5px;flex-shrink:0;animation:pulse 1.5s infinite;"></span>`:'';
    return`<div class="lt-row" id="lead-row-${l.id}"><div style="display:flex;align-items:flex-start;">${repeatDot}<div><div class="lead-name">${esc(l.name)||'—'}${l.source==='receptionist'?` <span title="${t('leads.receptionistTip','Message taken by the AI receptionist')}" style="font-size:.55rem;padding:1px 6px;border-radius:4px;background:rgba(63,185,80,.12);color:#3fb950;border:1px solid rgba(63,185,80,.3);font-family:var(--mono);vertical-align:middle;"><i class="ti ti-phone-incoming"></i> ${t('leads.tabReceptionist','Receptionist')}</span>`:''}</div><div class="lead-email">${esc(l.email)||'—'}</div>${_msg?`<div><button onclick="const el=document.getElementById('${_msgId}');el.style.display=el.style.display==='none'?'block':'none';" style="font-size:.58rem;padding:1px 6px;border-radius:4px;background:rgba(64,156,255,.08);color:var(--nes-blue);border:1px solid rgba(64,156,255,.2);cursor:pointer;margin-top:3px;"><i class='ti ti-message'></i> Message</button><div id="${_msgId}" style="display:none;font-size:.68rem;color:var(--muted);margin-top:4px;padding:6px 8px;background:var(--card);border-radius:5px;border:1px solid var(--border);font-style:italic;">${esc(_msg)}</div></div>`:''}</div></div><div class="lead-industry">${esc(l.industry)||'General'}</div><div class="lead-email">${esc(l.phone)||'—'}</div><div class="lead-time">${timeAgo}</div><div style="display:flex;align-items:center;gap:6px;"><span class="lead-badge ${badge.cls}">${badge.label}</span>${userRole==='nesadmin'&&l.phone?`<button onclick="callWithSara('${l.id}','${(l.phone||'').replace(/['"\\<>\r\n]/g,'').replace(/\+/g,'%2B')}','${(l.name||'Lead').replace(/['"\\<>\r\n]/g,'')}')" style="font-size:.6rem;padding:2px 8px;border-radius:5px;background:rgba(63,185,80,0.1);color:#3fb950;border:1px solid rgba(63,185,80,0.3);cursor:pointer;white-space:nowrap;"><i class="ti ti-phone"></i> Sara</button>`:''}<button onclick="deleteLead('${l.id}','${(l.name||'this lead').replace(/['"\\<>\r\n]/g,'')}')" title="${t('ui.leads.deletePerm')}" style="font-size:.6rem;padding:2px 7px;border-radius:5px;background:rgba(248,81,73,0.1);color:#f85149;border:1px solid rgba(248,81,73,0.3);cursor:pointer;"><i class="ti ti-trash"></i></button></div></div>`;
  }).join('');
}

async function deleteLead(leadId, leadName){
  if(!confirm(t('popup.deleteLead').replace('{name}',leadName))) return;
  try{
    const{error}=await sb.from('leads').delete().eq('id',leadId);
    if(error)throw error;
    window._allLeads=(window._allLeads||[]).filter(l=>l.id!==leadId);
    const row=document.getElementById('lead-row-'+leadId);
    if(row)row.remove();
    const todayStr=new Date().toISOString().split('T')[0];
    const todayLeads=window._allLeads.filter(l=>l.created_at?.startsWith(todayStr)).length;
    const subEl=document.getElementById('leadsSubtitle');
    if(subEl)subEl.textContent=`${window._allLeads.length} ${t('leads.total')} · ${todayLeads} ${t('leads.today')}`;
    showToast(t('toast.leadDeleted'));
  }catch(e){
    showToast('❌ '+t('ui.shared.deleteFailed')+': '+e.message);
  }
}

async function callWithSara(leadId, phone, name){
  const code = prompt(t('ui.leads.enterCode').replace('{name}',()=>name));
  if(!code) return;
  const decoded = decodeURIComponent(phone);
  try {
    const res = await fetch(`${API_URL}/api/leads/${leadId}/call`, {
      method: 'POST',
      headers: {'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
      body: JSON.stringify({ phone: decoded, name, code: String(code).trim() })
    });
    const data = await res.json();
    if(res.status===403 && data.error==='Incorrect code'){ showToast(t('toast.incorrectCodeCallCancelled')); return; }
    if(data.success){
      showToast('✅ '+t('ui.leads.saraCalling').replace('{name}',()=>name));
    } else {
      showToast('❌ '+t('ui.leads.callFailed')+': ' + (data.error||t('popup.unknownError')));
    }
  } catch(e) {
    showToast('❌ '+t('ui.leads.callFailed')+': ' + e.message);
  }
}

function getBadge(lead,date){
  const hrs=(Date.now()-date.getTime())/3600000;
  const highValue=['Government','Ports & Customs','Aviation & Airports'].includes(lead.industry);
  if(highValue&&hrs<24)return{cls:'lbhot',label:t('ui.leads.hot')};
  if(hrs<24)return{cls:'lbnew',label:t('ui.leads.new')};
  return{cls:'lbwarm',label:t('ui.leads.warm')};
}

function getTimeAgo(date){
  const hrs=Math.floor((Date.now()-date.getTime())/3600000);
  if(hrs<1)return t('ui.leads.justNow');if(hrs<24)return t('ui.leads.hAgo').replace('{n}',hrs);
  return t('ui.leads.dAgo').replace('{n}',Math.floor(hrs/24));
}

function filterLeads(filter,btn){
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));btn.classList.add('active');
  let filtered=window._allLeads||[];
  if(filter==='today')filtered=filtered.filter(l=>l.created_at?.startsWith(new Date().toISOString().split('T')[0]));
  if(filter==='week')filtered=filtered.filter(l=>new Date(l.created_at)>new Date(Date.now()-7*24*60*60*1000));
  if(filter==='repeats'){const rp=getRepeatPhones();filtered=filtered.filter(l=>l.phone&&rp.has(l.phone.trim()));}
  if(filter==='receptionist')filtered=filtered.filter(l=>l.source==='receptionist');
  document.getElementById('leadsRows').innerHTML=renderLeadRows(filtered);
}

function exportLeads(){
  if(!canExportLeads())return;
  const leads=window._allLeads||[];
  const csv=['Name,Email,Phone,Industry,Country,Message,Date',...leads.map(l=>`"${l.name||''} ","${l.email||''} ","${l.phone||''} ","${l.industry||''} ","${l.country||''} ","${(l.message||'').replace(/"/g,"'")}" ,"${l.created_at||''} "`)].join('\n');
  const a=document.createElement('a');a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);a.download='nes-leads-'+new Date().toISOString().split('T')[0]+'.csv';a.click();
}
