import { createPanoramaViewer } from './panorama.js';
import { createTower3D } from './tower3d.js';
// Load the stylesheet and photorealistic scene assets as text-safe base64 parts.
async function readText(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`Asset request failed: ${path} (${response.status})`);
  return (await response.text()).trim();
}
async function readParts(paths) {
  return (await Promise.all(paths.map(readText))).join('').replace(/\s/g, '');
}
async function decodeGzipBase64(base64) {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}
const [styleBase64, towerBase64, loungeBase64] = await Promise.all([
  readText('./styles.bundle.gz.b64'),
  readParts([
    './assets/tower-night.part1',
    './assets/tower-night.part1-tail',
    './assets/tower-night.part2',
    './assets/tower-night.part3',
    './assets/tower-night.part4'
  ]),
  readParts([
    './assets/living-lounge-gen-01.b64',
    './assets/living-lounge-gen-02.b64',
    './assets/living-lounge-gen-03.b64',
    './assets/living-lounge-gen-04.b64',
    './assets/living-lounge-gen-05.b64'
  ])
]);
const towerImageUrl = `data:image/webp;base64,${towerBase64}`;
const loungeImageUrl = `data:image/webp;base64,${loungeBase64}`;
const [css, overrides] = await Promise.all([
  decodeGzipBase64(styleBase64),
  readText('./overrides.css')
]);
const style = document.createElement('style');
style.textContent = css.replaceAll('./assets/tower-night.webp', towerImageUrl) + overrides;
document.head.append(style);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const collections = {
  emerald: { name: 'The Emerald Podium Residences' },
  horizon: { name: 'The Horizon Sky Suites' },
  crown: { name: 'The Evara Crown Penthouses' }
};

// Level 6 details transcribed from the supplied reference video.
const levelSixUnits = [
  { id:'A', title:'Residence A — 2.5 BHK Podium Deck', type:'2.5 BHK', baths:'2.5 Baths', area:'1,320 sq. ft. RERA Carpet', direction:'East · Fountain Plaza & Palm Greens', price:'₹3.45 Cr', view:'East-facing · Fountain Plaza & Palm Greens', description:'A generous podium home with a landscaped outlook and a private deck.', image:'./assets/living-lounge.webp' },
  { id:'B', title:'Residence B — 3 BHK Corner Sanctuary', type:'3 BHK', baths:'3 Baths + Study', area:'1,640 sq. ft. RERA Carpet', direction:'West · Sunset Promenade', price:'₹4.67 Cr', view:'West-facing · Sunset Promenade', description:'A corner residence with expansive living spaces and a west-facing sunset outlook.', image:'./assets/golden-hour-view.webp' },
  { id:'C', title:'Residence C — 2.5 BHK Garden View', type:'2.5 BHK', baths:'2 Baths + Balcony', area:'1,290 sq. ft. RERA Carpet', direction:'North-East · Clubhouse & Water Court', price:'₹3.73 Cr', view:'North-East-facing · Clubhouse & Water Court', description:'A garden-view residence opening toward the landscaped clubhouse and water court.', image:'./assets/master-suite.webp' }
];

const rooms = {
  lounge: {
    name:'Grand Living Lounge', src:loungeImageUrl, note:'Golden-Hour Skyline Vista', startYaw:0,
    hotspots:[
      {label:'Golden-Hour Skyline Vista',note:'A wide sunset view across the city skyline.',yaw:-42,pitch:-4},
      {label:'Panoramic View',note:'Explore the living space and its full-height windows.',yaw:38,pitch:-6}
    ]
  },
  suite: {
    name:'Master Suite', src:'./assets/master-suite.webp', note:'Private suite with considered finishes', startYaw:8,
    hotspots:[
      {label:'Private Suite',note:'A quiet bedroom with warm finishes and a private outlook.',yaw:-32,pitch:-4},
      {label:'Panoramic View',note:'Turn toward the suite windows for the city view.',yaw:48,pitch:-5}
    ]
  },
  skyline: {
    name:'Golden-Hour Skyline', src:loungeImageUrl, note:'Panoramic city and sunset outlook', startYaw:-58,
    hotspots:[
      {label:'Golden-Hour Horizon',note:'A wide view toward the evening horizon.',yaw:-20,pitch:0},
      {label:'Worli Skyline',note:'Look across the illuminated skyline.',yaw:42,pitch:-4}
    ]
  }
};
levelSixUnits[2].image = rooms.suite.src;
let selectedFloor = 6;
let selectedUnitIndex = 0;
let activeRoom = 'lounge';
let panoramaViewer = null;
let tower3D = null;
function getPanoramaViewer() {
  if (!panoramaViewer) {
    panoramaViewer = createPanoramaViewer($('#tourPanorama'), {
      onHotspot: item => {
        $('#hotspotNote').textContent = item.note;
        $('#hotspotNote').classList.add('show');
      }
    });
  }
  return panoramaViewer;
}

