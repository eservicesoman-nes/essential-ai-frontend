// email-inbox.js — extracted from index.html, NES Locale Phase 0
// 22 functions, zero logic changes

function autoFillImapSettings(provider){
  const settings={
    gmail:{imap:'imap.gmail.com',imap_port:'993',smtp:'smtp.gmail.com',smtp_port:'587'},
    outlook:{imap:'outlook.office365.com',imap_port:'993',smtp:'smtp.office365.com',smtp_port:'587'},
    yahoo:{imap:'imap.mail.yahoo.com',imap_port:'993',smtp:'smtp.mail.yahoo.com',smtp_port:'587'},
    cpanel:{imap:'',imap_port:'993',smtp:'',smtp_port:'587'},
    other:{imap:'',imap_port:'993',smtp:'',smtp_port:'587'}
  };
  const s=settings[provider]||settings.other;
  const i=document.getElementById('em_imap');const ip=document.getElementById('em_imap_port');
  const sm=document.getElementById('em_smtp');const sp=document.getElementById('em_smtp_port');
  if(i)i.value=s.imap;if(ip)ip.value=s.imap_port;if(sm)sm.value=s.smtp;if(sp)sp.value=s.smtp_port;
}

async function connectEmailAccount(){
  const clientId=window._activeClientId;
  if(!clientId){showToast(t('toast.selectClientFirst'));return;}
  const address=document.getElementById('em_address')?.value.trim();
  const password=document.getElementById('em_password')?.value.trim();
  const provider=document.getElementById('em_provider')?.value;
  const label=document.getElementById('em_label')?.value.trim();
  const imap_server=document.getElementById('em_imap')?.value.trim();
  const imap_port=parseInt(document.getElementById('em_imap_port')?.value)||993;
  const smtp_server=document.getElementById('em_smtp')?.value.trim();
  const smtp_port=parseInt(document.getElementById('em_smtp_port')?.value)||587;
  if(!address||!password){showToast(t('toast.emailPasswordRequired'));return;}
  const status=document.getElementById('em_status');
  if(status){status.style.color='#d29922';status.textContent=t('ui.mail.testing');}
  try{
    const res=await fetch(API_URL+'/api/email/connect',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
      body:JSON.stringify({client_id:clientId,email_address:address,app_password:password,provider,label:label||address,imap_server,imap_port,smtp_server,smtp_port})
    });
    const data=await res.json();
    if(!res.ok)throw new Error(data.error||t('ui.mail.connFailed'));
    if(status){status.style.color='#3fb950';status.textContent=t('ui.mail.connected');}
    showToast(t('toast.emailAccountConnected'));
    loadEmailAccounts(clientId);
    document.getElementById('em_address').value='';
    document.getElementById('em_password').value='';
    document.getElementById('em_label').value='';
  }catch(e){
    if(status){status.style.color='#f85149';status.textContent=t('popup.error')+': '+e.message;}
  }
}

async function loadEmailAccounts(clientId){
  const el=document.getElementById('cm-email-accounts');
  if(!el)return;
  try{
    const res=await fetch(API_URL+'/api/email/accounts/'+clientId,{headers:{'Authorization':'Bearer '+session.access_token}});
    const data=await res.json();
    const accounts=data.accounts||[];
    const colors=['#409cff','#3fb950','#7f77dd','#d29922','#f85149'];
    if(accounts.length===0){
      el.innerHTML=`<div style="color:var(--muted);font-family:var(--mono);font-size:.75rem;">${t('empty.noEmailAccounts')}</div>`;
      return;
    }
    el.innerHTML=accounts.map((a,i)=>`
      <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">
        <div style="width:8px;height:8px;border-radius:50%;background:${colors[i%5]};flex-shrink:0;"></div>
        <div style="flex:1;">
          <div style="font-size:.78rem;font-weight:600;color:var(--text);">${a.label||a.email_address}</div>
          <div style="font-size:.65rem;color:var(--muted);font-family:var(--mono);">${a.email_address} · ${a.provider} · ${a.is_active?t('ui.mail.active'):t('ui.mail.inactive')}</div>
        </div>
        <button onclick="resaveEmailPassword('${a.id}','${a.email_address}','${clientId}')" style="background:none;border:1px solid #1a3a2a;border-radius:6px;padding:3px 8px;color:#3fb950;cursor:pointer;font-size:.65rem;margin-inline-end:4px;"><i class="ti ti-key"></i> ${t('ui.mail.reauth')}</button>
        <button onclick="deleteEmailAccount('${a.id}','${clientId}')" style="background:none;border:1px solid #2d0e0e;border-radius:6px;padding:3px 8px;color:#f85149;cursor:pointer;font-size:.65rem;"><i class="ti ti-trash"></i></button>
      </div>`).join('');
  }catch(e){if(el)el.innerHTML='<div style="color:#f85149;font-size:.72rem;">'+t('ui.mail.accountsLoadFailed')+'</div>';}
}

async function deleteEmailAccount(id, clientId){
  if(!confirm(t('confirm.removeEmailAccount')))return;
  try{
    const r=await fetch(API_URL+'/api/email/account/'+id,{method:'DELETE',headers:{'Authorization':'Bearer '+session.access_token}});
    if(!r.ok) throw new Error(t('ui.shared.deleteFailed'));
    showToast(t('toast.accountRemoved'));
    const cid = clientId || window._activeClientId || window._inboxClientId;
    if(cid) loadEmailAccounts(cid);
  }catch(e){showToast(t('popup.error')+': '+e.message);}
}

