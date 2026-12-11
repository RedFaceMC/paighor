'use strict';

/* ============================================================
   PAIGHOR — in-game smartphone
   Contacts, ride-hailing, digital wallet (Easypaisa/JazzCash
   style), map pins, photo mode. Browser-local only; no network.
   ============================================================ */

const PHONE_WALLET_APPS = ['Easypaisa', 'JazzCash'];

const phoneState = {
  tab: 'contacts',      // contacts | rides | wallet | pins | photo | browser
  walletApp: 'Easypaisa',
  transfers: [],        // {app,to,amount,t}
  pins: [],             // {label,x,z}
  photos: [],           // data URLs kept in memory (not saved)
  browserUrl: 'https://example.com',
  browserHome: 'home'
};

const PHONE_CONTACTS = [
  { id: 'courier', name: 'Rana Courier', number: '0300-111-2222', hint: 'Pickup + drop-off contracts' },
  { id: 'manifest', name: 'Zainab', number: '0301-333-4444', hint: 'ACT I — The Manifest' },
  { id: 'dolphin', name: 'Dolphin Patrol', number: '15', hint: 'Safe City non-emergency' },
  { id: 'mechanic', name: 'Darra Gunsmith', number: '0333-555-6666', hint: 'Clean / upgrade weapons' },
  { id: 'driver', name: 'Rickshaw Driver', number: '0311-777-8888', hint: 'Ride in the city' },
  { id: 'khokha', name: 'Khokha Seller', number: '0345-999-0000', hint: 'Roadside kiosk' }
];

function phonePos() {
  if (typeof playerPosition === 'function') return playerPosition();
  if (typeof pc !== 'undefined' && pc) return { x: pc.x, z: pc.z };
  return { x: 0, z: 0 };
}

