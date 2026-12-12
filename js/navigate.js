// Navigate: free Google Maps directions link (no API key, no billing). Opens Google Maps with From/To/mode.
function buildNavigateUrl(from,to,mode){
  const d=String(to||'').trim().slice(0,200);
  if(!d)return null;
  const o=String(from||'').trim().slice(0,200);
  const m=['driving','walking','transit'].includes(mode)?mode:'driving';
  const p=new URLSearchParams({api:'1',destination:d,travelmode:m});
  if(o)p.set('origin',o);
  return 'https://www.google.com/maps/dir/?'+p.toString();
}
function closeNavigate(){
  document.getElementById('navigateOverlay')?.remove();
  window.removeEventListener('online',_navNetStatus);window.removeEventListener('offline',_navNetStatus);
  document.removeEventListener('keydown',_navEsc);
}
function _navEsc(e){if(e.key==='Escape')closeNavigate();}
function openNavigate(){
  if(document.getElementById('navigateOverlay')){closeNavigate();return;}
  const ov=document.createElement('div');
  ov.id='navigateOverlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:flex-start;justify-content:center;padding:64px 14px 14px;';
  const inp='width:100%;box-sizing:border-box;padding:11px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg,var(--surface));color:var(--text);font-size:.9rem;';
  const modeBtn=(v,ic,k,on)=>`<button type="button" class="navMode" data-mode="${v}" onclick="setNavMode('${v}')" style="flex:1;padding:9px 6px;border-radius:8px;border:1px solid var(--border);cursor:pointer;font-size:.78rem;display:flex;align-items:center;justify-content:center;gap:5px;${on?'background:var(--nes-blue);color:#fff;border-color:var(--nes-blue);':'background:var(--surface);color:var(--text);'}"><i class="ti ${ic}"></i>${t(k)}</button>`;
  ov.innerHTML=`<style>.navSug{position:absolute;left:0;right:0;top:100%;margin-top:4px;background:var(--surface);border:1px solid var(--border);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:2;max-height:240px;overflow-y:auto;display:none;}.navSug button{display:block;width:100%;text-align:start;background:none;border:0;border-bottom:1px solid var(--border);color:var(--text);padding:9px 12px;cursor:pointer;font-size:.84rem;}.navSug button:last-of-type{border-bottom:0;}.navSug button small{display:block;opacity:.6;font-size:.7rem;margin-top:2px;}.navSug .navSugNote{font-size:.65rem;opacity:.55;padding:6px 12px;}</style><style>#navFrom::placeholder{color:var(--text);opacity:1;font-weight:500;}#navTo::placeholder{opacity:.5;}</style><div role="dialog" aria-modal="true" style="width:100%;max-width:420px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px;box-shadow:0 8px 32px rgba(0,0,0,.35);color:var(--text);">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
      <div style="font-weight:700;font-size:1rem;display:flex;align-items:center;gap:8px;"><i class="ti ti-route" style="color:var(--nes-blue);"></i>${t('navigate.title')}</div>
      <button type="button" onclick="closeNavigate()" aria-label="${t('navigate.close')}" style="background:none;border:none;color:var(--text);font-size:1.2rem;cursor:pointer;"><i class="ti ti-x"></i></button>
    </div>
    <div id="navStatus" role="status" aria-live="polite" style="display:none;margin:0 0 10px;padding:9px 11px;border-radius:8px;border:1px solid #d29922;background:rgba(210,153,34,.12);font-size:.75rem;line-height:1.35;"></div>
    <label style="font-size:.72rem;opacity:.7;">${t('navigate.from')}</label>
    <div style="position:relative;margin:4px 0 8px;"><i class="ti ti-current-location" style="position:absolute;inset-inline-start:11px;top:50%;transform:translateY(-50%);color:var(--nes-blue);font-size:1.05rem;pointer-events:none;"></i><input id="navFrom" type="text" maxlength="200" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="navFromList" aria-expanded="false" placeholder="${t('navigate.myLocation')}" style="${inp}padding-inline-start:36px;"><div id="navFromList" class="navSug" role="listbox"></div></div>
    <div style="text-align:center;margin:-2px 0 4px;"><button type="button" onclick="swapNavigate()" aria-label="${t('navigate.swap')}" title="${t('navigate.swap')}" style="background:var(--surface);border:1px solid var(--border);border-radius:50%;width:32px;height:32px;color:var(--nes-blue);cursor:pointer;"><i class="ti ti-arrows-up-down"></i></button></div>
    <label style="font-size:.72rem;opacity:.7;">${t('navigate.to')}</label>
    <div style="position:relative;margin:4px 0 12px;"><i class="ti ti-map-pin-filled" style="position:absolute;inset-inline-start:11px;top:50%;transform:translateY(-50%);color:#ea4335;font-size:1.05rem;pointer-events:none;"></i><input id="navTo" type="text" maxlength="200" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="navToList" aria-expanded="false" placeholder="${t('navigate.toPlaceholder')}" style="${inp}padding-inline-start:36px;"><div id="navToList" class="navSug" role="listbox"></div></div>
    <div style="display:flex;gap:6px;margin-bottom:14px;">${modeBtn('driving','ti-car','navigate.drive',true)}${modeBtn('walking','ti-walk','navigate.walk',false)}${modeBtn('transit','ti-bus','navigate.transit',false)}</div>
    <button type="button" id="navGo" onclick="goNavigate()" style="width:100%;padding:12px;border:none;border-radius:8px;background:var(--nes-blue);color:#fff;font-weight:600;font-size:.9rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;"><i class="ti ti-navigation"></i>${t('navigate.open')}</button>
    <div id="navErr" style="color:#f85149;font-size:.75rem;margin-top:8px;display:none;">${t('navigate.needTo')}</div>
    <div style="font-size:.68rem;opacity:.55;margin-top:10px;">${t('navigate.note')}</div>
  </div>`;
  ov.addEventListener('click',e=>{if(e.target===ov)closeNavigate();});
  ov.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')goNavigate();});
  document.body.appendChild(ov);
  document.addEventListener('keydown',_navEsc);
  _navSuggest('navFrom');_navSuggest('navTo');_navGetBias(true);_navNetStatus();
  window._navMode='driving';
  setTimeout(()=>document.getElementById('navTo')?.focus(),30);
}
function setNavMode(m){
  window._navMode=m;
  document.querySelectorAll('#navigateOverlay .navMode').forEach(b=>{
    const on=b.dataset.mode===m;
    b.style.background=on?'var(--nes-blue)':'var(--surface)';
    b.style.color=on?'#fff':'var(--text)';
    b.style.borderColor=on?'var(--nes-blue)':'var(--border)';
  });
}
function swapNavigate(){
  const f=document.getElementById('navFrom'),to=document.getElementById('navTo');
  if(!f||!to||!f.value.trim())return; // blank From = current location, nothing to swap
  const v=f.value;f.value=to.value;to.value=v;
}
function goNavigate(){
  const url=buildNavigateUrl(document.getElementById('navFrom')?.value,document.getElementById('navTo')?.value,window._navMode);
  const err=document.getElementById('navErr');
  if(!url){if(err)err.style.display='block';document.getElementById('navTo')?.focus();return;}
  window.open(url,'_blank','noopener,noreferrer');
  closeNavigate();
}

