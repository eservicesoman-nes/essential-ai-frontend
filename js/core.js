// core.js — extracted from index.html, NES Locale Phase 0
// 34 functions, zero logic changes

function openInNewTab(url){window.open(url,'_blank','noopener,noreferrer');}

async function showApp(user){
  document.getElementById('authScreen').style.display='none';
  document.getElementById('app').style.display='flex';
  document.getElementById('userEmail').textContent=user.email;
  document.getElementById('userInitial').textContent=user.email[0].toUpperCase();
  // Handle Thawani payment redirect
  const urlParams=new URLSearchParams(window.location.search);
  if(urlParams.get('payment')==='success'){
    setTimeout(()=>showToast(t('toast.paymentSuccessful')),1000);
    window.history.replaceState({},document.title,window.location.pathname);
  } else if(urlParams.get('payment')==='cancelled'){
    setTimeout(()=>showToast(t('toast.paymentCancelled')),1000);
    window.history.replaceState({},document.title,window.location.pathname);
  }
  if(passwordPending(user.id))await askNewPassword(user);
  loadLocal(user.id);
  loadRecentChats();
  await loadUserRole(user);
  if(userClientId && userRole !== 'nesadmin'){
    const blocked = await checkAccountBlocked(userClientId);
    if(blocked){ showAccountBlockedScreen(); return; }
  }
  await loadUserPlan();
  setupNavForRole();
  if(userRole !== 'nesadmin'){
    const agreed = await checkAgreement(user.id);
    if(!agreed){ showAgreementModal(user.id); return; }
  }
  let defaultView = localStorage.getItem('nesai_view')||'chat';
  if(userClientId && !localStorage.getItem('nesai_view')){
    defaultView = userRole==='ceo' ? 'ceo' : 'leads';
  }
  showView(defaultView);
  loadUsageFromServer();
  bindNav();
  window._appLoaded=true;
  window._loadedUid=user?.id;
}

async function checkAgreement(userId){
  try{
    const{data}=await sb.from('agreements').select('id').eq('user_id',userId).single();
    return !!data;
  }catch(e){ return false; }
}

function showAgreementModal(userId){
  if(document.getElementById('agreementModal')) return;
  const modal=document.createElement('div');
  modal.id='agreementModal';
  modal.style.cssText='position:fixed;inset:0;z-index:9999;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:20px;';
  modal.innerHTML=`
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:32px;max-width:560px;width:100%;max-height:90vh;overflow-y:auto;">
      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:1.6rem;font-weight:800;margin-bottom:4px;"><span style="color:var(--nes-blue);">NES</span> <span style="color:#fff;">AI</span></div>
        <div style="font-family:var(--mono);font-size:.7rem;color:var(--muted);text-transform:uppercase;letter-spacing:.1em;">${t('ui.core.terms')}</div>
      </div>
      <p style="font-size:.85rem;color:var(--muted);margin-bottom:24px;line-height:1.6;">${t('ui.core.termsIntro')}</p>

      <label style="display:flex;align-items:center;gap:12px;padding:14px;background:var(--card);border:1px solid var(--border);border-radius:10px;cursor:pointer;margin-bottom:20px;">
        <input type="checkbox" id="agreeAll" onchange="toggleAllTerms(this.checked)" style="width:18px;height:18px;accent-color:var(--nes-blue);cursor:pointer;">
        <span style="font-weight:700;font-size:.9rem;">${t('ui.core.acceptAll')}</span>
      </label>

      <div style="border:1px solid var(--border);border-radius:10px;margin-bottom:12px;overflow:hidden;">
        <label style="display:flex;align-items:flex-start;gap:12px;padding:14px;cursor:pointer;">
          <input type="checkbox" id="agree1" onchange="updateAgreeAll()" style="width:16px;height:16px;margin-top:2px;accent-color:var(--nes-blue);cursor:pointer;flex-shrink:0;">
          <div>
            <div style="font-weight:600;font-size:.85rem;margin-bottom:4px;">${t('ui.core.acceptableUse')}</div>
            <div style="font-size:.78rem;color:var(--muted);line-height:1.5;">${t('ui.core.acceptableUseText')}</div>
          </div>
        </label>
      </div>

      <div style="border:1px solid var(--border);border-radius:10px;margin-bottom:12px;overflow:hidden;">
        <label style="display:flex;align-items:flex-start;gap:12px;padding:14px;cursor:pointer;">
          <input type="checkbox" id="agree2" onchange="updateAgreeAll()" style="width:16px;height:16px;margin-top:2px;accent-color:var(--nes-blue);cursor:pointer;flex-shrink:0;">
          <div>
            <div style="font-weight:600;font-size:.85rem;margin-bottom:4px;">${t('ui.core.aiLimits')}</div>
            <div style="font-size:.78rem;color:var(--muted);line-height:1.5;">${t('ui.core.aiLimitsText')}</div>
          </div>
        </label>
      </div>

      <div style="border:1px solid var(--border);border-radius:10px;margin-bottom:24px;overflow:hidden;">
        <label style="display:flex;align-items:flex-start;gap:12px;padding:14px;cursor:pointer;">
          <input type="checkbox" id="agree3" onchange="updateAgreeAll()" style="width:16px;height:16px;margin-top:2px;accent-color:var(--nes-blue);cursor:pointer;flex-shrink:0;">
          <div>
            <div style="font-weight:600;font-size:.85rem;margin-bottom:4px;">${t('ui.core.liability')}</div>
            <div style="font-size:.78rem;color:var(--muted);line-height:1.5;">${t('ui.core.liabilityText')}</div>
          </div>
        </label>
      </div>

      <button id="agreeBtn" onclick="submitAgreement('${userId}')" disabled style="width:100%;padding:14px;border:none;border-radius:10px;background:#1a2332;color:#4a5568;font-weight:700;font-size:.9rem;cursor:not-allowed;transition:all .2s;">
        ${t('ui.core.confirmContinue')}
      </button>
      <div style="text-align:center;margin-top:12px;font-family:var(--mono);font-size:.65rem;color:var(--muted);">${t('ui.core.byContinuing')} <span id="tosLink" style="color:var(--nes-blue);cursor:pointer;text-decoration:underline;font-family:var(--mono);font-size:.65rem;">${t('ui.core.tos')}</span> ${t('ui.core.and')} <span id="privLink" style="color:var(--nes-blue);cursor:pointer;text-decoration:underline;font-family:var(--mono);font-size:.65rem;">${t('ui.core.privacy')}</span></div>
    </div>`;
  document.body.appendChild(modal);
  const tosEl=document.getElementById('tosLink');
  const privEl=document.getElementById('privLink');
  if(tosEl)tosEl.onclick=function(e){e.stopPropagation();window.open('https://nes-ai.com/tos.html','_blank','noopener,noreferrer');};
  if(privEl)privEl.onclick=function(e){e.stopPropagation();window.open('https://nes-ai.com/legal.html#privacy','_blank','noopener,noreferrer');};
}