async function resaveEmailPassword(id, email, clientId){
  const pwd = prompt(t('ui.mail.reenterPwd').replace('{email}',()=>email));
  if(!pwd) return;
  try{
    const r=await fetch(API_URL+'/api/email/account/'+id+'/reauth',{method:'POST',headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:pwd})});
    if(!r.ok) throw new Error(t('ui.mail.pwdUpdateFailed'));
    showToast(t('toast.passwordUpdatedReconnecting'));
    const cid = clientId || window._activeClientId || window._inboxClientId;
    if(cid) loadEmailAccounts(cid);
  }catch(e){showToast(t('popup.error')+': '+e.message);}
}

async function showInbox(){
  const mc=document.getElementById('mainContent');
  mc.style.overflow='hidden';
  let clientId = userClientId;
  if(!clientId){
    try{
      const {data} = await sb.from('clients').select('id,name').order('name');
      window._clients = data || [];
    }catch(e){}
    if(window._clients && window._clients.length){
      try{
        const {data:accs} = await sb.from('email_accounts').select('client_id').eq('is_active',true).limit(1);
        if(accs && accs.length){
          clientId = accs[0].client_id;
        } else {
          const nesClient = window._clients.find(c => c.name && (c.name.toLowerCase().includes('essential')||c.name.toLowerCase().includes('nes')));
          clientId = nesClient?.id || window._clients[0]?.id;
        }
      }catch(e){
        const nesClient = window._clients.find(c => c.name && (c.name.toLowerCase().includes('essential')||c.name.toLowerCase().includes('nes')));
        clientId = nesClient?.id || window._clients[0]?.id;
      }
    }
  }
  window._inboxClientId = clientId;
  // Store account count for after mc.innerHTML is set
  let _inboxAccountText = t('common.loading');
  try {
    const {data:existingAccs} = await sb.from('email_accounts').select('id').eq('client_id', clientId).eq('is_active',true);
    const used = existingAccs?.length || 0;
    window._inboxSavedAccounts = used;
    _inboxAccountText = (used===1?t('ui.mail.accountConnectedOne'):t('ui.mail.accountsConnected')).replace('{n}',used);
  } catch(e) {}
  mc.innerHTML=`
    <div style="padding-block:11px;padding-inline-end:var(--header-clearance);padding-inline-start:60px;border-bottom:1px solid var(--border);flex-shrink:0;display:flex;align-items:center;justify-content:space-between;">
      <div>
        <div style="font-family:var(--mono);font-size:.8rem;color:var(--nes-blue);font-weight:800;display:flex;align-items:center;gap:6px;"><i class="ti ti-mail"></i>${t('inbox.title')}</div>
        <div style="font-family:var(--mono);font-size:.65rem;color:var(--muted);">${t('inbox.unifiedEmailPrefix')}<span id="emailAccountLimit" style="color:#409cff;">${_inboxAccountText}</span></div>
      </div>

    </div>

    <div style="padding:8px 12px;border-bottom:1px solid var(--border);display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;" id="acctFilters">
      <button onclick="filterInbox('all',this)" style="font-size:.65rem;padding:3px 10px;border-radius:20px;border:none;background:var(--nes-blue);color:#fff;cursor:pointer;white-space:nowrap;">${t('leads.tabAll')}</button>
    </div>
    <div style="display:grid;grid-template-columns:280px 1fr;flex:1;overflow:hidden;height:calc(100% - 48px);" id="inboxGrid" class="inbox-grid-wrap">
      <div style="border-inline-end:1px solid var(--border);display:flex;flex-direction:column;overflow:hidden;background:var(--surface);">
        <div style="overflow-y:auto;flex:1;" id="emailList">
          <div style="padding:20px;text-align:center;color:var(--muted);font-family:var(--mono);font-size:.75rem;">${t('loading.emails')}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;overflow:hidden;" id="emailPanel">
        <div style="display:flex;align-items:center;justify-content:center;flex:1;flex-direction:column;gap:8px;color:var(--muted);">
          <i class="ti ti-mail" style="font-size:2rem;opacity:.3;"></i>
          <div style="font-family:var(--mono);font-size:.75rem;">${t('welcomeUi.selectEmailToRead')}</div>
        </div>
      </div>
    </div>`;
  if(clientId) await loadInboxEmails(clientId);
}

