// leads.js — extracted from index.html, NES Locale Phase 0

const LEADS_HIGH_VALUE=['Government','Ports & Customs','Aviation & Airports'];
// Standard Leads page (every plan). Same look as the CRM page; the CRM add-on replaces it when it is on.
async function showLeadsPage(){
  if(crmEnabled())return showCrmPage();
  CRM=null;
  crmStyle();
  const mc=document.getElementById('mainContent');
  mc.style.overflow='auto';
  mc.innerHTML=`
    <div style="padding-block:11px;padding-inline-end:var(--header-clearance);padding-inline-start:60px;border-bottom:1px solid var(--border);flex-shrink:0;min-height:36px;display:flex;align-items:center;">
      <div><div style="font-family:var(--mono);font-size:.8rem;color:var(--nes-blue);font-weight:800;">${t('sectionTitle.leads')}</div><div style="font-family:var(--mono);font-size:.65rem;color:var(--muted);" id="leadsSubtitle">${t('common.loading')}</div></div>
    </div>
    <div class="page scrollable"><div id="crmCompany" style="margin-bottom:10px"></div><div class="crm" id="leadsContent"><div class="crm-empty">${t('loading.leads')}</div></div></div>`;
  crmCompanyPicker('');
  try{
    let leadsQ=sb.from('leads').select('*').order('created_at',{ascending:false}).limit(100);
    if(userClientId && userRole !== 'nesadmin')leadsQ=leadsQ.eq('client_id',userClientId);
    const{data,error}=await leadsQ;
    if(error)throw error;
    const leads=data||[];
    window._allLeads=leads;
    const el=document.getElementById('leadsContent');
    if(!el)return; // another page was opened meanwhile
    const count=f=>leadsBy(f).length;
    const todayLeads=count('today');
    document.getElementById('leadsSubtitle').textContent=`${leads.length} ${t('leads.total')} · ${todayLeads} ${t('leads.today')}`;
    const card=(n,label,sub,color)=>`<div class="crm-card" style="cursor:default"><b${color?` style="color:${color}"`:''}>${n}</b>${label}<div class="crm-sub">${sub}</div></div>`;
    const tab=(f,label)=>`<button class="crm-btn leads-tab ${f==='all'?'on':''}" onclick="filterLeads('${f}',this)">${label}</button>`;
    el.innerHTML=`${crmOfferTabs(false)}
      <div class="crm-cards">
        ${card(leads.length,t('leadsKpi.totalLeads'),`${todayLeads} ${t('leads.today')}`,'var(--crm-blue,var(--nes-blue))')}
        ${card(leads.filter(l=>LEADS_HIGH_VALUE.includes(l.industry)).length,t('leadsKpi.highValue'),t('leadsKpi.govPortsAviation'),'#3fb950')}
        ${card(count('week'),t('leadsKpi.thisWeek'),t('leadsKpi.last7Days'),'')}
      </div>
      <div class="crm-row crm-tabs">${tab('all',t('leads.tabAll'))}${tab('today',t('leads.tabToday'))}${tab('week',t('leads.tabWeek'))}${tab('repeats',t('leads.tabRepeats'))}${tab('receptionist',`<i class="ti ti-phone-incoming"></i> ${t('leads.tabReceptionist','Receptionist')}`)}
        ${canExportLeads()?`<button class="crm-btn" style="margin-inline-start:auto" onclick="exportLeads()"><i class="ti ti-download"></i> ${t('leads.exportCsv')}</button>`:''}</div>
      <div class="crm-tw"><table class="crm-t"><thead><tr><th scope="col">${t('leadsTableHeader.nameEmail')}</th><th scope="col">${t('leadsTableHeader.industry')}</th><th scope="col">${t('leadsTableHeader.phone')}</th><th scope="col">${t('leadsTableHeader.date')}</th><th scope="col">${t('leadsTableHeader.status')}</th></tr></thead>
        <tbody id="leadsRows">${renderLeadRows(leads)}</tbody></table></div>`;
  }catch(e){const el=document.getElementById('leadsContent');if(el)el.innerHTML=`<div class="crm-empty" style="color:#f85149">${t('popup.error')}: ${esc(e.message)}</div>`;}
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
  if(!leads.length)return`<tr style="cursor:default"><td colspan="5" class="crm-empty">${t('empty.noLeadsFound')}</td></tr>`;
  const repeatPhones=getRepeatPhones();
  return leads.map(l=>{
    const date=new Date(l.created_at);const timeAgo=getTimeAgo(date);const badge=getBadge(l,date);
    const _msg=(l.message||'').trim();const _msgId='msg-'+l.id;
    const isRepeat=l.phone&&repeatPhones.has(l.phone.trim());
    const repeatDot=isRepeat?`<span title="${t('ui.leads.repeatTip')}" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#d29922;margin-inline-end:5px;flex-shrink:0;animation:pulse 1.5s infinite;"></span>`:'';
    return`<tr style="cursor:default" id="lead-row-${l.id}"><td><div style="display:flex;align-items:flex-start;">${repeatDot}<div><div class="lead-name" style="font-size:.95rem">${esc(l.name)||'—'}${l.source==='receptionist'?` <span title="${t('leads.receptionistTip','Message taken by the AI receptionist')}" style="font-size:.55rem;padding:1px 6px;border-radius:4px;background:rgba(63,185,80,.12);color:#3fb950;border:1px solid rgba(63,185,80,.3);font-family:var(--mono);vertical-align:middle;"><i class="ti ti-phone-incoming"></i> ${t('leads.tabReceptionist','Receptionist')}</span>`:''}</div><div class="lead-email" style="font-size:.8rem">${esc(l.email)||'—'}</div>${_msg?`<div><button onclick="const el=document.getElementById('${_msgId}');el.style.display=el.style.display==='none'?'block':'none';" style="font-size:.76rem;padding:3px 9px;border-radius:4px;background:rgba(64,156,255,.08);color:var(--crm-blue,var(--nes-blue));border:1px solid rgba(64,156,255,.2);cursor:pointer;margin-top:3px;"><i class='ti ti-message'></i> Message</button><div id="${_msgId}" style="display:none;font-size:.8rem;color:var(--muted);margin-top:4px;padding:6px 8px;background:var(--card);border-radius:5px;border:1px solid var(--border);font-style:italic;">${esc(_msg)}</div></div>`:''}</div></div></td><td>${esc(l.industry)||'General'}</td><td><bdi>${esc(l.phone)||'—'}</bdi></td><td>${timeAgo}</td><td><div style="display:flex;align-items:center;gap:6px;"><span class="lead-badge ${badge.cls}" style="font-size:.78rem;padding:4px 11px">${badge.label}</span>${userRole==='nesadmin'&&l.phone?`<button onclick="callWithSara('${l.id}','${(l.phone||'').replace(/['"\\<>\r\n]/g,'').replace(/\+/g,'%2B')}','${(l.name||'Lead').replace(/['"\\<>\r\n]/g,'')}')" style="font-size:.78rem;padding:4px 11px;border-radius:5px;background:rgba(63,185,80,0.1);color:#3fb950;border:1px solid rgba(63,185,80,0.3);cursor:pointer;white-space:nowrap;"><i class="ti ti-phone"></i> Sara</button>`:''}${canExportLeads()?`<button onclick="deleteLead('${l.id}','${(l.name||'this lead').replace(/['"\\<>\r\n]/g,'')}')" title="${t('ui.leads.deletePerm')}" style="font-size:.82rem;padding:4px 9px;border-radius:5px;background:rgba(248,81,73,0.1);color:#f85149;border:1px solid rgba(248,81,73,0.3);cursor:pointer;"><i class="ti ti-trash"></i></button>`:''}</div></td></tr>`;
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
  const highValue=LEADS_HIGH_VALUE.includes(lead.industry);
  if(highValue&&hrs<24)return{cls:'lbhot',label:t('ui.leads.hot')};
  if(hrs<24)return{cls:'lbnew',label:t('ui.leads.new')};
  return{cls:'lbwarm',label:t('ui.leads.warm')};
}

function getTimeAgo(date){
  const hrs=Math.floor((Date.now()-date.getTime())/3600000);
  if(hrs<1)return t('ui.leads.justNow');if(hrs<24)return t('ui.leads.hAgo').replace('{n}',hrs);
  return t('ui.leads.dAgo').replace('{n}',Math.floor(hrs/24));
}

function leadsBy(filter){
  const all=window._allLeads||[];
  if(filter==='today')return all.filter(l=>l.created_at?.startsWith(new Date().toISOString().split('T')[0]));
  if(filter==='week')return all.filter(l=>new Date(l.created_at)>new Date(Date.now()-7*24*60*60*1000));
  if(filter==='repeats'){const rp=getRepeatPhones();return all.filter(l=>l.phone&&rp.has(l.phone.trim()));}
  if(filter==='receptionist')return all.filter(l=>l.source==='receptionist');
  return all;
}
function filterLeads(filter,btn){
  document.querySelectorAll('.leads-tab').forEach(b=>b.classList.remove('on'));btn.classList.add('on');
  document.getElementById('leadsRows').innerHTML=renderLeadRows(leadsBy(filter));
}

function exportLeads(){
  if(!canExportLeads())return;
  const leads=window._allLeads||[];
  const csv=['Name,Email,Phone,Industry,Country,Message,Date',...leads.map(l=>`"${l.name||''} ","${l.email||''} ","${l.phone||''} ","${l.industry||''} ","${l.country||''} ","${(l.message||'').replace(/"/g,"'")}" ,"${l.created_at||''} "`)].join('\n');
  const a=document.createElement('a');a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);a.download='nes-leads-'+new Date().toISOString().split('T')[0]+'.csv';a.click();
}