function toggleAllTerms(checked){
  ['agree1','agree2','agree3'].forEach(id=>document.getElementById(id).checked=checked);
  updateConfirmBtn();
}

function updateAgreeAll(){
  const all=['agree1','agree2','agree3'].every(id=>document.getElementById(id).checked);
  document.getElementById('agreeAll').checked=all;
  updateConfirmBtn();
}

function updateConfirmBtn(){
  const all=['agree1','agree2','agree3'].every(id=>document.getElementById(id).checked);
  const btn=document.getElementById('agreeBtn');
  if(all){
    btn.disabled=false;
    btn.style.background='var(--nes-btn-grad)';
    btn.style.color='#fff';
    btn.style.cursor='pointer';
  } else {
    btn.disabled=true;
    btn.style.background='#1a2332';
    btn.style.color='#4a5568';
    btn.style.cursor='not-allowed';
  }
}

async function submitAgreement(userId){
  const btn=document.getElementById('agreeBtn');
  btn.textContent=t('authFlow.saving');
  btn.disabled=true;
  try{
    await sb.from('agreements').insert({
      user_id: userId,
      version: 'v1.0'
    });
    document.getElementById('agreementModal').remove();
    let defaultView = localStorage.getItem('nesai_view')||'chat';
    if(userClientId){ defaultView = userRole==='ceo' ? 'ceo' : userRole==='nes_partner' ? 'partner_dashboard' : 'leads'; }
    showView(defaultView);
    loadUsageFromServer();
    bindNav();
  }catch(e){
    btn.textContent=t('authFlow.errorTryAgain');
    btn.disabled=false;
    btn.style.background='#f85149';
    btn.style.color='#fff';
  }
}

async function loadUserRole(user){
  try{
    const{data}=await sb.from('profiles').select('role,client_id,granted_modules').eq('id',user.id).single();
    userRole=data?.role||'staff';
    userClientId=data?.client_id||null;
    window.userGrantedModules=data?.granted_modules||[];
  }catch(e){userRole='staff';userClientId=null;window.userGrantedModules=[];}
  document.getElementById('roleChip').textContent=userRole;
}