function collectionForFloor(level) { return level >= 15 ? collections.crown : level >= 8 ? collections.horizon : collections.emerald; }
function inventoryForFloor(level) {
  if (level === 6) return levelSixUnits;
  const collection = collectionForFloor(level);
  const low = level <= 7, mid = level <= 14;
  const plans = low ? ['2.5 BHK','3 BHK','2.5 BHK'] : mid ? ['3 BHK','3 BHK','4 BHK'] : ['4 BHK','4 BHK','5 BHK'];
  return ['A','B','C'].map((id,i) => ({
    id, title:`Residence ${id} — ${plans[i]} ${['Podium Deck','Corner Sanctuary','Garden View'][i]}`,
    type:plans[i], baths:['2.5 Baths','3 Baths + Study','2 Baths + Balcony'][i],
    area:'Area details on request',
    direction:['East · Landscaped outlook','West · Skyline view','North-East · Garden view'][i],
    price:'Pricing on request', view:['East-facing','West-facing','North-East-facing'][i],
    description:`${collection.name}. Illustrative preview only; residence sizes, pricing and availability have not been supplied for this level.`,
    image:['./assets/living-lounge.webp','./assets/golden-hour-view.webp','./assets/master-suite.webp'][i]
  }));
}
function setActiveView(mode) { $$('.view-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.view === mode)); }
function setFloor(level) {
  selectedFloor = Number(level);
  if (tower3D && tower3D.selectedFloor !== selectedFloor) tower3D.selectFloor(selectedFloor, false);
  const collection = collectionForFloor(selectedFloor);
  $$('.floor-button').forEach(button => {
    const active = Number(button.dataset.floor) === selectedFloor;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('#labelLevel').textContent = `Level ${selectedFloor}`;
  $('#labelCollection').textContent = collection.name;
  $('#pillLevel').textContent = `Level ${selectedFloor}`;
  $('#pillCollection').textContent = collection.name;
  const availability = $('#pillAvailability');
  if (availability) availability.textContent = selectedFloor === 6 ? '3 residences available' : 'Residence details on request';
  const pct = 75 - (selectedFloor - 1) * 2.25;
  $('#floorBeam').style.top = `${pct}%`;
  $('#towerLabel').style.top = `${pct - 6}%`;
  if ($('#residenceDrawer').classList.contains('open')) renderUnits();
}
function buildRail() {
  const rail = $('#floorRail'); rail.innerHTML = '';
  for (let level = 20; level >= 1; level--) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'floor-button'; button.dataset.floor = level;
    button.textContent = level; button.setAttribute('aria-label', `Select level ${level}`);
    button.addEventListener('click', () => setFloor(level)); rail.append(button);
  }
  setFloor(selectedFloor);
}
function renderUnits() {
  const units = inventoryForFloor(selectedFloor);
  selectedUnitIndex = Math.min(selectedUnitIndex, units.length - 1);
  $('#drawerLevel').textContent = String(selectedFloor).padStart(2,'0');
  $('#drawerCollection').textContent = collectionForFloor(selectedFloor).name.toUpperCase();
  $('#availableCount').textContent = units.length;
  $('#unitList').innerHTML = units.map((u,i) => `<button class="unit-card ${i === selectedUnitIndex ? 'active' : ''}" data-unit-index="${i}" type="button"><span class="unit-main"><strong>${u.title}</strong><span class="unit-meta"><b>${u.type}</b>　·　${u.baths}　·　${u.area}</span></span><span class="unit-side">◉ ${u.direction}</span><span class="unit-price"><strong>${u.price}</strong><small>${selectedFloor === 6 ? 'AVAILABLE' : 'PREVIEW'}</small></span></button>`).join('');
  $$('.unit-card').forEach(button => button.addEventListener('click', () => { selectedUnitIndex = Number(button.dataset.unitIndex); renderUnits(); }));
  const unit = units[selectedUnitIndex];
  $('#selectedUnit').innerHTML = `<span class="selected-kicker">SELECTED RESIDENCE</span><h3>Evara ${unit.title}</h3><p>Level ${selectedFloor} · ${unit.area} · ${unit.price}</p><div class="unit-facts"><span><i>⌂</i>${unit.type}</span><span><i>◈</i>${unit.view}</span></div><div class="unit-buttons"><button class="unit-action primary" data-open-room="lounge">◉ 360° Living Lounge</button><button class="unit-action" data-open-room="suite">◉ 360° Master Suite</button><button class="unit-action" data-open-room="skyline">◉ Golden-Hour Skyline</button><button class="unit-action" data-open-room="concierge">◉ WhatsApp Concierge</button></div>`;
  $$('[data-open-room]').forEach(button => button.addEventListener('click', () => button.dataset.openRoom === 'concierge' ? openBooking() : openTour(button.dataset.openRoom)));
}
function openDrawer() {
  setActiveView('tower'); renderUnits();
  $('#residenceDrawer').classList.add('open'); $('#residenceDrawer').setAttribute('aria-hidden','false');
}
function closeDrawer() { $('#residenceDrawer').classList.remove('open'); $('#residenceDrawer').setAttribute('aria-hidden','true'); }
function setRoom(key) {
  if (!rooms[key]) return;
  activeRoom = key;
  const room = rooms[key];
  $('#hotspotNote').textContent = room.note;
  $('#hotspotNote').classList.remove('show');
  $('.room-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.room === key));
  getPanoramaViewer().load(room.src, room.hotspots, room.startYaw || 0)
    .then(result => {
      $('#tourPanorama').dataset.ready = 'true';
      $('#tourPanorama').setAttribute('aria-label', `${room.name}, ${result.width} by ${result.height} panorama. Drag to rotate, pinch or scroll to zoom.`);
    })
    .catch(error => {
      console.error('Panorama failed to load:', error);
      $('#tourPanorama').dataset.ready = 'false';
      $('#hotspotNote').textContent = 'Unable to load this 360° scene. Please refresh and try again.';
      $('#hotspotNote').classList.add('show');
    });
}
function openTour(room = 'lounge') {
  setActiveView('tour');
  closeDrawer();
  $('#virtualTour').classList.add('open');
  $('#virtualTour').setAttribute('aria-hidden','false');
  const unit = inventoryForFloor(selectedFloor)[selectedUnitIndex];
  $('#tourUnitTitle').textContent = unit.title;
  $('.tour-unit-title span').textContent = `${unit.type} · ${unit.area.replace(' RERA Carpet','')}`;
  requestAnimationFrame(() => { getPanoramaViewer().resize(); setRoom(room); });
}
function closeTour() {
  $('#virtualTour').classList.remove('open');
  $('#virtualTour').setAttribute('aria-hidden','true');
  if (panoramaViewer) panoramaViewer.setAutoRotate(false);
  $('#tour360').classList.remove('active');
  $('#tour360').setAttribute('aria-pressed','false');
  setActiveView('tower');
}
function openBooking() { $('#bookingModal').classList.add('open'); $('#bookingModal').setAttribute('aria-hidden','false'); }
function closeBooking() { $('#bookingModal').classList.remove('open'); $('#bookingModal').setAttribute('aria-hidden','true'); }
function openFloorPlan() {
  const unit = inventoryForFloor(selectedFloor)[selectedUnitIndex];
  const copy = $('#floorplanModal .plan-modal-copy');
  copy.querySelector('span').textContent = `LEVEL ${String(selectedFloor).padStart(2,'0')} · RESIDENCE ${unit.id}`;
  copy.querySelector('p').textContent = `${unit.type} · ${unit.area}`;
  setActiveView('floorplan'); $('#floorplanModal').classList.add('open'); $('#floorplanModal').setAttribute('aria-hidden','false');
}
function closeFloorPlan() { $('#floorplanModal').classList.remove('open'); $('#floorplanModal').setAttribute('aria-hidden','true'); setActiveView('tower'); }

buildRail();
tower3D = createTower3D($('#tower3DStage'), { onSelectFloor: level => { if (selectedFloor !== level) setFloor(level); } });
$('#exploreLevel').addEventListener('click', openDrawer);
$('#floorPill').addEventListener('click', openDrawer);
$('#floorPill').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(); } });
$('#towerLabel').addEventListener('click', openDrawer); $('#towerLabel').style.cursor = 'pointer';
$('#closeDrawer').addEventListener('click', closeDrawer);
$('#backTower').addEventListener('click', closeDrawer);
$('#roomTabs').addEventListener('click', e => { const tab = e.target.closest('[data-room]'); if (tab) setRoom(tab.dataset.room); });
$('#closeTour').addEventListener('click', closeTour);
$('#tourBack').addEventListener('click', () => { closeTour(); openDrawer(); });
$('#tourResidenceDetails').addEventListener('click', () => { closeTour(); openDrawer(); });
$('#bookTop').addEventListener('click', openBooking);
$('#bookFromTour').addEventListener('click', openBooking);
$('#floorPlanTop').addEventListener('click', openFloorPlan);
$('#openFloorPlan').addEventListener('click', openFloorPlan);
$$('[data-close="booking"]').forEach(el => el.addEventListener('click', closeBooking));
$$('[data-close="floorplan"]').forEach(el => el.addEventListener('click', closeFloorPlan));
$('#tour360').addEventListener('click', () => {
  const active = getPanoramaViewer().setAutoRotate(!getPanoramaViewer().autoRotate);
  $('#tour360').classList.toggle('active', active);
  $('#tour360').setAttribute('aria-pressed', String(active));
});
$('#tourLighting').addEventListener('click', () => {
  const bright = getPanoramaViewer().toggleLighting();
  $('#tourLighting').classList.toggle('active', bright);
  $('#tourLighting').setAttribute('aria-pressed', String(bright));
});
$('#tourMapToggle').addEventListener('click', () => {
  const open = $('#tourMiniMap').classList.toggle('open');
  $('#tourMapToggle').classList.toggle('active', open);
  $('#tourMapToggle').setAttribute('aria-expanded', String(open));
  $('#tourMiniMap').setAttribute('aria-hidden', String(!open));
});
$('#tourMiniMap').addEventListener('click', () => {
  if (panoramaViewer) panoramaViewer.reset();
});
$('#tourFullscreen').addEventListener('click', async () => {
  try { if (!document.fullscreenElement) await $('#virtualTour').requestFullscreen(); else await document.exitFullscreen(); }
  catch (error) { console.warn('Fullscreen unavailable', error); }
});
$('#bookingForm').addEventListener('submit', event => {
  event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  try { const records = JSON.parse(localStorage.getItem('evara-demo-enquiries') || '[]'); records.push({...data,savedAt:new Date().toISOString()}); localStorage.setItem('evara-demo-enquiries',JSON.stringify(records)); }
  catch (error) { console.warn('Local enquiry could not be saved', error); }
  $('#bookingSuccess').hidden = false;
});
$('#bookingSuccess [data-close="booking"]').addEventListener('click', () => { $('#bookingSuccess').hidden = true; });

// Drag, pinch and wheel zoom are handled by the WebGL spherical panorama module.
window.addEventListener('keydown', event => { if (event.key === 'Escape') { closeTour(); closeDrawer(); closeBooking(); closeFloorPlan(); } });
$$('.view-tab').forEach(tab => tab.addEventListener('click', () => {
  if (tab.dataset.view === 'tour') openTour('lounge');
  if (tab.dataset.view === 'floorplan') openFloorPlan();
  if (tab.dataset.view === 'tower') { closeTour(); closeDrawer(); closeFloorPlan(); setActiveView('tower'); }
}));