async function loadInboxEmails(clientId){
  try{
    const res=await fetch(API_URL+'/api/email/inbox/'+clientId,{headers:{'Authorization':'Bearer '+session.access_token}});
    const data=await res.json();
    const emails=data.emails||[];
    window._inboxHasMore=data.has_more||null;window._inboxOffset=20;window._inboxFilter='all';
    const el=document.getElementById('emailList');
    if(!el)return;
    const colors=['#409cff','#3fb950','#7f77dd','#d29922','#f85149'];
    const accounts=[...new Set(emails.map(e=>e.account_email))];
    let accountLabels = {};
    try{
      const {data:accsData} = await sb.from('email_accounts').select('id,email_address,label,is_active').eq('client_id', window._inboxClientId||clientId);
      window._inboxAccountObjects = accsData||[];
      (accsData||[]).forEach(a => {
        accountLabels[a.email_address] = a.label||a.email_address;
        if(a.is_active!==false && !accounts.includes(a.email_address)) accounts.push(a.email_address);
      });
    }catch(e){}
    window._accountLabels = accountLabels;

    window._inboxEmails=emails;
    window._inboxAccounts=accounts;
    window._inboxColors=colors;

    // Fetch read status from Supabase and apply BEFORE rendering
    try {
      const rsRes = await fetch(API_URL + '/api/email/read-status/' + clientId + '?t=' + Date.now(), {
        headers: { 'Authorization': 'Bearer ' + session.access_token }
      });
      const rsData = await rsRes.json();
      if (rsData.read && rsData.read.length > 0) {
        rsData.read.forEach(function(r) {
          const match = emails.find(function(e) {
            return e.account_email === r.account_email && String(e.uid) === String(r.email_uid);
          });
          if (match) match.is_read = true;
        });
      }
    } catch(e) { /* non-critical */ }

    // Render AFTER read status applied
    renderEmailList(emails);
    // Also rebuild badges with correct read counts
    const filters2 = document.getElementById('acctFilters');
    if(filters2) {
      const updatedAccounts = window._inboxAccounts||[...new Set(emails.map(function(e){return e.account_email;}))];
      filters2.innerHTML = `<button onclick="showComposeModal()" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:none;background:linear-gradient(135deg,#1a56db,#2563eb);color:#fff;cursor:pointer;white-space:nowrap;flex-shrink:0;"><i class="ti ti-pencil" style="font-size:11px;"></i> ${t('inbox.compose')}</button>`
        + '<button onclick="filterInbox(\'all\',this)" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:none;background:var(--nes-blue);color:#fff;cursor:pointer;white-space:nowrap;flex-shrink:0;"><i class="ti ti-inbox" style="font-size:11px;"></i> '+t('leads.tabAll')+'</button>'
        + updatedAccounts.map(function(a,i){
            const label = (window._accountLabels&&window._accountLabels[a])||a.split('@')[0];
            const clr = (window._inboxColors||['#409cff'])[i%5]||'#409cff';
            const unread = emails.filter(function(e){return e.account_email===a&&!e.is_read;}).length;
            const badge = unread>0 ? '<span style="background:'+clr+';color:#fff;border-radius:10px;padding:1px 5px;font-size:.55rem;font-weight:700;margin-inline-start:3px;">'+unread+'</span>' : '';
            return '<button onclick="filterInbox(' + "'" + a + "'" + ',this)" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:0.5px solid var(--border);background:var(--surface);color:var(--muted);cursor:pointer;white-space:nowrap;flex-shrink:0;"><span style="display:inline-block;width:8px;height:14px;border-radius:8px 0 0 8px;border:2px solid '+clr+';border-right:none;margin-right:4px;flex-shrink:0;"></span>'+label+badge+'</button>';
          }).join('');
    }
  }catch(e){
    const el=document.getElementById('emailList');
    if(el)el.innerHTML='<div style="padding:20px;text-align:center;color:#f85149;font-family:var(--mono);font-size:.75rem;">'+t('ui.mail.emailsLoadFailed')+'</div>';
  }
}

function renderEmailList(emails){
  const el=document.getElementById('emailList');
  if(!el)return;
  window._renderedEmails=emails;
  const colors=window._inboxColors||['#409cff','#3fb950','#7f77dd','#d29922','#f85149'];
  const accounts=window._inboxAccounts||[];
  if(emails.length===0){el.innerHTML='<div style="padding:20px;text-align:center;color:var(--muted);font-family:var(--mono);font-size:.75rem;">'+t('ui.mail.noEmails')+'</div>';return;}
  el.innerHTML=emails.map((e,i)=>{
    const acctIdx=accounts.indexOf(e.account_email);
    const color=colors[acctIdx%5]||'#409cff';
    const date=e.received_at?new Date(e.received_at).toLocaleDateString(getDateLocale('en-GB'),{day:'numeric',month:'short'}):'';
    return`<div onclick="showEmail(${i})" style="padding:12px;border-bottom:1px solid rgba(26,35,50,.5);cursor:pointer;border-inline-start:3px solid ${color};-webkit-tap-highlight-color:transparent;${!e.is_read?'background:rgba(64,156,255,0.05);':''}" class="email-row-${i}">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;">
        <div style="font-size:.75rem;font-weight:${e.is_read?'400':'600'};color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">${e.from_name||e.from_address||t('ui.mail.unknown')}</div>
        <div style="font-size:.6rem;color:var(--muted);margin-inline-start:8px;flex-shrink:0;">${date}</div>
        ${!e.is_read?'<div style="width:6px;height:6px;border-radius:50%;background:'+color+';margin-inline-start:6px;flex-shrink:0;"></div>':''}
      </div>
      <div style="font-size:.72rem;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:2px;">${e.subject||t('ui.mail.noSubject')}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div style="font-size:.65rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${(window._accountLabels&&window._accountLabels[e.account_email])||e.account_label||e.account_email.split("@")[0]}</div>
        <button onclick="event.stopPropagation();deleteEmail(${i})" style="background:none;border:none;color:var(--muted);cursor:pointer;padding:2px 4px;font-size:.65rem;flex-shrink:0;" title="${t('common.delete')}"><i class="ti ti-trash"></i></button>
      </div>
    </div>`;
  }).join('')+_loadOlderBtn();
}

// "Load older" button: only when the server reported more mail for the account(s) being shown.
function _loadOlderBtn(){
  const hm=window._inboxHasMore;if(!hm)return '';
  const f=window._inboxFilter||'all';
  const more=f==='all'?Object.keys(hm).some(function(k){return hm[k];}):!!hm[f];
  if(!more)return '';
  return '<div style="padding:12px;text-align:center;"><button id="loadOlderBtn" onclick="loadOlderEmails()" style="padding:7px 16px;border-radius:8px;border:0.5px solid var(--border);background:var(--surface);color:var(--nes-blue);cursor:pointer;font-size:.7rem;font-family:var(--mono);">'+t('ui.mail.loadOlder')+'</button></div>';
}