// ---------- Place suggestions while typing (OpenStreetMap / Photon, free, fair use) ----------
// Debounced (400 ms), min 3 characters, max 5 results, biased to the user's area. If the service is
// unavailable the list just stays closed and Google Maps searches the typed text as before.
const NAV_SUGGEST_URL='https://photon.komoot.io/api/';
let _navBias=null, _navAsked=0, _navLocState='pending';
// Status line in the panel: no internet, or location off. Typing a full address still works in both cases.
function _navShowStatus(){
  const el=document.getElementById('navStatus'); if(!el)return;
  const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  if(!navigator.onLine){el.innerHTML='<i class="ti ti-wifi-off"></i> '+esc(t('navigate.offline'));el.style.display='block';return;}
  if(_navLocState==='denied'||_navLocState==='unavailable'){
    el.innerHTML='<i class="ti ti-map-pin-off"></i> '+esc(t(_navLocState==='denied'?'navigate.locDenied':'navigate.locUnavailable'))
      +' <button type="button" onclick="_navGetBias(true)" style="margin-inline-start:6px;background:none;border:1px solid var(--border);border-radius:6px;color:var(--text);padding:2px 8px;font-size:.72rem;cursor:pointer;">'+esc(t('navigate.retry'))+'</button>';
    el.style.display='block';return;
  }
  el.style.display='none';el.innerHTML='';
}
function _navNetStatus(){
  window.removeEventListener('online',_navNetStatus);window.removeEventListener('offline',_navNetStatus);
  window.addEventListener('online',_navNetStatus);window.addEventListener('offline',_navNetStatus);
  if(navigator.onLine&&!_navBias)_navGetBias(true);
  _navShowStatus();
}
function _navGetBias(force){
  // Ask for the phone's position when Navigate opens (the browser shows its own permission prompt);
  // retry from the status line, or after 15 s, if it failed. Suggestions are centred on it.
  if(_navBias||!navigator.geolocation){if(!navigator.geolocation){_navLocState='unavailable';_navShowStatus();}return;}
  if(!force&&Date.now()-_navAsked<15000)return;
  _navAsked=Date.now();
  try{navigator.geolocation.getCurrentPosition(
    p=>{_navBias={lat:p.coords.latitude,lon:p.coords.longitude};_navLocState='ok';_navShowStatus();},
    e=>{_navLocState=(e&&e.code===1)?'denied':'unavailable';_navShowStatus();},
    {maximumAge:600000,timeout:10000,enableHighAccuracy:false});}catch(e){_navLocState='unavailable';_navShowStatus();}
}
// Suggestion search, centred on the user's current location (Muscat if location is off): about 100 km
// (local), about 2,000 km (GCC and neighbours) when little is found nearby, and worldwide in parallel.
// Distance and travel time come from Google Maps after "Open".
const NAV_TIERS_KM=[100,2000,null];
function _navSuggestParams(q,bias,km,lang){
  const p=new URLSearchParams({q:q,limit:'5',lat:String(bias.lat),lon:String(bias.lon),lang:lang});
  if(km){
    const dLat=km/111, dLon=Math.min(180,km/(111*Math.max(0.2,Math.cos(bias.lat*Math.PI/180))));
    const c=(v,m)=>Math.max(-m,Math.min(m,v));
    p.set('bbox',[c(bias.lon-dLon,180),c(bias.lat-dLat,90),c(bias.lon+dLon,180),c(bias.lat+dLat,90)].map(v=>v.toFixed(4)).join(','));
  }
  return p;
}
function _navLabel(pr){
  const name=pr.name||[pr.street,pr.housenumber].filter(Boolean).join(' ');
  const area=[pr.city||pr.town||pr.village||pr.district,pr.state,pr.country].filter(Boolean);
  return {main:name||area.shift()||'',sub:area.filter((v,i,a)=>a.indexOf(v)===i).join(', ')};
}
function _navSuggest(id){
  const inp=document.getElementById(id), list=document.getElementById(id+'List');
  if(!inp||!list)return;
  let timer=null, ctrl=null, items=[];
  const close=()=>{list.style.display='none';list.innerHTML='';inp.setAttribute('aria-expanded','false');items=[];};
  const pick=(i)=>{const it=items[i];if(!it)return;inp.value=it.sub?it.main+', '+it.sub:it.main;close();inp.focus();};
  inp.addEventListener('focus',_navGetBias);
  inp.addEventListener('input',()=>{
    clearTimeout(timer); if(ctrl){try{ctrl.abort();}catch(e){}}
    const q=inp.value.trim();
    if(q.length<3){close();return;}
    timer=setTimeout(async()=>{
      ctrl=new AbortController();
      const b=_navBias||{lat:23.588,lon:58.3829}; // phone's location, else Muscat
      const lang=(typeof _nesLocale==='string'&&['en','de','fr'].includes(_nesLocale))?_nesLocale:'en';
      try{
        const get=async(km)=>{const r=await fetch(NAV_SUGGEST_URL+'?'+_navSuggestParams(q,b,km,lang).toString(),{signal:ctrl.signal});if(!r.ok)throw new Error('http '+r.status);return r.json();};
        // Nearby (100 km, then 2,000 km) and worldwide are searched together. A well-known place whose
        // name matches what was typed (a country, state or city such as "California") is shown first,
        // then up to 3 nearby matches, then the rest of the worldwide results.
        const key=f=>{const pr=f.properties||{};return (pr.osm_type||'')+(pr.osm_id||'')+'|'+(pr.name||'')+'|'+(pr.city||pr.country||'');};
        const [near,world]=await Promise.all([get(NAV_TIERS_KM[0]),get(null)]);
        let nearF=near.features||[];
        if(nearF.length<3) nearF=nearF.concat((await get(NAV_TIERS_KM[1])).features||[]);
        const worldF=world.features||[];
        const MAJOR=['country','state','city','county','region','province','island','continent'];
        const norm=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim();
        const isMajor=f=>{const pr=f.properties||{};return MAJOR.includes(pr.type)||MAJOR.includes(pr.osm_value)||pr.osm_key==='boundary';};
        const top=worldF.filter(f=>isMajor(f)&&norm((f.properties||{}).name)===norm(q)).slice(0,2);
        const seen=new Set(), feats=[];
        const add=f=>{const k=key(f);if(!seen.has(k)&&feats.length<5){seen.add(k);feats.push(f);}};
        top.forEach(add); nearF.slice(0,3).forEach(add); worldF.forEach(add); nearF.forEach(add);
        const d={features:feats.slice(0,5)};
        if(inp.value.trim()!==q)return;
        items=(d.features||[]).map(f=>_navLabel(f.properties||{})).filter(x=>x.main).slice(0,5);
        const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
        list.innerHTML=items.length
          ? items.map((it,i)=>`<button type="button" role="option" data-i="${i}">${esc(it.main)}${it.sub?`<small>${esc(it.sub)}</small>`:''}</button>`).join('')+`<div class="navSugNote">${esc(t('navigate.osm'))}</div>`
          : `<div class="navSugNote">${esc(t('navigate.noResults'))}</div>`;
        list.style.display='block';inp.setAttribute('aria-expanded','true');
      }catch(e){ if(e&&e.name!=='AbortError'){close();_navShowStatus();} }
    },400);
  });
  list.addEventListener('mousedown',e=>e.preventDefault()); // keep focus while tapping
  list.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)pick(+b.dataset.i);});
  inp.addEventListener('blur',()=>setTimeout(close,150));
  inp.addEventListener('keydown',e=>{if(e.key==='Escape'&&list.style.display==='block'){e.stopPropagation();close();}});
}