function phoneRender() {
  const tab = phoneState.tab || 'contacts';
  const tabs = ['contacts', 'rides', 'wallet', 'pins', 'camera', 'browser'];
  let body = '';

  if (tab === 'contacts') {
    body = '<div class="phone-list">' + PHONE_CONTACTS.map((c) =>
      '<div class="phone-item"><b>' + c.name + '</b><span>' + c.number + '</span><em>' + c.hint + '</em></div>'
    ).join('') + '</div>';
  } else if (tab === 'rides') {
    const regions = (typeof REGION_ORDER !== 'undefined' && REGION_ORDER.length)
      ? REGION_ORDER
      : ['islamabad', 'rawalpindi', 'peshawar', 'mansehra'];
    body = '<div class="pause-section" style="margin:0 0 8px">FAST TRAVEL // DISTRICTS</div><div class="phone-list">' + regions.map((id) => {
      const r = (typeof REGIONS !== 'undefined' && REGIONS[id]) ? REGIONS[id] : {name:id, urdu:'', tag:''};
      const name = r.name || id;
      const detail = (r.urdu ? r.urdu + ' · ' : '') + (r.tag || 'District');
      return '<button type="button" class="phone-item phone-btn" data-act="phoneRide" data-id="' + id + '">' +
        '<b>' + name.toUpperCase() + '</b><span>' + detail + '</span><em>FAST TRAVEL [T]</em></button>';
    }).join('') + '</div>';
  } else if (tab === 'wallet') {
    const cashNow = (typeof cash === 'number') ? cash : 0;
    body =
      '<div class="phone-wallet">' +
      '<div class="phone-balance"><span>Balance</span><b>Rs ' + Math.floor(cashNow).toLocaleString() + '</b></div>' +
      '<div class="phone-apps">' + PHONE_WALLET_APPS.map((a) =>
        '<button type="button" class="phone-chip' + (phoneState.walletApp === a ? ' on' : '') + '" data-act="phoneApp" data-id="' + a + '">' + a + '</button>'
      ).join('') + '</div>' +
      '<form class="phone-transfer" data-act="phoneTransferForm">' +
      '<input id="phoneTo" placeholder="Recipient phone / name" autocomplete="off">' +
      '<input id="phoneAmt" type="number" min="1" placeholder="Amount Rs" autocomplete="off">' +
      '<button type="button" data-act="phoneTransfer">Send</button></form>' +
      '<div class="phone-list">' + phoneState.transfers.slice(-8).reverse().map((t) =>
        '<div class="phone-item"><b>' + t.app + ' → ' + t.to + '</b><span>Rs ' + t.amount + '</span><em>' + t.t + '</em></div>'
      ).join('') + '</div></div>';
  } else if (tab === 'pins') {
    const mm = (typeof missionMarker !== 'undefined' && missionMarker) ? missionMarker : { x: 0, z: 0 };
    const landmark = (typeof region !== 'undefined' && region && region.landmarkName) ? region.landmarkName : 'Landmark';
    const p = phonePos();
    body =
      '<div class="phone-actions">' +
      '<button type="button" data-act="phonePinMission">PIN MISSION</button>' +
      '<button type="button" data-act="phonePinHere">PIN HERE</button>' +
      '<button type="button" data-act="phonePinLandmark">PIN LANDMARK</button></div>' +
      '<div class="phone-list">' +
      '<div class="phone-item"><b>Mission target</b><span>' + Math.round(mm.x) + ', ' + Math.round(mm.z) + '</span></div>' +
      '<div class="phone-item"><b>You</b><span>' + Math.round(p.x) + ', ' + Math.round(p.z) + '</span></div>' +
      '<div class="phone-item"><b>' + landmark + '</b><span>district landmark</span></div>' +
      phoneState.pins.map((pin, i) =>
        '<div class="phone-item"><b>' + pin.label + '</b><span>' + Math.round(pin.x) + ', ' + Math.round(pin.z) + '</span></div>'
      ).join('') + '</div>';
  } else if (tab === 'photo' || tab === 'camera') {
    body =
      '<div class="phone-actions"><button type="button" data-act="phonePhoto">TAKE PHOTO</button></div>' +
      '<div class="phone-photo-hint">Camera captures the current game frame as a PNG (download).</div>' +
      '<div class="phone-list"><div class="phone-item"><b>Photos</b><span>' + (phoneState.photos.length || 0) + ' saved this session</span></div></div>';
  } else if (tab === 'browser') {
    const bm = [
      ['home','SafeCity News'],['motorway','Motorway & Weather'],['bazaar','Bazaar Deals'],['rides','Rides & Classifieds']
    ];
    const page = phoneBrowserPage(phoneState.browserHome || 'home');
    body =
      '<div class="phone-browser">' +
        '<div class="phone-browser-bar">' +
          '<button type="button" data-act="phoneBrowse" data-id="home">⌂</button>' +
          '<input id="phoneUrl" value="' + escapeHtml(phoneState.browserUrl || '') + '" placeholder="https://...">' +
          '<button type="button" data-act="phoneBrowseGo">Go</button>' +
        '</div>' +
        '<div class="phone-browser-bookmarks">' + bm.map(([id,label]) => '<button type="button" class="phone-chip'+(phoneState.browserHome===id?' on':'')+'" data-act="phoneBrowse" data-id="'+id+'">'+label+'</button>').join('') + '</div>' +
        '<div class="phone-browser-frame">' + page + '</div>' +
        '<div class="phone-photo-hint">Preview mode: local SafeCity pages render in-app. External sites may block embedding; use Open External.</div>' +
        '<div class="phone-actions"><button type="button" data-act="phoneBrowseExternal">OPEN EXTERNAL</button><button type="button" data-act="phoneBrowseRefresh">REFRESH</button></div>' +
      '</div>';
  }

  const cashNow = (typeof cash === 'number') ? cash : 0;
  const district = (typeof region !== 'undefined' && region && region.name) ? region.name : 'Islamabad';
  return '<div class="phone-shell">' +
    '<div class="phone-notch"></div>' +
    '<div class="phone-top"><b>PAIGHOR</b><span>' + district + ' · Rs ' + Math.floor(cashNow).toLocaleString() + '</span></div>' +
    '<div class="phone-tabs">' + tabs.map((t) =>
      '<button type="button" class="phone-tab' + (t === tab ? ' on' : '') + '" data-act="phoneTab" data-id="' + t + '">' + t.toUpperCase() + '</button>'
    ).join('') + '</div>' +
    '<div class="phone-body">' + body + '</div>' +
    '<div class="phone-actions phone-bottom"><button type="button" data-act="phoneClose">[C] Close Phone</button><span class="phone-hint">[W/S] Navigate • [Enter] Select</span></div></div>';
}

function phoneWalletTransfer(to, amount) {
  amount = Math.floor(Number(amount) || 0);
  if (!to || amount <= 0) return false;
  const cashNow = (typeof cash === 'number') ? cash : 0;
  if (amount > cashNow) { if (typeof showToast === 'function') showToast('INSUFFICIENT FUNDS'); return false; }
  cash -= amount;
  phoneState.transfers.push({
    app: phoneState.walletApp || 'Easypaisa',
    to: String(to).slice(0, 40),
    amount,
    t: 'sent'
  });
  if (typeof showToast === 'function') showToast((phoneState.walletApp || 'Easypaisa') + ' SENT Rs ' + amount);
  if (typeof saveGame === 'function') saveGame();
  return true;
}