async function loadOlderEmails(){
  const cid=window._inboxClientId||window._clientId;
  const btn=document.getElementById('loadOlderBtn');
  if(btn){btn.disabled=true;btn.textContent=t('ui.mail.loadingOlder');}
  try{
    const off=window._inboxOffset||20;
    const res=await fetch(API_URL+'/api/email/inbox/'+cid+'?offset='+off,{headers:{'Authorization':'Bearer '+session.access_token}});
    if(!res.ok)throw new Error('http '+res.status);
    const data=await res.json();
    const have=new Set((window._inboxEmails||[]).map(function(e){return e.account_email+'|'+e.uid;}));
    const add=(data.emails||[]).filter(function(e){return !have.has(e.account_email+'|'+e.uid);});
    window._inboxEmails=(window._inboxEmails||[]).concat(add).sort(function(a,b){return new Date(b.received_at)-new Date(a.received_at);});
    window._inboxHasMore=data.has_more||null;
    window._inboxOffset=off+20;
    const f=window._inboxFilter||'all';
    const list=f==='all'?window._inboxEmails:window._inboxEmails.filter(function(e){return e.account_email===f;});
    renderEmailList(list);
  }catch(e){
    if(btn){btn.disabled=false;btn.textContent=t('ui.mail.loadOlder');}
    showToast(t('ui.mail.loadOlderFailed'));
  }
}

async function deleteEmail(idx) {
  const emails = window._renderedEmails || window._inboxEmails || [];
  const e = emails[idx];
  if (!e) return;
  if (!confirm(t('confirm.deleteEmailFromInbox'))) return;
  window._inboxEmails = (window._inboxEmails||[]).filter(function(_,i){return i!==idx;});
  window._renderedEmails = (window._renderedEmails||[]).filter(function(_,i){return i!==idx;});
  renderEmailList(window._renderedEmails);
  showToast(t('toast.emailRemovedFromView'));
}

function _mailFullScreen(id, titleHtml, fieldsHtml, bodyId, bodyPh, sendFn){
  const old = document.getElementById(id); if (old) old.remove();
  const ov = document.createElement('div');
  ov.id = id;
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg);display:flex;flex-direction:column;';
  const fld = 'width:100%;padding:10px 16px;border:none;border-bottom:1px solid var(--border);background:transparent;color:var(--text);font-size:.85rem;outline:none;box-sizing:border-box;';
  ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--border);background:var(--card);">'
    + '<div style="font-size:.95rem;font-weight:700;color:var(--nes-blue);">' + titleHtml + '</div>'
    + '<button aria-label="' + t('common.cancel') + '" onclick="document.getElementById(\'' + id + '\').remove()" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:1.3rem;line-height:1;">&#x2715;</button></div>'
    + '<div style="display:flex;flex-direction:column;flex:1;min-height:0;max-width:960px;width:100%;margin:0 auto;">'
    + fieldsHtml.split('__FLD__').join(fld)
    + '<textarea id="' + bodyId + '" placeholder="' + bodyPh + '" style="flex:1;min-height:200px;width:100%;padding:16px;border:none;background:transparent;color:var(--text);font-size:.95rem;line-height:1.6;resize:none;outline:none;font-family:var(--ui);box-sizing:border-box;"></textarea>'
    + '<div id="' + id + '-extra"></div></div>'
    + '<div style="display:flex;gap:10px;align-items:center;padding:12px 16px;border-top:1px solid var(--border);background:var(--card);">'
    + '<button onclick="' + sendFn + '()" style="padding:9px 26px;border-radius:20px;border:none;background:linear-gradient(135deg,#1a56db,#2563eb);color:#fff;cursor:pointer;font-size:.85rem;font-weight:600;display:flex;align-items:center;gap:6px;"><i class="ti ti-send"></i> ' + t('ui.mail.send') + '</button>'
    + '<button onclick="document.getElementById(\'' + id + '\').remove()" style="padding:9px 18px;border-radius:20px;border:1px solid var(--border);background:none;color:var(--muted);cursor:pointer;font-size:.85rem;">' + t('common.cancel') + '</button></div>';
  document.body.appendChild(ov);
  ov.addEventListener('keydown', function(e){
    if (e.key === 'Escape') ov.remove();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); window[sendFn](); }
  });
  return ov;
}

function showComposeModal() {
  const accounts = window._inboxAccounts || [];
  const labels = window._accountLabels || {};
  let optionsHtml = '';
  accounts.forEach(function(a){ optionsHtml += '<option value="'+a+'">'+(labels[a]||a)+'</option>'; });
  const fields = '<select id="composeFrom" style="__FLD__cursor:pointer;">' + optionsHtml + '</select>'
    + '<input id="composeTo" placeholder="'+t('ui.mail.toPlaceholder')+'" style="__FLD__">'
    + '<input id="composeSubject" placeholder="'+t('ui.mail.subject')+'" style="__FLD__font-weight:600;">';
  _mailFullScreen('compose-modal', '<i class="ti ti-pencil"></i> '+t('ui.mail.newEmail'), fields, 'composeBody', t('ui.mail.writeMessage'), 'sendComposedEmail');
  setTimeout(function(){ const el=document.getElementById('composeTo'); if(el)el.focus(); }, 100);
}

