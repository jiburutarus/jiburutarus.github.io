/* Peta bagian Telusuri — MapLibre GL JS, basemap bergaya OSM Standard dari GeoJSON lokal. */
(() => {
  'use strict';

  const DATA_BBOX = [108.39, -6.71, 108.44, -6.635]; // barat, selatan, timur, utara
  const GLYPHS = 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf';
  const FONT = ['Noto Sans Regular'];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isTouch = window.matchMedia('(hover: none)').matches;

  const mapEl = document.getElementById('map');
  const fallback = document.getElementById('map-fallback');
  const listEl = document.getElementById('place-list');

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 5) => Number(n).toFixed(d).replace('-', '−');

  function showFallback(msg) {
    fallback.hidden = false;
    if (msg) fallback.querySelector('p').textContent = msg;
  }

  function webglOK() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  /* ---------- Gaya peta: meniru OSM Standard (openstreetmap-carto) ---------- */
  const LANDUSE_COLORS = [
    'residential', '#e0dfdf', 'farmland', '#eef0d5', 'farmyard', '#f5dcba',
    'meadow', '#cdebb0', 'grass', '#cdebb0', 'grassland', '#cdebb0', 'village_green', '#cdebb0', 'garden', '#cdebb0',
    'forest', '#add19e', 'wood', '#add19e', 'orchard', '#aedfa3', 'plantation', '#aedfa3', 'scrub', '#c8d7ab',
    'industrial', '#ebdbe8', 'railway', '#ebdbe8', 'commercial', '#f2dad9', 'retail', '#ffd6d1',
    'cemetery', '#aacbaf', 'park', '#c8facc', 'pitch', '#aae0cb', 'playground', '#dffce2',
    'sports_centre', '#dffce2', 'stadium', '#dffce2', 'recreation_ground', '#dffce2',
    'university', '#ffffe5', 'college', '#ffffe5', 'school', '#ffffe5', 'hospital', '#ffffe5',
    'place_of_worship', '#d0d0d0', 'religious', '#d0d0d0', 'construction', '#c7c7b4', 'brownfield', '#c7c7b4',
    'greenfield', '#f1eee8', 'military', '#f3e3dd', 'wetland', '#d6e8e0', 'quarry', '#c5c3c3', 'landfill', '#b6b592'
  ];

  const ROAD_FILL = [
    'motorway', '#e892a2', 'motorway_link', '#e892a2', 'trunk', '#f9b29c', 'trunk_link', '#f9b29c',
    'primary', '#fcd6a4', 'primary_link', '#fcd6a4', 'secondary', '#f7fabf', 'secondary_link', '#f7fabf',
    'pedestrian', '#dddde8', '#ffffff'
  ];
  const ROAD_CASING = [
    'motorway', '#dc2a67', 'motorway_link', '#dc2a67', 'trunk', '#c84e2f', 'trunk_link', '#c84e2f',
    'primary', '#a06b00', 'primary_link', '#a06b00', 'secondary', '#707d05', 'secondary_link', '#707d05',
    'tertiary', '#8f8f8f', 'tertiary_link', '#8f8f8f', '#bbbbbb'
  ];
  const ROAD_RANK = ['match', ['get', 'kind'],
    ['motorway', 'motorway_link'], 9, ['trunk', 'trunk_link'], 8, ['primary', 'primary_link'], 7,
    ['secondary', 'secondary_link'], 6, ['tertiary', 'tertiary_link'], 5,
    ['residential', 'unclassified', 'living_street'], 4, 'pedestrian', 3, 'service', 2, 1];
  // lebar jalan (px) pada zoom 12 dan 18
  const roadWidth = (z12, z18) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, z12, 18, z18];
  const W12 = ['match', ['get', 'kind'], ['motorway', 'trunk', 'primary'], 2.2, ['secondary'], 1.8, ['tertiary'], 1.4,
    ['residential', 'unclassified', 'living_street', 'pedestrian'], 0.6, 0.3];
  const W18 = ['match', ['get', 'kind'], ['motorway', 'trunk', 'primary'], 22, ['secondary'], 19, ['tertiary'], 17,
    ['residential', 'unclassified', 'living_street', 'pedestrian'], 13, ['service'], 7,
    ['motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'], 11, 6];
  const PATH_KINDS = ['footway', 'path', 'cycleway', 'steps', 'track'];

  /* Tepi data dibuat memudar: pita-pita persegi panjang membulat yang makin
     pekat ke arah batas bbox, berwarna sama dengan latar peta. Di luar bbox
     tertutup penuh, sehingga batas data tidak terlihat sebagai garis. */
  const PAPER = '#f2efe9';
  const FADE = 0.008;      // lebar pudar dalam derajat (~0,9 km)
  const FADE_STEPS = 14;
  function roundedRing(inset, radius) {
    const w = DATA_BBOX[0] + inset, s = DATA_BBOX[1] + inset, e = DATA_BBOX[2] - inset, n = DATA_BBOX[3] - inset;
    const r = Math.max(Math.min(radius, (e - w) / 2, (n - s) / 2), 0);
    const corners = [[e - r, s + r, -90], [e - r, n - r, 0], [w + r, n - r, 90], [w + r, s + r, 180]];
    const ring = [];
    corners.forEach(([cx, cy, a0]) => {
      for (let k = 0; k <= 6; k++) {
        const a = (a0 + k * 15) * Math.PI / 180;
        ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    });
    ring.push(ring[0]);
    return ring; // berlawanan arah jarum jam
  }
  const R0 = FADE * 1.6;
  const fadeFeatures = [{
    type: 'Feature', properties: { o: 1 },
    geometry: { type: 'Polygon', coordinates: [
      [[100, -15], [118, -15], [118, 2], [100, 2], [100, -15]],
      roundedRing(0, R0).reverse()
    ] }
  }];
  for (let i = 0; i < FADE_STEPS; i++) {
    const a = (i / FADE_STEPS) * FADE, b = ((i + 1) / FADE_STEPS) * FADE;
    const t = (i + 0.5) / FADE_STEPS;          // 0 = tepi bbox, 1 = bagian dalam
    const o = 1 - t * t * (3 - 2 * t);          // smoothstep
    fadeFeatures.push({
      type: 'Feature', properties: { o: +o.toFixed(3) },
      geometry: { type: 'Polygon', coordinates: [roundedRing(a, R0 - a), roundedRing(b, R0 - b).reverse()] }
    });
  }
  const edgeFade = { type: 'FeatureCollection', features: fadeFeatures };

  const ATTR = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

  const style = {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      landuse: { type: 'geojson', data: 'data/landuse.geojson', attribution: ATTR },
      water: { type: 'geojson', data: 'data/water.geojson' },
      roads: { type: 'geojson', data: 'data/roads.geojson' },
      buildings: { type: 'geojson', data: 'data/buildings.geojson' },
      mask: { type: 'geojson', data: edgeFade }
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': PAPER } },
      {
        id: 'landuse', type: 'fill', source: 'landuse',
        paint: { 'fill-color': ['match', ['get', 'kind'], ...LANDUSE_COLORS, 'rgba(0,0,0,0)'] }
      },
      {
        id: 'water-fill', type: 'fill', source: 'water', filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#aad3df' }
      },
      {
        id: 'water-line', type: 'line', source: 'water', filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#aad3df',
          'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12,
            ['match', ['get', 'kind'], 'river', 2, 'canal', 1.5, 0.7], 18,
            ['match', ['get', 'kind'], 'river', 24, 'canal', 14, 5]]
        }
      },
      {
        id: 'buildings', type: 'fill', source: 'buildings', minzoom: 13,
        paint: {
          'fill-color': '#d9d0c9',
          'fill-outline-color': '#c4b6ab',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 14.5, 1]
        }
      },
      {
        id: 'roads-path', type: 'line', source: 'roads', minzoom: 14,
        filter: ['in', ['get', 'kind'], ['literal', PATH_KINDS]],
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': ['match', ['get', 'kind'], 'track', '#996600', 'cycleway', '#0000ff', '#fa8072'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 18, 2.2],
          'line-dasharray': [2, 1.5]
        }
      },
      {
        id: 'roads-casing', type: 'line', source: 'roads',
        filter: ['!', ['in', ['get', 'kind'], ['literal', PATH_KINDS]]],
        layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ROAD_RANK },
        paint: {
          'line-color': ['match', ['get', 'kind'], ...ROAD_CASING],
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, ['+', W12, 0.8], 18, ['+', W18, 2.5]]
        }
      },
      {
        id: 'roads-fill', type: 'line', source: 'roads',
        filter: ['!', ['in', ['get', 'kind'], ['literal', PATH_KINDS]]],
        layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ROAD_RANK },
        paint: {
          'line-color': ['match', ['get', 'kind'], ...ROAD_FILL],
          'line-width': roadWidth(W12, W18)
        }
      },
      {
        id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings', minzoom: 13,
        layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'h'], 6], 3, '#e0d7ce', 12, '#d3c7bb', 30, '#bfb0a2'],
          'fill-extrusion-height': 0,
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.92,
          'fill-extrusion-vertical-gradient': true
        }
      },
      {
        id: 'road-labels', type: 'symbol', source: 'roads', minzoom: 15,
        filter: ['has', 'name'],
        layout: {
          'symbol-placement': 'line',
          'text-field': ['get', 'name'],
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10, 18, 13],
          'text-max-angle': 30,
          'symbol-sort-key': ['-', 10, ROAD_RANK]
        },
        paint: { 'text-color': '#333', 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.4 }
      },
      {
        id: 'edge-fade', type: 'fill', source: 'mask',
        paint: { 'fill-color': PAPER, 'fill-opacity': ['get', 'o'], 'fill-antialias': false }
      }
    ]
  };

  // Kelompok layer untuk panel
  const GROUPS = [
    { key: 'landuse', label: 'Penggunaan lahan', layers: ['landuse'], swatch: 'background:linear-gradient(90deg,#e0dfdf 33%,#eef0d5 33% 66%,#add19e 66%)' },
    { key: 'water', label: 'Air', layers: ['water-fill', 'water-line'], swatch: 'background:#aad3df' },
    { key: 'buildings', label: 'Bangunan', layers: ['buildings', 'buildings-3d'], swatch: 'background:#d9d0c9;border-color:#c4b6ab' },
    { key: 'roads', label: 'Jalan', layers: ['roads-path', 'roads-casing', 'roads-fill', 'road-labels'], swatch: 'background:#fcd6a4;border-color:#a06b00', line: true },
    { key: 'places', label: 'Titik lokasi', layers: [], swatch: 'background:var(--c-peta)', dot: true }
  ];

  /* ---------- Kontrol kustom ---------- */
  class HtmlControl {
    constructor(el) { this.el = el; }
    onAdd() { this.el.classList.add('maplibregl-ctrl'); return this.el; }
    onRemove() { this.el.remove(); }
  }

  /* ---------- Inisialisasi ---------- */
  async function init() {
    if (!window.maplibregl) { showFallback('Pustaka peta (MapLibre GL JS) gagal dimuat dari CDN.'); return; }
    if (!webglOK()) { showFallback('Browser ini tidak mendukung WebGL sehingga peta tidak dapat ditampilkan.'); return; }

    let placesDoc;
    try {
      const r = await fetch('places.json');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      placesDoc = await r.json();
    } catch (e) {
      showFallback('places.json gagal dimuat (' + e.message + '). Jalankan lewat server lokal — lihat README.');
      return;
    }
    const cats = placesDoc.categories || {};
    const places = (placesDoc.places || []).filter((p) => Number.isFinite(+p.lat) && Number.isFinite(+p.lng));
    const initialPlaces = places.filter((p) => p.initial);
    const startSet = initialPlaces.length ? initialPlaces : places.slice(0, 2);

    const boundsOf = (list) => list.reduce((b, p) => b.extend([+p.lng, +p.lat]),
      new maplibregl.LngLatBounds([+list[0].lng, +list[0].lat], [+list[0].lng, +list[0].lat]));
    const startBounds = boundsOf(startSet);
    const allBounds = boundsOf(places);
    const pad = () => (mapEl.clientWidth < 640
      ? { top: 110, bottom: 70, left: 40, right: 40 }
      : { top: 110, bottom: 80, left: 120, right: 260 });

    const map = new maplibregl.Map({
      container: mapEl,
      style,
      bounds: startBounds,
      fitBoundsOptions: { padding: pad(), maxZoom: 16.5 },
      // Batasi geser & zoom out agar kamera tetap di sekitar data.
      maxBounds: [[DATA_BBOX[0] - 0.02, DATA_BBOX[1] - 0.012], [DATA_BBOX[2] + 0.02, DATA_BBOX[3] + 0.012]],
      minZoom: 13,
      maxZoom: 19,
      maxPitch: 70,
      attributionControl: false,
      cooperativeGestures: isTouch,
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': 'Tahan Ctrl sambil menggulir untuk memperbesar peta',
        'CooperativeGesturesHandler.MacHelpText': 'Tahan ⌘ sambil menggulir untuk memperbesar peta',
        'CooperativeGesturesHandler.MobileHelpText': 'Gunakan dua jari untuk menggeser peta',
        'NavigationControl.ZoomIn': 'Perbesar',
        'NavigationControl.ZoomOut': 'Perkecil',
        'NavigationControl.ResetBearing': 'Kembalikan arah utara',
        'ScaleControl.Meters': 'm',
        'ScaleControl.Kilometers': 'km'
      }
    });
    window.portfolioMap = map; // memudahkan debug di konsol

    map.on('error', (e) => {
      // Gagal memuat font label jalan tidak boleh mengganggu peta.
      if (e && e.error) console.warn('[peta]', e.error.message || e.error);
    });

    /* --- toolbar aksi (kiri atas) --- */
    const toolbar = document.createElement('div');
    toolbar.className = 'map-panel map-toolbar';
    toolbar.innerHTML = `
      <button type="button" class="map-btn map-btn--primary" id="btn-wide" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
        <span>Lihat lebih luas</span>
      </button>
      <button type="button" class="map-btn" id="btn-3d" aria-pressed="false" aria-label="Ubah ke tampilan 3D">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/></svg>
        <span>3D</span>
      </button>`;
    map.addControl(new HtmlControl(toolbar), 'top-left');

    /* --- panel layer (kanan atas) --- */
    const panel = document.createElement('details');
    panel.className = 'map-panel layer-panel';
    panel.open = mapEl.clientWidth >= 640;
    panel.innerHTML = `<summary>Layer</summary><fieldset><legend class="sr-only" hidden>Tampilkan layer</legend>${
      GROUPS.map((g) => `<label><input type="checkbox" data-group="${g.key}" checked>
        <span class="swatch${g.line ? ' swatch--line' : ''}${g.dot ? ' swatch--dot' : ''}" style="${g.swatch}"></span>${g.label}</label>`).join('')
    }</fieldset>`;
    map.addControl(new HtmlControl(panel), 'top-right');

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

    /* --- koordinat kursor (kiri bawah) --- */
    const coords = document.createElement('div');
    coords.className = 'map-panel coords';
    coords.setAttribute('aria-live', 'off');
    map.addControl(new HtmlControl(coords), 'bottom-left');
    const setCoords = (ll, label) => {
      coords.textContent = `${label} ${fmt(ll.lat)}, ${fmt(ll.lng)} · z${map.getZoom().toFixed(1)}`;
    };
    setCoords(map.getCenter(), 'Pusat');
    map.on('mousemove', (e) => setCoords(e.lngLat, 'Kursor'));
    map.on('mouseout', () => setCoords(map.getCenter(), 'Pusat'));
    map.on('move', () => { if (isTouch) setCoords(map.getCenter(), 'Pusat'); });
    map.on('zoomend', () => { if (!coords.textContent.startsWith('Kursor')) setCoords(map.getCenter(), 'Pusat'); });

    /* --- penanda titik --- */
    const markers = new Map();
    let openPopup = null;

    function makeMarker(p) {
      const cat = cats[p.category] || { label: p.category || 'Titik', color: '#0ea5e9' };
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin';
      el.style.setProperty('--pc', cat.color);
      el.setAttribute('aria-label', `${p.name} (${cat.label})`);
      el.innerHTML = `<span class="pin-inner"></span><span class="pin-label">${esc(p.name)}</span>`;

      const popup = new maplibregl.Popup({ offset: [0, -46], maxWidth: '240px', focusAfterOpen: false })
        .setHTML(`
          <div class="popup-cat" style="color:${esc(cat.color)}">${esc(cat.label)}</div>
          <div class="popup-title">${esc(p.name)}</div>
          ${p.description ? `<p class="popup-desc">${esc(p.description)}</p>` : ''}
          <div class="popup-coord">${fmt(p.lat, 6)}, ${fmt(p.lng, 6)}</div>
          <button type="button" class="popup-zoom">Perbesar ke titik ini</button>`);
      popup.on('open', () => {
        el.classList.add('is-open');
        openPopup = popup;
        popup.getElement().querySelector('.popup-zoom').addEventListener('click', () => {
          map.flyTo({ center: [+p.lng, +p.lat], zoom: 18, duration: reduceMotion.matches ? 0 : 1400, essential: true });
        });
      });
      popup.on('close', () => el.classList.remove('is-open'));

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] })
        .setLngLat([+p.lng, +p.lat])
        .setPopup(popup);
      return marker;
    }

    places.forEach((p) => markers.set(p.id || p.name, { place: p, marker: makeMarker(p), shown: false }));
    const placesVisible = () => panel.querySelector('[data-group="places"]').checked;

    function showMarker(rec, animate) {
      if (rec.shown) return;
      rec.marker.addTo(map);
      rec.shown = true;
      const el = rec.marker.getElement();
      el.style.display = placesVisible() ? '' : 'none';
      if (animate && !reduceMotion.matches) {
        el.classList.add('is-dropping', 'show-label');
        setTimeout(() => el.classList.remove('is-dropping'), 1200);
        setTimeout(() => el.classList.remove('show-label'), 1800);
      }
      updateList();
    }
    function hideMarker(rec) {
      if (!rec.shown) return;
      rec.marker.getPopup().remove();
      rec.marker.remove();
      rec.shown = false;
      updateList();
    }

    /* --- daftar titik di bawah peta --- */
    function updateList() {
      listEl.querySelectorAll('li').forEach((li) => {
        li.classList.toggle('is-pending', !markers.get(li.dataset.id).shown);
      });
    }
    listEl.innerHTML = '';
    places.forEach((p) => {
      const cat = cats[p.category] || { color: '#0ea5e9' };
      const li = document.createElement('li');
      li.dataset.id = p.id || p.name;
      li.innerHTML = `<button type="button"><span class="dot" style="background:${esc(cat.color)}"></span>${esc(p.name)}</button>`;
      li.querySelector('button').addEventListener('click', () => {
        const rec = markers.get(li.dataset.id);
        showMarker(rec, true);
        if (!placesVisible()) panel.querySelector('[data-group="places"]').click();
        if (openPopup) openPopup.remove();
        mapEl.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
        map.flyTo({ center: [+p.lng, +p.lat], zoom: Math.max(map.getZoom(), 16.5), duration: reduceMotion.matches ? 0 : 1600, essential: true });
        map.once('moveend', () => { if (!rec.marker.getPopup().isOpen()) rec.marker.togglePopup(); });
      });
      listEl.appendChild(li);
    });

    /* --- Lihat lebih luas --- */
    const btnWide = toolbar.querySelector('#btn-wide');
    let wide = false;
    let revealTimers = [];

    function flyToBounds(bounds, duration) {
      const cam = map.cameraForBounds(bounds, { padding: pad(), maxZoom: 16.5 });
      if (reduceMotion.matches) map.jumpTo(cam);
      else map.flyTo({ ...cam, duration, curve: 1.6, essential: true });
    }

    btnWide.addEventListener('click', () => {
      revealTimers.forEach(clearTimeout);
      revealTimers = [];
      if (openPopup) openPopup.remove();
      wide = !wide;
      btnWide.setAttribute('aria-pressed', String(wide));
      btnWide.querySelector('span').textContent = wide ? 'Kembali ke awal' : 'Lihat lebih luas';

      if (wide) {
        btnWide.disabled = true;
        // urutkan titik lain dari yang terdekat ke titik awal
        const origin = startBounds.getCenter();
        const rest = [...markers.values()].filter((r) => !r.shown)
          .sort((a, b) => origin.distanceTo(new maplibregl.LngLat(+a.place.lng, +a.place.lat)) -
                          origin.distanceTo(new maplibregl.LngLat(+b.place.lng, +b.place.lat)));
        const reveal = () => {
          if (reduceMotion.matches) { rest.forEach((r) => showMarker(r, false)); btnWide.disabled = false; return; }
          rest.forEach((r, i) => revealTimers.push(setTimeout(() => showMarker(r, true), 150 + i * 420)));
          revealTimers.push(setTimeout(() => { btnWide.disabled = false; }, 150 + rest.length * 420));
        };
        flyToBounds(allBounds, 2600);
        if (reduceMotion.matches) reveal();
        else map.once('moveend', reveal);
      } else {
        markers.forEach((r) => { if (!r.place.initial) hideMarker(r); });
        flyToBounds(startBounds, 2000);
      }
    });

    /* --- 2D / 3D --- */
    const btn3d = toolbar.querySelector('#btn-3d');
    let is3d = false;
    let liftAnim = 0;
    const HEIGHT = ['coalesce', ['get', 'h'], 6];
    const buildingsOn = () => panel.querySelector('[data-group="buildings"]').checked;

    function setLift(f) {
      map.setPaintProperty('buildings-3d', 'fill-extrusion-height', f >= 1 ? HEIGHT : ['*', f, HEIGHT]);
    }
    function animateLift(from, to, done) {
      cancelAnimationFrame(liftAnim);
      if (reduceMotion.matches) { setLift(to); if (done) done(); return; }
      const t0 = performance.now();
      const dur = 700;
      let last = -1;
      const step = (now) => {
        const t = Math.min((now - t0) / dur, 1);
        const e = 1 - Math.pow(1 - t, 3);
        const f = Math.round((from + (to - from) * e) * 20) / 20; // 20 langkah agar ringan
        if (f !== last) { setLift(f); last = f; }
        if (t < 1) liftAnim = requestAnimationFrame(step);
        else if (done) done();
      };
      liftAnim = requestAnimationFrame(step);
    }
    function apply3dVisibility() {
      const on = buildingsOn();
      map.setLayoutProperty('buildings', 'visibility', on && !is3d ? 'visible' : 'none');
      map.setLayoutProperty('buildings-3d', 'visibility', on && is3d ? 'visible' : 'none');
    }

    btn3d.addEventListener('click', () => {
      is3d = !is3d;
      btn3d.setAttribute('aria-pressed', String(is3d));
      btn3d.setAttribute('aria-label', is3d ? 'Ubah ke tampilan 2D' : 'Ubah ke tampilan 3D');
      btn3d.querySelector('span').textContent = is3d ? '2D' : '3D';
      const dur = reduceMotion.matches ? 0 : 1200;
      if (is3d) {
        setLift(0);
        apply3dVisibility();
        map.easeTo({ pitch: 60, bearing: -20, zoom: Math.max(map.getZoom(), 16), duration: dur, essential: true });
        animateLift(0, 1);
      } else {
        animateLift(1, 0, () => apply3dVisibility());
        map.easeTo({ pitch: 0, bearing: 0, duration: dur, essential: true });
      }
    });

    /* --- panel layer --- */
    panel.addEventListener('change', (ev) => {
      const key = ev.target.dataset.group;
      const g = GROUPS.find((x) => x.key === key);
      if (!g) return;
      const vis = ev.target.checked;
      if (key === 'places') {
        markers.forEach((r) => { if (r.shown) r.marker.getElement().style.display = vis ? '' : 'none'; });
        if (!vis && openPopup) openPopup.remove();
        return;
      }
      if (key === 'buildings') { apply3dVisibility(); return; }
      g.layers.forEach((id) => map.setLayoutProperty(id, 'visibility', vis ? 'visible' : 'none'));
    });

    map.on('load', () => {
      startSet.forEach((p) => showMarker(markers.get(p.id || p.name), true));
    });
  }

  // Muat peta hanya saat bagian Telusuri mendekati layar, agar halaman awal cepat.
  const start = () => { init().catch((e) => { console.error(e); showFallback(); }); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: '600px 0px' });
    io.observe(mapEl);
  } else {
    start();
  }
})();