function escapeHtml(str){ return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function phoneBrowserPage(id){
  const pages = {
    home: {t:'SafeCity News', b:'Islamabad traffic normal. Safe City cameras active. Keep Rs ready for chai stops.', u:'https://safecity.pk/news'},
    motorway: {t:'Motorway & Weather', b:'M-1 / GT Road clear. Hazara route misty near Mansehra. Drive safe.', u:'https://motorway.pk/weather'},
    bazaar: {t:'Bazaar Deals', b:'Raja Bazaar: chai Rs 80, karahi specials, mechanic discounts after missions.', u:'https://bazaar.pk/deals'},
    rides: {t:'Rides & Classifieds', b:'Rickshaw, Civic, Hilux listings nearby. Use Rides tab for district travel.', u:'https://rides.pk/classifieds'}
  };
  if (id === 'custom') {
    const url = escapeHtml(phoneState.browserUrl || '');
    return '<div class="phone-page"><h4>Web Preview</h4><p>Embedded preview (may be blocked by some sites).</p></div>' +
      '<iframe class="phone-iframe" sandbox="allow-scripts allow-forms allow-same-origin" src="'+url+'"></iframe>';
  }
  const p = pages[id] || pages.home;
  return '<div class="phone-page"><h4>'+p.t+'</h4><p>'+p.b+'</p><div class="phone-page-card"><b>District</b><span>'+escapeHtml((typeof region!=='undefined'&&region&&region.name)?region.name:'Islamabad')+'</span></div><div class="phone-page-card"><b>URL</b><span>'+escapeHtml(p.u)+'</span></div></div>';
}

function phoneAct(act, id, arg) {
  if (act === 'phoneTab') { phoneState.tab = id || 'contacts'; return true; }
  if (act === 'phoneApp') { phoneState.walletApp = id || 'Easypaisa'; return true; }
  if (act === 'phoneRide') {
    if (typeof travelTo === 'function') travelTo(id);
    else if (typeof showToast === 'function') showToast('RIDE HAILED');
    return true;
  }
  if (act === 'phoneTransfer') { return phoneWalletTransfer(id, arg); }
  if (act === 'phonePinMission') {
    const mm = (typeof missionMarker !== 'undefined' && missionMarker) ? missionMarker : { x: 0, z: 0 };
    phoneState.pins.push({ label: 'Mission', x: mm.x, z: mm.z });
    return true;
  }
  if (act === 'phonePinHere') {
    const p = phonePos(); phoneState.pins.push({ label: 'Pin', x: p.x, z: p.z }); return true;
  }
  if (act === 'phonePinLandmark') {
    const lm = (typeof region !== 'undefined' && region) ? region.landmarkName : 'Landmark';
    phoneState.pins.push({ label: lm || 'Landmark', x: -80, z: -320 }); return true;
  }
  if (act === 'phonePhoto') { return phoneTakePhoto(); }
  if (act === 'phoneBrowse') { phoneState.browserHome = id || 'home'; phoneState.browserUrl = ({home:'https://safecity.pk/news',motorway:'https://motorway.pk/weather',bazaar:'https://bazaar.pk/deals',rides:'https://rides.pk/classifieds'})[phoneState.browserHome] || phoneState.browserUrl; return true; }
  if (act === 'phoneBrowseGo') { const inp = document.getElementById('phoneUrl'); if (inp) { phoneState.browserUrl = inp.value || phoneState.browserUrl; phoneState.browserHome = 'custom'; } return true; }
  if (act === 'phoneBrowseRefresh') { return true; }
  if (act === 'phoneBrowseExternal') { try { const u = phoneState.browserUrl || ''; if (u.startsWith('http')) window.open(u, '_blank'); } catch(e){} return true; }
  if (act === 'phoneClose') { return true; }
  return false;
}

function phoneTakePhoto() {
  try {
    if (typeof renderer === 'undefined' || !renderer.domElement) return false;
    const url = renderer.domElement.toDataURL('image/png');
    phoneState.photos.push(url);
    const a = document.createElement('a');
    a.href = url; a.download = 'paighor-photo-' + Date.now() + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    return true;
  } catch (e) { return false; }
}