function showReplyModal() {
  const e = window._currentEmail; if (!e) return;
  const accounts = window._inboxAccounts || [];
  const labels = window._accountLabels || {};
  const opts = accounts.map(function(a){ return '<option value="'+a+'"'+(a===e.account_email?' selected':'')+'>'+(labels[a]||a.split('@')[0])+'</option>'; }).join('');
  const esc = function(x){ return String(x||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
  const subj = 'Re: ' + (e.subject||'').replace(/^re:\s*/i,'');
  const fields = '<select id="replyFrom" aria-label="'+t('ui.mail.replyFrom')+'" style="__FLD__cursor:pointer;">' + opts + '</select>'
    + '<input value="'+esc(e.from_name ? e.from_name+' <'+e.from_address+'>' : e.from_address)+'" readonly aria-label="'+t('ui.mail.to')+'" style="__FLD__color:var(--muted);">'
    + '<input value="'+esc(subj)+'" readonly style="__FLD__font-weight:600;color:var(--muted);">';
  const ov = _mailFullScreen('reply-modal', '<i class="ti ti-arrow-back-up"></i> '+t('ui.mail.reply'), fields, 'replyBody', t('ui.mail.writeReply'), 'sendReplyFromModal');
  const orig = document.getElementById('emailBodyPanel');
  const txt = orig ? (orig.innerText||'').trim().slice(0, 4000) : '';
  const extra = document.getElementById('reply-modal-extra');
  if (extra && txt) extra.innerHTML = '<details style="padding:8px 16px;border-top:1px solid var(--border);color:var(--muted);font-size:.78rem;max-height:30vh;overflow:auto;"><summary style="cursor:pointer;">'+esc(e.from_name||e.from_address)+'</summary><div style="white-space:pre-wrap;margin-top:8px;line-height:1.5;">'+esc(txt)+'</div></details>';
  setTimeout(function(){ const el=document.getElementById('replyBody'); if(el)el.focus(); }, 100);
}

function sendReplyFromModal() {
  const e = window._currentEmail; if (!e) return;
  sendReply(e.from_address, (e.subject||'').replace(/^re:\s*/i,''));
}

async function sendComposedEmail() {
  const fromEmail = document.getElementById('composeFrom') ? document.getElementById('composeFrom').value : '';
  const to = document.getElementById('composeTo') ? document.getElementById('composeTo').value.trim() : '';
  const subject = document.getElementById('composeSubject') ? document.getElementById('composeSubject').value.trim() : '';
  const body = document.getElementById('composeBody') ? document.getElementById('composeBody').value.trim() : '';
  if (!to || !subject || !body) { showToast(t('toast.fillAllFields')); return; }
  const accountObjs = window._inboxAccountObjects || [];
  const account = accountObjs.find(function(a){ return a.email_address===fromEmail; });
  if (!account) { showToast(t('toast.accountNotFound')); return; }
  try {
    const r = await fetch(API_URL + '/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify({ account_id: account.id, to: to, subject: subject, body: body })
    });
    if (!r.ok) throw new Error(t('popup.failedToSend'));
    const m = document.getElementById('compose-modal');
    if(m) m.remove();
    showToast(t('toast.emailSentSuccessfully'));
  } catch(e) {
    showToast(t('popup.failedToSend')+': ' + e.message);
  }
}

function filterInbox(acct,btn){
  document.querySelectorAll('#acctFilters button').forEach(b=>{
    b.style.background='var(--surface)';b.style.color='var(--muted)';b.style.border='0.5px solid var(--border)';
  });
  btn.style.background='var(--nes-blue)';btn.style.color='#fff';btn.style.border='none';
  window._inboxFilter=acct;
  const emails=window._inboxEmails||[];
  const filtered=acct==='all'?emails:emails.filter(e=>e.account_email===acct);
  renderEmailList(filtered);
  const el=document.getElementById('emailList');
  if(el) el.scrollTop=0;
  if(window.innerWidth <= 700) {
    const grid = document.getElementById('inboxGrid');
    if(grid) {
      const listCol = grid.querySelector('div:first-child');
      const readCol = document.getElementById('emailPanel');
      if(listCol) listCol.style.display = 'flex';
      if(readCol) readCol.style.display = 'none';
    }
  }
}

async function fetchEmailBody(accountId, uid){
  try{
    const res = await fetch(API_URL+'/api/email/body/'+accountId+'/'+uid, {headers:{'Authorization':'Bearer '+session.access_token}});
    const data = await res.json();
    return { body: data.body || '', isHtml: !!data.isHtml };
  }catch(e){ return { body: '', isHtml: false }; }
}

function showEmail(idx){
  const emails=window._renderedEmails||window._inboxEmails||[];
  const e=emails[idx];if(!e)return;
  const accounts=window._inboxAccounts||[];
  const colors=window._inboxColors||['#409cff'];
  const acctIdx=accounts.indexOf(e.account_email);
  const color=colors[acctIdx%5]||'#409cff';
  const panel=document.getElementById('emailPanel');
  if(!panel)return;
  window._currentEmail = e;
  if (!e.is_read) {
    e.is_read = true;
    // Update in master array
    if(window._inboxEmails) {
      const orig = window._inboxEmails.find(function(m){return m.uid===e.uid&&m.account_email===e.account_email;});
      if(orig) orig.is_read=true;
    }
    // Update in rendered array
    if(window._renderedEmails) {
      const orig2 = window._renderedEmails.find(function(m){return m.uid===e.uid&&m.account_email===e.account_email;});
      if(orig2) orig2.is_read=true;
    }
    // Save read status to backend
    fetch(API_URL + '/api/email/mark-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify({ account_email: e.account_email, email_uid: String(e.uid) })
    }).catch(function(){});
    // Re-render list and rebuild badges
    renderEmailList(window._renderedEmails||window._inboxEmails||[]);
    // Rebuild account tab badges
    const accounts = window._inboxAccounts||[];
    const colors = window._inboxColors||['#409cff'];
    const labels = window._accountLabels||{};
    const allEmails = window._inboxEmails||[];
    const filters = document.getElementById('acctFilters');
    if(filters) {
      const activeBtn = filters.querySelector('button[style*="var(--nes-blue)"]');
      const activeAcct = activeBtn ? activeBtn.getAttribute('data-acct') : 'all';
      filters.innerHTML = `<button onclick="showComposeModal()" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:none;background:linear-gradient(135deg,#1a56db,#2563eb);color:#fff;cursor:pointer;white-space:nowrap;flex-shrink:0;"><i class="ti ti-pencil" style="font-size:11px;"></i> ${t('inbox.compose')}</button>`
        + '<button onclick="filterInbox(\'all\',this)" data-acct="all" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:none;background:var(--nes-blue);color:#fff;cursor:pointer;white-space:nowrap;flex-shrink:0;"><i class=\"ti ti-inbox\" style=\"font-size:11px;\"></i> '+t('leads.tabAll')+'</button>'
        + accounts.map(function(a,i){
            const label = labels[a]||a.split('@')[0];
            const unread = allEmails.filter(function(m){return m.account_email===a&&!m.is_read;}).length;
            const badge = unread>0 ? '<span style=\"background:'+colors[i%5]+';color:#fff;border-radius:10px;padding:1px 5px;font-size:.55rem;font-weight:700;margin-inline-start:3px;\">'+unread+'</span>' : '';
            return '<button onclick="filterInbox(' + "'" + a + "'" + ',this)" data-acct="'+a+'" style="display:flex;align-items:center;gap:5px;font-size:.65rem;padding:4px 10px;border-radius:6px;border:0.5px solid var(--border);background:var(--surface);color:var(--muted);cursor:pointer;white-space:nowrap;flex-shrink:0;"><span style="display:inline-block;width:8px;height:14px;border-radius:8px 0 0 8px;border:2px solid '+colors[i%5]+';border-right:none;margin-right:4px;flex-shrink:0;"></span>'+label+badge+'</button>';
          }).join('');
    }
  }
  if(window.innerWidth <= 700) {
    const grid = document.getElementById('inboxGrid');
    if(grid) {
      const listCol = grid.querySelector('div:first-child');
      const readCol = document.getElementById('emailPanel');
      if(listCol) listCol.style.display = 'none';
      if(readCol) { readCol.style.display = 'flex'; readCol.style.flexDirection = 'column'; }
    }
  }
  const _mob = window.innerWidth <= 700;
  if(_mob && typeof nesPushBack==='function') nesPushBack('email');
  panel.innerHTML=`
    <div style="padding:14px 18px;border-bottom:1px solid var(--border);">
      ${_mob?`<button type="button" onclick="closeEmailMobile()" style="display:inline-flex;align-items:center;gap:6px;background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:6px 12px;font-size:.78rem;cursor:pointer;margin-bottom:10px;"><i class="ti ti-arrow-left"></i> ${t('ui.mail.backToInbox','Back to inbox')}</button>`:''}
      <div style="font-size:.9rem;font-weight:600;color:var(--text);margin-bottom:6px;">${e.subject||t('ui.mail.noSubject')}</div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="font-size:.65rem;padding:2px 8px;border-radius:12px;color:#fff;background:${color};">${e.account_email}</span>
        <span style="font-size:.72rem;color:var(--muted);">${t('ui.mail.from')} ${e.from_name?e.from_name+' &lt;'+e.from_address+'&gt;':e.from_address}</span>
        <span style="font-size:.65rem;color:var(--muted);margin-inline-start:auto;">${e.received_at?new Date(e.received_at).toLocaleString(getDateLocale('en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}</span>
      </div>
    </div>
    <div style="flex:1;padding:18px;overflow-y:auto;font-size:.82rem;color:var(--text);line-height:1.7;" id="emailBodyPanel">
      <div style="color:var(--muted);font-family:var(--mono);font-size:.72rem;text-align:center;padding:20px;"><i class="ti ti-loader-2 ti-spin"></i> ${t('common.loading')}</div>
    </div>
    <div style="border-top:1px solid var(--border);padding:12px 18px;display:flex;align-items:center;justify-content:space-between;">
      <button onclick="showReplyModal()" style="background:var(--nes-btn-grad);border:none;color:#fff;font-size:.78rem;padding:8px 20px;border-radius:20px;cursor:pointer;display:flex;align-items:center;gap:6px;"><i class="ti ti-arrow-back-up"></i> ${t('ui.mail.reply')}</button>
      <span style="font-size:.65rem;color:var(--muted);">${t('ui.mail.encrypted')}</span>
    </div>`;
}