// Plan list price (OMR/month, excl. VAT) for sign-off and MRR estimates. Phase 4: read from the
// catalogue (public plans + caller's own plan). Unknown plan or no catalogue = 0 (no guessed revenue).
function planListPrice(plan){
  const p = String(plan || '').toLowerCase();
  const c = window.NES_CATALOGUE;
  const rows = c ? [...(c.plans||[]), ...(c.current_plan?[c.current_plan]:[])] : [];
  const row = rows.find(r => p.includes(r.plan));
  const v = row ? parseFloat(row.price_omr != null ? row.price_omr : row.price_from_omr) : NaN;
  return isNaN(v) ? 0 : v;
}
// Monthly value for MRR: a set fee wins; 0 = internal/free entity (no revenue); empty = plan list price
function clientMonthlyValue(c){
  const raw = c ? c.monthly_fee : null;
  if (raw === null || raw === undefined || raw === '') return planListPrice(c && c.plan);
  const f = parseFloat(raw);
  return f > 0 ? f : 0;
}
const BLOCKED_ACCOUNT_STATUSES = ['suspended', 'cancelled', 'inactive'];
async function checkAccountBlocked(clientId){
  try{
    const{data}=await sb.from('clients').select('status,trial_start,trial_duration_days').eq('id',clientId).single();
    if(!data) return false;
    if(BLOCKED_ACCOUNT_STATUSES.includes(data.status)) return true;
    if(data.status==='trial' && data.trial_start){
      const trialEnd = new Date(data.trial_start).getTime() + (parseInt(data.trial_duration_days)||trialDefaultDays()) * 24*60*60*1000;
      if(Date.now() > trialEnd) return true;
    }
    return false;
  }catch(e){ return false; }
}
function showAccountBlockedScreen(){
  document.getElementById('authScreen').style.display='none';
  document.getElementById('app').style.display='flex';
  document.getElementById('mainContent').innerHTML=`
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:40px;text-align:center;">
      <i class="ti ti-lock" style="font-size:48px;color:#f85149;margin-bottom:16px;"></i>
      <div style="font-family:var(--mono);font-size:1.1rem;font-weight:800;color:#f85149;margin-bottom:8px;">${t('ui.core.notActive')}</div>
      <div style="font-size:.9rem;color:var(--muted);max-width:420px;margin-bottom:24px;">${t('ui.core.notActiveText')}</div>
      <button onclick="sb.auth.signOut().then(()=>window.location.reload())" style="background:var(--nes-btn-grad);border:none;border-radius:8px;padding:10px 24px;color:#fff;font-weight:700;cursor:pointer;">${t('ui.core.signOut')}</button>
    </div>`;
}
function updateLanguageSwitcherIcon(){
  const label=document.getElementById('langSwitcherLabel');
  if(label) label.textContent=(window.clientLocale||'en').toUpperCase();
}
function toggleLangMenu(){
  const existing=document.getElementById('langMenuDropdown');
  if(existing){ existing.remove(); return; }
  const btn=document.getElementById('langSwitcherBtn');
  const rect=btn.getBoundingClientRect();
  const menu=document.createElement('div');
  menu.id='langMenuDropdown';
  menu.style.cssText=`position:fixed;top:${rect.bottom+6}px;left:${rect.left}px;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:4px;z-index:9999;min-width:140px;box-shadow:0 4px 16px rgba(0,0,0,.3);`;
  const langs=[{code:'en',label:'English'},{code:'pt',label:'Portugu\u00eas'},{code:'ar',label:'\u0627\u0644\u0639\u0631\u0628\u064a\u0629'}];
  menu.innerHTML=langs.map(l=>`<div onclick="selectLanguage('${l.code}')" style="padding:8px 12px;border-radius:6px;cursor:pointer;font-size:.8rem;color:var(--text);${l.code===(window.clientLocale||'en')?'background:var(--nes-blue);color:#fff;':''}" onmouseover="if('${l.code}'!=='${window.clientLocale||'en'}')this.style.background='var(--card)'" onmouseout="if('${l.code}'!=='${window.clientLocale||'en'}')this.style.background='transparent'">${l.label}</div>`).join('');
  document.body.appendChild(menu);
  setTimeout(()=>{
    document.addEventListener('click', function closeMenu(e){
      if(!menu.contains(e.target) && e.target.id!=='langSwitcherBtn' && !btn.contains(e.target)){
        menu.remove();
        document.removeEventListener('click', closeMenu);
      }
    });
  },10);
}
async function selectLanguage(code){
  document.getElementById('langMenuDropdown')?.remove();
  if(code === (window.clientLocale||'en')) return;
  window.clientLocale = code;
  await loadNesStrings(code);
  applyNesI18n();
  updateLanguageSwitcherIcon();
  const currentView = localStorage.getItem('nesai_view') || 'chat';
  showView(currentView);
  bindNav();
  if(userClientId){
    try{
      await fetch(API_URL+'/api/client/locale',{
        method:'PATCH',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
        body:JSON.stringify({locale:code})
      });
    }catch(e){ console.error('Failed to save locale preference:', e); }
  }
}
window.toggleLangMenu=toggleLangMenu;
window.selectLanguage=selectLanguage;
window.updateLanguageSwitcherIcon=updateLanguageSwitcherIcon;
// Buying is for the owner and managers. Staff see no upgrade or top-up buttons, and the pages behind them do not open.
function canBuy(){return userRole!=='staff';}
function buyBlocked(){if(canBuy())return false;showToast(t('toast.askManagerToBuy','Ask your manager to upgrade or top up.'));return true;}
function setupNavForRole(){
  document.body.classList.toggle('no-buy',!canBuy());
  const intel=document.getElementById('intelligenceSection');
  const clientMgr=document.getElementById('clientMgrSection');
  const ceoNav=document.querySelector('[data-view="ceo"]');
  const salesNav=document.getElementById('salesNav');
  const leadsNav=document.querySelector('[data-view="leads"]');
  const commandNav=document.querySelector('[data-view="command"]');

  const adamNav=document.getElementById('adamTopupNav');
  if(adamNav)adamNav.style.display=userClientId===NES_OWN_CLIENT_ID?'flex':'none';
  if(userClientId){
    intel.style.display='block';
    if(userRole==='ceo'||userRole==='nesadmin'||userRole==='nes_partner'){
      if(ceoNav)ceoNav.style.display='flex';
    } else {
      if(ceoNav)ceoNav.style.display='none';
    }
    if(['manager','staff'].includes(userRole)){
      if(leadsNav)leadsNav.style.display='flex';
    }
    if(userRole==='nes_partner'){
      const pnDashNav=document.getElementById('partnerDashNav');if(pnDashNav)pnDashNav.style.display='flex';
      const pnInbox=document.getElementById('inboxNav');if(pnInbox)pnInbox.style.display='flex';
      const pnTeam=document.getElementById('teamNav');if(pnTeam)pnTeam.style.display='flex';
      const pnLeads=document.getElementById('leadsNav');if(pnLeads)pnLeads.style.display='flex';
      clientMgr.style.display='block'; loadClientCount();
    }
    if(userRole==='nesadmin'){
      clientMgr.style.display='block';
      loadClientCount();
      const phn=document.getElementById('partnerHubNav');if(phn)phn.style.display='block';
      const an=document.getElementById('analyticsNav');if(an)an.style.display='flex';
      const statusNav=document.getElementById('adminStatusNav');if(statusNav)statusNav.style.display='flex';
      const apiNav=document.getElementById('apiCreditsNav');if(apiNav)apiNav.style.display='flex';
      const logsNav=document.getElementById('sysLogsNav');if(logsNav)logsNav.style.display='flex';
      const incNav=document.getElementById('incidentsNav');if(incNav)incNav.style.display='flex';
      const teamNavEl=document.getElementById('teamNav');if(teamNavEl)teamNavEl.style.display='flex';
      const myCredsNavEl=document.getElementById('myCredsNav');if(myCredsNavEl)myCredsNavEl.style.display='flex';
    } else {
      clientMgr.style.display='none';
      if(salesNav)salesNav.style.display='none';
      const myCredsNav=document.getElementById('myCredsNav');
      if(myCredsNav)myCredsNav.style.display = (userRole==='ceo' || (window.userGrantedModules||[]).includes('it_setup')) ? 'flex' : 'none';
    }
    if(['ceo','manager'].includes(userRole)){
      const teamNavForClientRole=document.getElementById('teamNav');
      if(teamNavForClientRole)teamNavForClientRole.style.display='flex';
    }
    const deenNavEl = document.getElementById('deenNav');
    const inboxNavEl = document.getElementById('inboxNav');
    if(inboxNavEl) inboxNavEl.style.display = ['ceo','nesadmin'].includes(userRole) ? 'flex' : 'none';
    const briefcaseWorkspaceNavEl = document.getElementById('briefcaseWorkspaceNav');
    if(briefcaseWorkspaceNavEl) briefcaseWorkspaceNavEl.style.display = (userRole==='ceo' || userRole==='nesadmin' || (window.userGrantedModules||[]).includes('briefcase')) ? 'flex' : 'none';
    const assessmentNavEl = document.getElementById('assessmentWorkspaceNav');
    if(assessmentNavEl) assessmentNavEl.style.display = (userRole==='nesadmin' || userRole==='nes_partner' || (window.userGrantedModules||[]).includes('assessment')) ? 'flex' : 'none';
    const whatsappWorkspaceNavEl = document.getElementById('whatsappWorkspaceNav');
    if(whatsappWorkspaceNavEl) whatsappWorkspaceNavEl.style.display = (userRole==='ceo' || userRole==='nesadmin' || (window.userGrantedModules||[]).includes('whatsapp_autoreply')) ? 'flex' : 'none';
    showClientBrandingChip().then(()=>{
      const mods = window.clientModules || {};
      const ceoNavEl = document.querySelector('[data-view="ceo"]');
      const commandNavEl = document.querySelector('[data-view="command"]');
      const intelNavEl = document.querySelector('[data-view="intel"]');
      const imageNavEl = document.querySelector('[data-view="image"]');
      const TIER_PLANS=['operations','workforce','infrastructure'];
      if(ceoNavEl && !hasTierModule(TIER_PLANS,'ceo_dashboard')) ceoNavEl.style.display='none';
      if(commandNavEl && mods.nes_command === false && mods.team_chat !== true) commandNavEl.style.display='none';
      if(intelNavEl && !hasTierModule(TIER_PLANS,'intel_feed')) intelNavEl.style.display='none';
      // The start view can open before plan/modules load; once they are known, leave a view this client does not have.
      const curView = localStorage.getItem('nesai_view');
      if((curView==='ceo' && !hasTierModule(TIER_PLANS,'ceo_dashboard')) || (curView==='intel' && !hasTierModule(TIER_PLANS,'intel_feed'))){
        try{ localStorage.setItem('nesai_view','chat'); }catch(e){}
        showView('chat');
      } else if(currentView==='leads' && typeof crmEnabled==='function' && crmEnabled() && !document.getElementById('crm')){
        // The Leads page may have opened before the modules were known; show the CRM one.
        showLeadsPage();
      } else if(curView==='ceo' && userRole!=='nesadmin' && String(window.clientPlan||'').toLowerCase()==='presence' && (window.clientTierOverrides||{}).ceo_dashboard!=='on'){
        // The start view may have drawn the full dashboard before the plan was known; show the lite one.
        showCEOLite();
      }
      if(imageNavEl && mods.image_gen === false) imageNavEl.style.display='none';
      if(deenNavEl){
        const deenEnabled = mods.islam360 !== false;
        const deenIcon = document.getElementById('deenHeaderIcon');
        const deenLabel = document.getElementById('deenHeaderLabel');
        deenNavEl.title = deenEnabled ? 'Deen دين' : 'NES AI';
        deenNavEl.onclick = deenEnabled ? function(){showView('deen');} : null;
        deenNavEl.style.cursor = deenEnabled ? 'pointer' : 'default';
        if(deenIcon) deenIcon.src = deenEnabled ? 'https://deen.nes-ai.com/deen-icon.png' : '/icon.png';
        if(deenLabel) deenLabel.textContent = deenEnabled ? 'Deen' : 'NES';
      }
    });
  } else {
    if(['nesadmin','ceo','manager'].includes(userRole))intel.style.display='block';
    if(!['nesadmin','ceo'].includes(userRole)&&ceoNav)ceoNav.style.display='none';
    const teamNavEl = document.getElementById('teamNav');
    if(teamNavEl && ['ceo','manager','nesadmin'].includes(userRole)) teamNavEl.style.display='flex';
    if(userRole==='nesadmin'){const phn=document.getElementById('partnerHubNav');if(phn)phn.style.display='block';
      const inboxNavAdmin=document.getElementById('inboxNav');
      if(inboxNavAdmin)inboxNavAdmin.style.display='flex';
      const assessmentNavAdmin=document.getElementById('assessmentWorkspaceNav');
      if(assessmentNavAdmin)assessmentNavAdmin.style.display='flex';
      const briefcaseNavAdmin=document.getElementById('briefcaseWorkspaceNav');
      if(briefcaseNavAdmin)briefcaseNavAdmin.style.display='flex';
      const deenNavAdmin=document.getElementById('deenNav');
      if(deenNavAdmin)deenNavAdmin.style.display='flex';const an=document.getElementById('analyticsNav');if(an)an.style.display='flex';
      clientMgr.style.display='block';
      loadClientCount();
      const statusNav=document.getElementById('adminStatusNav');
      if(statusNav)statusNav.style.display='flex';
      const apiNav=document.getElementById('apiCreditsNav');
      if(apiNav)apiNav.style.display='flex';
      const logsNav=document.getElementById('sysLogsNav');
      if(logsNav)logsNav.style.display='flex';
    }
    // Users with no client (e.g. Technology Partner) still get the Assessment form
    if(userRole!=='nesadmin' && (userRole==='nes_partner' || (window.userGrantedModules||[]).includes('assessment'))){
      const assessmentNavNoClient=document.getElementById('assessmentWorkspaceNav');
      if(assessmentNavNoClient)assessmentNavNoClient.style.display='flex';
    }
  }
  loadLeadCount();
}