async function sendReply(to, originalSubject){
  const fromAccount=document.getElementById('replyFrom')?.value;
  const body=document.getElementById('replyBody')?.value.trim();
  if(!body){showToast(t('toast.writeReplyFirst'));return;}
  let clientId = userClientId;
  if(!clientId && window._clients && window._clients.length){
    const nesClient = window._clients.find(c => c.name && c.name.toLowerCase().includes('essential'));
    clientId = nesClient?.id || window._clients[0]?.id;
  }
  if(!clientId||!fromAccount)return;
  try{
    const {data:accounts}=await sb.from('email_accounts').select('id').eq('client_id',clientId).eq('email_address',fromAccount).single();
    if(!accounts)throw new Error(t('toast.accountNotFound'));
    const res=await fetch(API_URL+'/api/email/send',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},
      body:JSON.stringify({account_id:accounts.id,to,subject:'Re: '+originalSubject,body})
    });
    if(!res.ok){const e=await res.json();throw new Error(e.error||t('popup.failedToSend'));}
    showToast(t('toast.replySent'));
    const rm=document.getElementById('reply-modal'); if(rm) rm.remove();
  }catch(e){showToast(t('popup.error')+': '+e.message);}
}

function addEmailForm(){
  const clientId = window._activeClientId;
  const planLimits = {presence:3, operations:5, workforce:10, infrastructure:20};
  const client = (window._clients||[]).find(c=>c.id===clientId);
  const plan = (client?.plan||'presence').toLowerCase();
  const limit = planLimits[plan]||2;
  const existing = document.querySelectorAll('.em-extra-form').length + 1 + (window._inboxSavedAccounts||0);
  if(existing >= limit){
    const btn = document.getElementById('em_add_btn');
    if(btn) btn.style.display='none';
    const lim = document.getElementById('em_plan_limit');
    if(lim) lim.textContent=t('ui.mail.planLimit').replace('{n}',limit+'/'+limit).replace('{plan}',plan);
    return;
  }
  const container = document.getElementById('em_extra_forms');
  if(!container) return;
  const idx = Date.now();
  const div = document.createElement('div');
  div.className='em-extra-form';
  div.style.cssText='background:var(--card2);border:1px solid var(--border);border-radius:8px;padding:12px;margin-top:8px;';
  div.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <div style="font-family:var(--mono);font-size:.68rem;color:var(--nes-blue);font-weight:700;">${t('ui.mail.account')} ${existing+1}</div>
      <button onclick="this.closest('.em-extra-form').remove();updateAddBtn();" style="background:none;border:none;color:#f85149;cursor:pointer;font-size:.72rem;"><i class="ti ti-x"></i> ${t('team.remove')}</button>
    </div>
    <div class="creds-grid">
      <div class="cred-field"><div class="cf-lbl">${t('auth.emailAddress')}</div><input class="cf-input" type="email" id="em_address_${idx}" placeholder="email@company.com"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.appPassword')}</div><input class="cf-input" type="password" id="em_password_${idx}" placeholder="${t('ui.mail.appPasswordPh')}"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.provider')}</div>
        <select class="cf-input" id="em_provider_${idx}" onchange="autoFillImapSettings2(this.value,'${idx}')">
          <option value="gmail">Gmail</option>
          <option value="outlook">Outlook</option>
          <option value="yahoo">Yahoo</option>
          <option value="cpanel">cPanel</option>
          <option value="other">${t('ui.country.Other')}</option>
        </select>
      </div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.label')}</div><input class="cf-input" type="text" id="em_label_${idx}" placeholder="${t('ui.mail.labelPh')}"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.imapServer')}</div><input class="cf-input" type="text" id="em_imap_${idx}" value="imap.gmail.com"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.imapPort')}</div><input class="cf-input" type="number" id="em_imap_port_${idx}" value="993"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.smtpServer')}</div><input class="cf-input" type="text" id="em_smtp_${idx}" value="smtp.gmail.com"></div>
      <div class="cred-field"><div class="cf-lbl">${t('ui.mail.smtpPort')}</div><input class="cf-input" type="number" id="em_smtp_port_${idx}" value="587"></div>
    </div>
    <button onclick="connectEmailAccountExtra('${idx}')" style="background:var(--nes-btn-grad);border:none;border-radius:7px;padding:7px 16px;color:#fff;font-size:.72rem;font-weight:700;cursor:pointer;margin-top:8px;width:100%;"><i class="ti ti-plug"></i> ${t('ui.mail.testConnect')}</button>
    <div id="em_status_${idx}" style="font-family:var(--mono);font-size:.7rem;margin-top:6px;min-height:16px;"></div>
  `;
  container.appendChild(div);
  updateAddBtn();
}

function updateAddBtn(){
  const clientId = window._activeClientId;
  const planLimits = {presence:3, operations:5, workforce:10, infrastructure:20};
  const client = (window._clients||[]).find(c=>c.id===clientId);
  const plan = (client?.plan||'presence').toLowerCase();
  const limit = planLimits[plan]||2;
  const existing = document.querySelectorAll('.em-extra-form').length + 1 + (window._inboxSavedAccounts||0);
  const btn = document.getElementById('em_add_btn');
  const lim = document.getElementById('em_plan_limit');
  if(existing >= limit){
    if(btn) btn.style.display='none';
    if(lim) lim.textContent=t('ui.mail.planLimit').replace('{n}',limit+'/'+limit).replace('{plan}',plan);
  } else {
    if(btn) btn.style.display='flex';
    if(lim) lim.textContent='';
  }
}

function autoFillImapSettings2(provider, idx){
  const s={gmail:{imap:'imap.gmail.com',smtp:'smtp.gmail.com'},outlook:{imap:'outlook.office365.com',smtp:'smtp.office365.com'},yahoo:{imap:'imap.mail.yahoo.com',smtp:'smtp.mail.yahoo.com'},cpanel:{imap:'',smtp:''},other:{imap:'',smtp:''}};
  const p=s[provider]||s.other;
  const i=document.getElementById('em_imap_'+idx);const sm=document.getElementById('em_smtp_'+idx);
  if(i)i.value=p.imap;if(sm)sm.value=p.smtp;
}

async function connectEmailAccountExtra(idx){
  const clientId=window._activeClientId;
  if(!clientId){showToast(t('toast.selectClientFirst'));return;}
  const address=document.getElementById('em_address_'+idx)?.value.trim();
  const password=document.getElementById('em_password_'+idx)?.value.trim();
  const provider=document.getElementById('em_provider_'+idx)?.value;
  const label=document.getElementById('em_label_'+idx)?.value.trim();
  const imap_server=document.getElementById('em_imap_'+idx)?.value.trim();
  const imap_port=parseInt(document.getElementById('em_imap_port_'+idx)?.value)||993;
  const smtp_server=document.getElementById('em_smtp_'+idx)?.value.trim();
  const smtp_port=parseInt(document.getElementById('em_smtp_port_'+idx)?.value)||587;
  if(!address||!password){showToast(t('toast.emailPasswordRequired'));return;}
  const status=document.getElementById('em_status_'+idx);
  if(status){status.style.color='#d29922';status.textContent=t('ui.mail.testing');}
  try{
    const res=await fetch(API_URL+'/api/email/connect',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({client_id:clientId,email_address:address,app_password:password,provider,label:label||address,imap_server,imap_port,smtp_server,smtp_port})});
    const data=await res.json();
    if(!res.ok)throw new Error(data.error||t('ui.mail.connFailed'));
    if(status){status.style.color='#3fb950';status.textContent=t('ui.mail.connected');}
    showToast(t('toast.emailAccountConnected'));
    loadEmailAccounts(clientId);
  }catch(e){if(status){status.style.color='#f85149';status.textContent=t('popup.error')+': '+e.message;}}
}

function toggleInboxPanel(panel){
  const grid = document.getElementById('inboxGrid');
  if(!grid) return;
  const listBtn = document.getElementById('inboxToggleList');
  const readBtn = document.getElementById('inboxToggleRead');
  const cols = grid.querySelectorAll(':scope > div');
  if(panel === 'list'){
    if(cols[0]) cols[0].style.display='flex';
    if(cols[1]) cols[1].style.display='none';
    if(listBtn){listBtn.style.background='var(--nes-blue)';listBtn.style.color='#fff';listBtn.style.border='none';}
    if(readBtn){readBtn.style.background='var(--surface)';readBtn.style.color='var(--muted)';readBtn.style.border='1px solid var(--border)';}
  } else {
    if(cols[0]) cols[0].style.display='none';
    if(cols[1]) cols[1].style.display='flex';
    if(readBtn){readBtn.style.background='var(--nes-blue)';readBtn.style.color='#fff';readBtn.style.border='none';}
    if(listBtn){listBtn.style.background='var(--surface)';listBtn.style.color='var(--muted)';listBtn.style.border='1px solid var(--border)';}
  }
}

function toggleCeoPanel(panel){
  const grid = document.getElementById('ceoDashGrid');
  if(!grid) return;
  const cols = grid.querySelectorAll(':scope > div');
  const statsBtn = document.getElementById('ceoToggleStats');
  const feedBtn = document.getElementById('ceoToggleFeed');
  if(panel==='stats'){
    if(cols[0]) cols[0].style.display='block';
    if(cols[1]) cols[1].style.display='none';
    if(cols[2]) cols[2].style.display='none';
    if(statsBtn){statsBtn.style.background='var(--nes-blue)';statsBtn.style.color='#fff';statsBtn.style.border='none';}
    if(feedBtn){feedBtn.style.background='var(--surface)';feedBtn.style.color='var(--muted)';feedBtn.style.border='1px solid var(--border)';}
  } else {
    if(cols[0]) cols[0].style.display='none';
    if(cols[1]) cols[1].style.display='none';
    if(cols[2]) cols[2].style.display='flex';
    if(feedBtn){feedBtn.style.background='var(--nes-blue)';feedBtn.style.color='#fff';feedBtn.style.border='none';}
    if(statsBtn){statsBtn.style.background='var(--surface)';statsBtn.style.color='var(--muted)';statsBtn.style.border='1px solid var(--border)';}
  }
}

function toggleStatusPanel(panel){
  const grid = document.getElementById('statusPanelGrid');
  if(!grid) return;
  const cols = grid.querySelectorAll(':scope > div');
  const sBtn = document.getElementById('statusToggleServices');
  const cBtn = document.getElementById('statusToggleCredits');
  if(panel==='services'){
    if(cols[0]) cols[0].style.display='block';
    if(cols[1]) cols[1].style.display='none';
    if(sBtn){sBtn.style.background='var(--nes-blue)';sBtn.style.color='#fff';sBtn.style.border='none';}
    if(cBtn){cBtn.style.background='var(--surface)';cBtn.style.color='var(--muted)';cBtn.style.border='1px solid var(--border)';}
  } else {
    if(cols[0]) cols[0].style.display='none';
    if(cols[1]) cols[1].style.display='block';
    if(cBtn){cBtn.style.background='var(--nes-blue)';cBtn.style.color='#fff';cBtn.style.border='none';}
    if(sBtn){sBtn.style.background='var(--surface)';sBtn.style.color='var(--muted)';sBtn.style.border='1px solid var(--border)';}
  }
}

// Mobile: leave the open email and show the inbox list again (back button and phone Back).
function isEmailOpenMobile(){
  const readCol=document.getElementById('emailPanel');
  return window.innerWidth<=700 && !!readCol && readCol.style.display==='flex';
}
function closeEmailMobile(fromPop){
  const grid=document.getElementById('inboxGrid');
  if(!grid) return;
  const listCol=grid.querySelector('div:first-child');
  const readCol=document.getElementById('emailPanel');
  if(listCol) listCol.style.display='flex';
  if(readCol) readCol.style.display='none';
  if(!fromPop && typeof nesBackConsumed==='function') nesBackConsumed('email');
}