function hasTierModule(planKeys, modKey){
  // NES admin override per client (clients.tier_overrides): 'on' forces the module on, 'off' forces it off (also beats full access); absent means follow the plan.
  const ov=(window.clientTierOverrides||{})[modKey];
  if(ov==='on')return true;
  if(ov==='off')return false;
  if(window.clientFullAccessOverride===true)return true;
  const plan=(window.clientPlan||'').toLowerCase();
  // Activated custom plan (hidden plan row custom_xxxx): tier modules come from the quoted modules, not the plan name.
  if(plan.startsWith('custom_'))return !!modKey && (window.clientModules||{})[modKey]===true;
  // Presence gets the lite CEO Dashboard (showCEOLite in dashboard.js); every other tier module stays Operations and above.
  if(plan==='presence' && modKey==='ceo_dashboard')return true;
  return planKeys.includes(plan);
}

// Co-branding: NES AI stays the platform brand; the client's logo (or initials) and name show
// in a workspace block under it. logo_url is set by NES staff in Client Manager; only https URLs load.
function renderClientWorkspace(name, logoUrl, color){
  const box=document.getElementById('sbWorkspace'), logo=document.getElementById('sbWsLogo'), nm=document.getElementById('sbWsName');
  if(!box||!logo||!nm||!name) return;
  const lbl=document.getElementById('sbWsLabel'); if(lbl) lbl.textContent=t('ui.core.workspace','Workspace');
  nm.textContent=name; nm.title=name;
  const initials=String(name).trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase()||'?';
  const showInitials=()=>{logo.textContent=initials;};
  if(/^#[0-9a-fA-F]{3,8}$/.test(String(color||''))) logo.style.background=color;
  logo.textContent='';
  const url=String(logoUrl||'').trim();
  if(/^https:\/\/[^\s"'<>]+$/i.test(url)){
    const img=document.createElement('img');
    img.alt=name; img.referrerPolicy='no-referrer'; img.onerror=()=>{img.remove();showInitials();};
    img.src=url; logo.appendChild(img);
  } else showInitials();
  box.style.display='flex';
}
async function showClientBrandingChip(){
  try{
    const{data}=await sb.from('clients').select('name,primary_color,logo_url,plan,modules,tier_overrides,full_access_override,apex_connect_paid_until,apex_outreach_paid_until,apex_advisory_paid_until,region,country,status,locale,currency').eq('id',userClientId).single();
    if(!data)return;
    const chip=document.getElementById('roleChip');
    if(chip&&data.name)chip.textContent=data.name;
    renderClientWorkspace(data.name, data.logo_url, data.primary_color);
    if(data.plan)window.clientPlan=data.plan;
    window.clientModules = data.modules || {};
    if(typeof crmNavLabel==='function')crmNavLabel();
    window.userRegion = (data.region || data.country || '').trim();
    window.clientAccountStatus = data.status || 'active';
    window.clientCurrency = data.currency || 'OMR';
    window.clientCountryName = data.country || '';
    window.clientLocale = (userRole === 'nesadmin') ? 'en' : (data.locale || 'en');
    // One-time browser-language auto-detection: only runs once ever per browser,
    // before any manual language choice has been made. Never overrides a later manual choice.
    if(!localStorage.getItem('nesai_lang_detected') && window.clientLocale === 'en'){
      localStorage.setItem('nesai_lang_detected','1');
      const clientCountry = (data.country || '').toLowerCase();
      if(clientCountry.includes('portugal')){
        window.clientLocale = 'pt';
        if(userClientId){
          try{
            await fetch(API_URL+'/api/client/locale',{
              method:'PATCH',
              headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
              body:JSON.stringify({locale:'pt'})
            });
          }catch(e){ console.error('Failed to save auto-detected locale:', e); }
        }
      }
    }
    if(window.clientLocale !== 'en'){ await loadNesStrings(window.clientLocale); applyNesI18n(); }
    updateLanguageSwitcherIcon();
    if(!window.userRegion){
      try{
        const{data:pData}=await sb.from('profiles').select('phone').eq('id',session.user.id).single();
        const rawPhone=(pData&&pData.phone||'').replace(/[^0-9]/g,'');
        const dialCityMap=[['971','Dubai'],['966','Riyadh'],['974','Doha'],['973','Manama'],['965','Kuwait City'],['968','Muscat'],['351','Lisbon'],['962','Amman'],['92','Karachi'],['44','London'],['20','Cairo'],['1','New York']];
        const match=dialCityMap.find(([code])=>rawPhone.startsWith(code));
        if(match)window.userRegion=match[1];
      }catch(e){}
    }
    window.clientFullAccessOverride = data.full_access_override === true;
    window.clientTierOverrides = (data.tier_overrides && typeof data.tier_overrides==='object') ? data.tier_overrides : {};
    window.clientApexPaidUntil = {
      apex_connect: data.apex_connect_paid_until || null,
      apex_outreach: data.apex_outreach_paid_until || null,
      apex_advisory: data.apex_advisory_paid_until || null
    };
    if(data.primary_color){
      document.documentElement.style.setProperty('--nes-blue',data.primary_color);
      window.userPlan = data.plan || '';
      window.userCompany = data.name || '';
    }
  }catch(e){}
}

async function loadClientCount(){
  try{const{count}=await sb.from('clients').select('*',{count:'exact',head:true});document.getElementById('clientCount').textContent=count||0;}catch(e){}
}

async function loadLeadCount(){
  try{
    const today=new Date().toISOString().split('T')[0];
    let lcQ=sb.from('leads').select('*',{count:'exact',head:true}).gte('created_at',today);
    if(userClientId)lcQ=lcQ.eq('client_id',userClientId);
    const{count}=await lcQ;
    const badge=document.getElementById('leadsBadge');badge.textContent=count||0;
    if(count>0){badge.style.background='#2d0e0e';badge.style.color='#f85149';}
  }catch(e){}
}

function showAuthScreen(){document.documentElement.classList.remove('link-login');document.getElementById('app').style.display='none';document.getElementById('authScreen').style.display='flex';}

// Phase 4: load the plan catalogue (public plans, caller's plan, packs, settings) from the backend.
async function loadCatalogue(){
  if(!session)return;
  try{
    const r=await fetch(API_URL+'/api/catalogue',{headers:{'Authorization':'Bearer '+session.access_token}});
    if(r.ok)window.NES_CATALOGUE=await r.json();
    else console.error('catalogue load failed:',r.status);
  }catch(e){console.error('catalogue load error:',e.message);}
}
async function loadUserPlan(){await loadCatalogue();updateStats();}
// Catalogue helpers. Missing catalogue = no client-side cap (-1); the backend still enforces.
function catalogueSetting(key){const c=window.NES_CATALOGUE;return c&&c.settings?c.settings[key]:null;}
function trialDefaultDays(){return parseInt(catalogueSetting('trial_default_days'),10)||DEFAULT_TRIAL_DAYS;}
function annualDiscountPct(){const v=parseFloat(catalogueSetting('annual_discount_pct'));return isNaN(v)?null:v;}
function cataloguePlan(plan){
  const c=window.NES_CATALOGUE;if(!c)return null;
  const k=String(plan||'').toLowerCase();
  if(c.current_plan&&c.current_plan.plan===k)return c.current_plan;
  return (c.plans||[]).find(p=>p.plan===k)||null;
}
function cataloguePacks(kind){
  const c=window.NES_CATALOGUE;if(!c||!Array.isArray(c.addons))return [];
  return c.addons.filter(a=>a.kind===kind&&Number(a.price_omr)>0&&Number(a.quantity)>0)
    .map(a=>({key:a.key,q:Number(a.quantity),p:Number(a.price_omr)}));
}

function getCurrentLimits(){
  const cp=window.NES_CATALOGUE&&window.NES_CATALOGUE.current_plan;
  if(!cp)return {messages:-1,images:-1,docs:DOCS_DAILY_DISPLAY};
  const trial=window.clientAccountStatus==='trial';
  const msgs=(trial&&cp.trial_daily_ai_messages!=null)?cp.trial_daily_ai_messages:cp.daily_ai_messages;
  return {messages:(msgs==null?-1:Number(msgs)),images:(cp.daily_images==null?-1:Number(cp.daily_images)),docs:DOCS_DAILY_DISPLAY};
}

function switchTab(tab){
  ['login','signup'].forEach(t=>{
    document.getElementById('tab'+(t==='login'?'Login':'Signup')).classList.toggle('active',t===tab);
    document.getElementById(t+'Panel').classList.toggle('active',t===tab);
  });
}

async function doLogin(){
  const email=document.getElementById('loginEmail').value.trim();
  const pass=document.getElementById('loginPassword').value;
  const err=document.getElementById('loginErr');err.textContent='';
  if(!email||!pass){err.textContent=t('authFlow.emailPasswordRequired');return;}
  const{error}=await sb.auth.signInWithPassword({email,password:pass});
  if(error)err.textContent=error.message;
}

function showForgotPanel(){
  document.getElementById('loginPanel').classList.remove('active');
  document.getElementById('signupPanel').classList.remove('active');
  document.getElementById('forgotPanel').classList.add('active');
}

function showLoginPanel(){
  document.getElementById('forgotPanel').classList.remove('active');
  document.getElementById('loginPanel').classList.add('active');
}

async function doForgotPassword(){
  const email=document.getElementById('forgotEmail').value.trim();
  const err=document.getElementById('forgotErr');const msg=document.getElementById('forgotMsg');
  err.textContent='';msg.textContent='';
  if(!email){err.textContent=t('authFlow.emailRequired');return;}
  const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
  if(error){err.textContent=error.message;return;}
  msg.textContent=t('authFlow.checkEmailResetLink');
}

// ---------- opened from an invite or a password reset link: choose a password before anything else ----------
const SETPW_KEY='nesai_setpw';
// Runs once while the page loads (globals.js), before the sign-in library clears the address. Only the user id is kept,
// so the question comes back after a refresh until a password is saved.
function notePasswordLink(){
  try{
    const p=new URLSearchParams(window.location.hash.slice(1));
    if(!['invite','recovery'].includes(p.get('type'))||!p.get('access_token'))return;
    const body=p.get('access_token').split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const sub=JSON.parse(atob(body)).sub;
    if(sub)localStorage.setItem(SETPW_KEY,sub);
  }catch(e){}
}
function passwordPending(userId){try{return localStorage.getItem(SETPW_KEY)===userId;}catch(e){return false;}}
async function askNewPassword(user){
  const loc=(user.user_metadata||{}).locale;
  await loadNesStrings(['ar','pt'].includes(loc)?loc:'en'); // the invite email uses the same language
  return new Promise(resolve=>{
    const box=document.createElement('div');
    box.id='newPwdBox';
    box.style.cssText='position:fixed;inset:0;z-index:10000;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:20px;';
    box.innerHTML=`<form class="auth-box" dir="${loc==='ar'?'rtl':'ltr'}" style="display:flex;flex-direction:column;gap:12px;max-height:calc(100vh - 40px);overflow-y:auto;box-sizing:border-box;" aria-labelledby="newPwdBoxTitle">
      <div class="auth-logo"><span class="nes">NES</span><span class="ai">AI</span></div>
      <h1 id="newPwdBoxTitle" style="font-size:1.15rem;margin:10px 0 0;color:var(--text);">${esc(t('authFlow.choosePwd','Choose your password'))}</h1>
      <p style="font-size:.85rem;line-height:1.5;color:var(--muted);margin:0;">${esc(t('authFlow.choosePwdText','You will use it with this email to sign in next time. At least 8 characters.'))}</p>
      <input class="auth-input" type="email" autocomplete="username" readonly value="${esc(user.email)}" aria-label="${esc(t('auth.emailAddress'))}">
      <input class="auth-input" id="invPwd1" type="password" autocomplete="new-password" placeholder="${esc(t('ui.core.newPwd'))}" aria-label="${esc(t('ui.core.newPwd'))}">
      <input class="auth-input" id="invPwd2" type="password" autocomplete="new-password" placeholder="${esc(t('ui.core.confirmPwd'))}" aria-label="${esc(t('ui.core.confirmPwd'))}">
      <div class="auth-err" id="invPwdErr" role="alert"></div>
      <button class="auth-btn" type="submit">${esc(t('authFlow.savePwd','Save and continue'))}</button>
      <div id="invPwdLater" style="display:none;text-align:center;margin-top:12px;"><a href="#" style="color:#409cff;font-size:.8rem;">${esc(t('authFlow.pwdLater','Continue without it. Use "Forgot password?" next time.'))}</a></div>
    </form>`;
    document.body.appendChild(box);
    const el=id=>document.getElementById(id), btn=box.querySelector('button');
    const done=()=>{try{localStorage.removeItem(SETPW_KEY);}catch(e){} box.remove(); resolve();};
    el('invPwd1').focus();
    box.querySelector('form').onsubmit=async ev=>{
      ev.preventDefault();
      const a=el('invPwd1').value, err=el('invPwdErr');
      err.textContent='';
      if(a.length<8){err.textContent=t('authFlow.passwordMin6Chars');return;}
      if(a!==el('invPwd2').value){err.textContent=t('authFlow.passwordsDoNotMatch');return;}
      btn.disabled=true;
      let error;
      try{({error}=await sb.auth.updateUser({password:a}));}catch(e){error=e;}
      btn.disabled=false;
      if(!error){done();showToast('✅ '+t('authFlow.passwordUpdatedSuccess'));return;}
      err.textContent=t('authFlow.failedUpdatePassword')+error.message;
      el('invPwdLater').style.display='block'; // never lock a person out if the server refuses
    };
    el('invPwdLater').querySelector('a').onclick=ev=>{ev.preventDefault();done();};
  });
}

async function doSignup(){
  window.location.href='https://nes-ai.com/register.html';
}

function buildProfileMenu(){
  const menu = document.getElementById('profileMenu');
  const email = document.getElementById('userEmail').textContent || '';
  const role = document.getElementById('roleChip').textContent || '';
  const isAdmin = role === 'nesadmin';
  const isCEO = role === 'ceo';
  const isManager = role === 'manager';

  // Plan badge color
  const planColors = { presence:'#409cff', operations:'#3fb950', workforce:'#d29922', infrastructure:'#7f77dd' };
  const plan = (window.userPlan || '').toLowerCase();
  const planColor = planColors[plan] || '#409cff';
  const planLabel = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : '';

  let html = '';

  // Header info block
  html += `<div style="padding:8px 10px 10px;border-bottom:1px solid #1a2332;margin-bottom:6px;">
    <div style="font-size:.78rem;color:#e6edf3;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${email}</div>
    <div style="display:flex;align-items:center;gap:6px;margin-top:4px;flex-wrap:wrap;">
      <span style="font-size:.62rem;padding:2px 7px;border-radius:5px;background:rgba(64,156,255,0.12);color:#409cff;font-family:monospace;text-transform:uppercase;">${role}</span>
      ${!isAdmin && planLabel ? `<span style="font-size:.62rem;padding:2px 7px;border-radius:5px;background:rgba(${planColor === '#409cff' ? '64,156,255' : planColor === '#3fb950' ? '63,185,80' : planColor === '#d29922' ? '210,153,34' : '127,119,221'},0.12);color:${planColor};font-family:monospace;">AI ${planLabel}</span>` : ''}
      ${!isAdmin && window.userCompany ? `<span style="font-size:.65rem;color:#8b949e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:120px;">${window.userCompany}</span>` : ''}
      ${isAdmin ? `<span style="font-size:.62rem;padding:2px 7px;border-radius:5px;background:rgba(248,81,73,0.12);color:#f85149;font-family:monospace;">NES AI</span>` : ''}
    </div>
  </div>`;

  // Change Password — all roles
  html += `<div class="profile-menu-item" onclick="event.stopPropagation();toggleProfileMenu();showChangePassword()">
    <i class="ti ti-key"></i><span>${t('auth.changePassword')}</span>
  </div>`;

  // Admin-only items
  if(isAdmin){
    html += `<div class="profile-menu-item" onclick="event.stopPropagation();toggleProfileMenu();showView('analytics')">
      <i class="ti ti-chart-dots"></i><span>Usage Analytics</span>
    </div>`;
    html += `<div class="profile-menu-item" onclick="event.stopPropagation();toggleProfileMenu();showView('adminstatus')">
      <i class="ti ti-server"></i><span>Platform Status</span>
    </div>`;
  }

  // CEO/Manager — company profile
  if(isCEO || isManager){
    html += `<div class="profile-menu-item" onclick="event.stopPropagation();toggleProfileMenu();showView('mycredentials')">
      <i class="ti ti-building"></i><span>${t('coreUi.companySettings')}</span>
    </div>`;
  }

  // Divider + sign out
  html += `<div class="profile-menu-divider"></div>`;
  html += `<div class="profile-menu-item danger" onclick="event.stopPropagation();doLogout()">
    <i class="ti ti-logout"></i><span>${t('ui.core.signOut')}</span>
  </div>`;

  menu.innerHTML = html;
}

function toggleProfileMenu(){
  const menu = document.getElementById('profileMenu');
  const chevron = document.getElementById('profileChevron');
  const isOpen = menu.classList.contains('open');
  if(!isOpen) buildProfileMenu();
  menu.classList.toggle('open');
  chevron.style.transform = isOpen ? '' : 'rotate(180deg)';
  if(!isOpen){
    setTimeout(() => {
      document.addEventListener('click', function closeMenu(e){
        if(!document.getElementById('profileRow').contains(e.target)){
          menu.classList.remove('open');
          chevron.style.transform = '';
          document.removeEventListener('click', closeMenu);
        }
      });
    }, 10);
  }
}

function showChangePassword(){
  const existing=document.getElementById('changePwdModal');if(existing)existing.remove();
  const modal=document.createElement('div');modal.id='changePwdModal';
  modal.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9999;display:flex;align-items:center;justify-content:center;';
  modal.innerHTML=`<div style="background:#161b22;border:1px solid #1a2332;border-radius:14px;padding:28px;width:320px;max-width:90vw;">
    <div style="font-family:var(--font-head);font-size:16px;font-weight:700;margin-bottom:6px;color:#e6edf3;">${t('auth.changePassword')}</div>
    <div style="font-size:12px;color:#8b949e;margin-bottom:20px;">${t('ui.core.enterNewPwd')}</div>
    <input id="curPwd" type="password" autocomplete="current-password" placeholder="${t('ui.core.currentPwd')}" style="width:100%;background:#0a0f1e;border:1px solid #1a2332;border-radius:8px;padding:10px 12px;color:#e6edf3;font-size:13px;margin-bottom:10px;outline:none;box-sizing:border-box;">
    <input id="newPwd1" type="password" autocomplete="new-password" placeholder="${t('ui.core.newPwd')}" style="width:100%;background:#0a0f1e;border:1px solid #1a2332;border-radius:8px;padding:10px 12px;color:#e6edf3;font-size:13px;margin-bottom:10px;outline:none;box-sizing:border-box;">
    <input id="newPwd2" type="password" placeholder="${t('ui.core.confirmPwd')}" style="width:100%;background:#0a0f1e;border:1px solid #1a2332;border-radius:8px;padding:10px 12px;color:#e6edf3;font-size:13px;margin-bottom:14px;outline:none;box-sizing:border-box;">
    <div id="pwdErr" style="font-size:12px;color:#f85149;margin-bottom:10px;display:none;"></div>
    <div style="display:flex;gap:8px;">
      <button onclick="document.getElementById('changePwdModal').remove()" style="flex:1;background:none;border:1px solid #1a2332;border-radius:8px;padding:10px;color:#8b949e;cursor:pointer;font-size:13px;">${t('common.cancel')}</button>
      <button onclick="doChangePassword()" style="flex:1;background:linear-gradient(135deg,#1a56db,#2563eb);border:none;border-radius:8px;padding:10px;color:#fff;cursor:pointer;font-size:13px;font-weight:600;">${t('authFlow.update')}</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  document.getElementById('curPwd').focus();
}

async function doChangePassword(){
  const p1=document.getElementById('newPwd1').value;
  const p2=document.getElementById('newPwd2').value;
  const cur=document.getElementById('curPwd').value;
  const err=document.getElementById('pwdErr');err.style.display='none';
  if(!cur){err.textContent=t('authFlow.currentPwdRequired');err.style.display='block';return;}
  if(!p1||p1.length<8){err.textContent=t('authFlow.passwordMin6Chars');err.style.display='block';return;}
  if(p1!==p2){err.textContent=t('authFlow.passwordsDoNotMatch');err.style.display='block';return;}
  const btn=document.querySelector('#changePwdModal button:last-child');
  btn.textContent=t('authFlow.updating');btn.disabled=true;
  const{error}=await sb.auth.updateUser({password:p1,current_password:cur});
  if(error){err.textContent=error.message;err.style.display='block';btn.textContent=t('authFlow.update');btn.disabled=false;}
  else{document.getElementById('changePwdModal').remove();alert(t('authFlow.passwordUpdatedSuccess'));}
}

async function doLogout(){
  if(!confirm(t('confirm.signOut')))return;
  history=[];allMsgsHTML='';
  localStorage.removeItem(STORAGE_KEYS.h);localStorage.removeItem(STORAGE_KEYS.m);
  await sb.auth.signOut();
}

function saveRecentChat(label){
  let rc=[];try{rc=JSON.parse(localStorage.getItem(STORAGE_KEYS.rc)||'[]');}catch(e){}
  const now=new Date();
  const today=now.toDateString();
  const historySnapshot=JSON.stringify(history.slice(-30));
  const msgSnapshot=allMsgsHTML;
  const existing=rc.find(r=>r.date===today);
  if(existing){
    existing.time=now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
    existing.label=label||existing.label;
    existing.history=historySnapshot;
    existing.msgs=msgSnapshot;
  } else {
    rc.unshift({date:today,time:now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),label:label||t('authFlow.chat'),history:historySnapshot,msgs:msgSnapshot});
  }
  rc=rc.slice(0,5);
  localStorage.setItem(STORAGE_KEYS.rc,JSON.stringify(rc));
  loadRecentChats();
}

function loadRecentChats(){
  let rc=[];try{rc=JSON.parse(localStorage.getItem(STORAGE_KEYS.rc)||'[]');}catch(e){}
  const el=document.getElementById('recentChats');if(!el)return;
  if(!rc.length){el.innerHTML=`<div data-i18n="empty.noRecentChats" style="padding:4px 10px;font-family:var(--mono);font-size:.65rem;color:#484f58">${t('empty.noRecentChats')}</div>`;return;}
  const today=new Date().toDateString();
  const yesterday=new Date(Date.now()-86400000).toDateString();
  el.innerHTML=rc.map(r=>{
    let lbl=r.date===today?t('authFlow.today')+' '+r.time:r.date===yesterday?t('authFlow.yesterday')+' '+r.time:new Date(r.date).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' '+r.time;
    return`<div class="recent-item" onclick="restoreChat(${rc.indexOf(r)})" title="${r.label||t('authFlow.chat')}"><i class="ti ti-clock"></i><span>${lbl}</span></div>`;
  }).join('');
}

function restoreChat(idx){
  let rc=[];try{rc=JSON.parse(localStorage.getItem(STORAGE_KEYS.rc)||'[]');}catch(e){}
  const chat=rc[idx||0];
  if(chat&&chat.history){
    try{history=JSON.parse(chat.history);}catch(e){history=[];}
    allMsgsHTML=chat.msgs||'';
  }
  const _lastView = (() => { try{ return localStorage.getItem('nes_last_view'); }catch(e){ return null; } })();
  if(_lastView && _lastView !== 'chat'){
    showView(_lastView);
    setTimeout(() => {
      document.querySelectorAll('.nav-item').forEach(el=>{
        const v = el.getAttribute('data-view');
        if(v === _lastView) el.classList.add('active');
        else el.classList.remove('active');
      });
    }, 500);
  } else {
    showView('chat');
  }
}

function bindNav(){
  document.querySelectorAll('.nav-item[data-view]').forEach(item=>{
    const freshItem = item.cloneNode(true);
    item.parentNode.replaceChild(freshItem, item);
    freshItem.addEventListener('click',()=>{
      const v=freshItem.dataset.view;
      document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
      freshItem.classList.add('active');
      showView(v);
      if(window.innerWidth<=900){
        document.getElementById('sidebar').classList.remove('open');
        const overlay=document.getElementById('sidebarOverlay');
        if(overlay){overlay.style.display='none';overlay.style.pointerEvents='none';overlay.style.opacity='0';}
      }
    });
  });
}

function showView(view){
  // Module access enforcement
  if(userClientId && window.clientModules){
    const mods = window.clientModules;
    const TIER_PLANS=['operations','workforce','infrastructure'];
    const blocked = {
      'ceo': !hasTierModule(TIER_PLANS,'ceo_dashboard'),
      'command': mods.nes_command === false && mods.team_chat !== true,
      'intel': !hasTierModule(TIER_PLANS,'intel_feed'),
      'image': mods.image_gen === false,
    };
    if(blocked[view]){
      showToast(t('toast.moduleNotIncluded'));
      return;
    }
  }
  // Always hide sidebar overlay on any view change
  const _ov=document.getElementById('sidebarOverlay');
  if(_ov){_ov.style.display='none';_ov.style.pointerEvents='none';_ov.style.opacity='0';}
  if(window.innerWidth<=900){const _sb=document.getElementById('sidebar');if(_sb)_sb.classList.remove('open');}
  try{ localStorage.setItem('nes_last_view', view); }catch(e){}
  document.querySelectorAll('.nav-item[data-view]').forEach(el=>{
    el.classList.toggle('active', el.getAttribute('data-view') === view);
  });
  currentView=view;
  localStorage.setItem('nesai_view',view);
  if(view!=='ceo')window._ceoRendered=false;
  if(view!=='command'&&window._teamHubVisible)hideTeamHub();
  const clearBtn=document.getElementById('clearBtn');
  if(clearBtn)clearBtn.style.display=['chat','docs','image'].includes(view)?'grid':'none';
  if(['chat','docs','image'].includes(view)){showChatInterface(view);if(view==='image')loadUsageFromServer();}
  else if(view==='ceo'){showCEODashboard();}
  else if(view==='partner_dashboard'){showPartnerDashboard();}
  else if(view==='command'){showCommandCentre();}
  else if(view==='leads'){showLeadsPage();}
  else if(view==='briefcase'){showBriefcasePage();}
  else if(view==='whatsapp'){showWhatsAppPage();}
  else if(view==='clientmgr'){showClientManager();}
  else if(view==='sales'){showSalesPortal();}
  else if(view==='mycredentials'){showMyCredentials();}
  else if(view==='assessment'){showAssessment();}
  else if(view==='analytics'){showAnalytics();}
  else if(view==='adminstatus'){showAdminStatus();}
  else if(view==='apicredits'){showApiCredits();}
  else if(view==='syslogs'){showSysLogs();}
  else if(view==='incidents'){showIncidents();}
  else if(view==='pricing'){showPricing();}
  else if(view==='deen'){showDeen();}
  else if(view==='inbox'){showInbox();}
  else if(view==='team'){showTeam();}
}
