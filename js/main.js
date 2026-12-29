/* Portofolio — hero X, reveal saat scroll, kartu proyek. */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const noHover = window.matchMedia('(hover: none)');

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------- Topbar & navigasi aktif ---------- */
  const topbar = document.querySelector('.topbar');
  const navLinks = [...document.querySelectorAll('.topnav a')];
  const onScrollTopbar = () => topbar.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScrollTopbar, { passive: true });
  onScrollTopbar();

  if ('IntersectionObserver' in window) {
    const sectionObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach((s) => sectionObs.observe(s));
  }

  /* ---------- Hero X ---------- */
  const xmark = document.getElementById('xmark');
  const wings = [...xmark.querySelectorAll('.wing')];

  // HP / layar sentuh: ketuk pertama membuka lapisan, ketuk kedua menuju bagian.
  wings.forEach((wing) => {
    wing.addEventListener('click', (ev) => {
      if (!noHover.matches) return;
      if (!wing.classList.contains('is-active')) {
        ev.preventDefault();
        wings.forEach((w) => w.classList.toggle('is-active', w === wing));
      } else {
        wing.classList.remove('is-active');
      }
    });
  });
  document.addEventListener('click', (ev) => {
    if (!xmark.contains(ev.target)) wings.forEach((w) => w.classList.remove('is-active'));
  });
  xmark.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') wings.forEach((w) => w.classList.remove('is-active'));
  });

  // Scroll: sayap merenggang perlahan saat hero digulir keluar layar.
  const hero = document.getElementById('hero');
  let ticking = false;
  const updateSpread = () => {
    ticking = false;
    if (reduceMotion.matches) { xmark.style.setProperty('--spread', '0px'); return; }
    const h = hero.offsetHeight || 1;
    const p = Math.min(Math.max(window.scrollY / h, 0), 1);
    xmark.style.setProperty('--spread', (p * 60).toFixed(1) + 'px');
    xmark.style.opacity = String(1 - p * 0.6);
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(updateSpread); }
  }, { passive: true });
  updateSpread();

  /* ---------- Reveal saat scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          obs.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach((el) => obs.observe(el));
  }
  window.observeReveal = (el, delay = 0) => {
    el.classList.add('reveal');
    el.style.transitionDelay = reduceMotion.matches ? '0ms' : delay + 'ms';
    if (reduceMotion.matches || !('IntersectionObserver' in window)) { el.classList.add('is-visible'); return; }
    const o = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); o.disconnect(); } });
    }, { threshold: 0.08 });
    o.observe(el);
  };

  /* ---------- Proyek ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^(https?:|mailto:|#|\.?\/|assets\/|dokumen\/)/i.test(u || '') ? u : '');

  const cardsEl = document.getElementById('project-cards');
  const filtersEl = document.getElementById('project-filters');
  const orgsEl = document.getElementById('org-list');
  const dialog = document.getElementById('project-dialog');
  const dialogBody = document.getElementById('dialog-body');

  const accents = ['var(--c-peta)', 'var(--c-proyek)', 'var(--c-kontak)', 'var(--c-tentang)'];
  const catsOf = (p) => [].concat(p.category || []);   // satu proyek boleh punya beberapa kategori
  const medalIcon = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 4h10l6 18H26zM44 4H34l-6 18h10z" opacity=".55"/><path fill-rule="evenodd" d="M32 20a20 20 0 1 1 0 40 20 20 0 0 1 0-40zm0 8-3.700 7.500-8.300 1.200 6 5.800-1.400 8.300L32 46.900l7.400 3.900L38 42.500l6-5.800-8.300-1.200z"/></svg>';
  const caseIcon = '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill-rule="evenodd" d="M24 8h16a6 6 0 0 1 6 6v4h-6v-4H24v4h-6v-4a6 6 0 0 1 6-6z" opacity=".55"/><path d="M10 18h44a6 6 0 0 1 6 6v8H37v-3H27v3H4v-8a6 6 0 0 1 6-6zM4 36h23v4h10v-4h23v14a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z"/></svg>';
  const fileType = (f) => (String(f).split('.').pop() || '').toUpperCase();

  function renderProjects(projects, categories, orgs) {
    const color = Object.fromEntries(categories.map((c, i) => [c.id, accents[i % accents.length]]));
    const label = Object.fromEntries(categories.map((c) => [c.id, c.label]));

    const empty = document.createElement('p');
    empty.className = 'cards-empty';
    empty.hidden = true;

    // Kategori tetap tampil walau belum berisi, dengan keterangan "menyusul".
    filtersEl.innerHTML = '';
    [{ id: '', label: 'Semua' }, ...categories].forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = c.label;
      b.setAttribute('aria-pressed', String(!c.id));
      b.addEventListener('click', () => {
        filtersEl.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        let shown = 0;
        cardsEl.querySelectorAll('.card').forEach((card) => {
          const hide = Boolean(c.id) && !card.dataset.cat.split(' ').includes(c.id);
          card.classList.toggle('is-hidden', hide);
          if (!hide) shown += 1;
        });
        const showOrgs = orgs.length > 0 && (!c.id || c.id === 'organisasi');
        orgsEl.hidden = !showOrgs;
        orgsEl.classList.toggle('is-alone', c.id === 'organisasi');
        if (showOrgs) shown += 1;
        empty.textContent = `${c.label} belum diisi. Segera menyusul.`;
        empty.hidden = shown > 0;
      });
      filtersEl.appendChild(b);
    });

    cardsEl.innerHTML = '';
    projects.forEach((p, idx) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.cat = catsOf(p).join(' ');
      card.style.setProperty('--accent', color[catsOf(p)[0]] || 'var(--c-proyek)');
      const image = safeUrl(p.image);
      const main = (p.documents || []).find((d) => d.file);
      const link = safeUrl(main ? main.file : p.link);
      const hasDetail = Boolean(p.description || (p.documents || []).length);
      card.innerHTML = `
        <div class="card-media${image ? '' : ' card-media--plain'}">
          ${image ? `<img src="${esc(image)}" alt="" width="800" height="450" loading="lazy">` : catsOf(p).includes('penghargaan') ? medalIcon : caseIcon}
          ${p.result || p.status ? `<span class="card-result">${esc(p.result || p.status)}</span>` : ''}
        </div>
        <div class="card-top">
          <span class="card-cat">${esc(p.event || label[catsOf(p)[0]])}</span>
          <span class="card-year">${esc(p.year)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.summary)}</p>
        <ul class="tags">${(p.tags || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="card-actions">
          ${hasDetail ? `<button type="button" class="btn" aria-label="Detail ${esc(p.title)}">Detail</button>` : ''}
          ${link ? `<a class="btn btn--ghost" href="${esc(link)}" target="_blank" rel="noopener">${main ? `Buka ${esc(fileType(main.file))}` : 'Buka'}</a>` : ''}
        </div>`;
      if (hasDetail) card.querySelector('button').addEventListener('click', () => openProject(p, card, label[catsOf(p)[0]]));
      attachTilt(card);
      cardsEl.appendChild(card);
      window.observeReveal(card, (idx % 3) * 90);
    });
    cardsEl.appendChild(empty);
    renderOrgs(orgs);
  }

  // Organisasi & kepanitiaan: daftar per tahun, urutan mengikuti projects.json.
  function renderOrgs(orgs) {
    if (!orgs.length) return;
    const years = [...new Set(orgs.map((o) => o.year))];
    orgsEl.innerHTML = `<h3>Organisasi dan kepanitiaan</h3>` + years.map((y) => `
      <div class="org-year">
        <h4>${esc(y)}</h4>
        <ul>${orgs.filter((o) => o.year === y).map((o) => `<li><strong>${esc(o.role)}</strong><span>${esc(o.org)}</span>${o.period ? `<span class="org-period">${esc(o.period)}</span>` : ''}${(o.details || []).length ? `<ul class="org-details">${o.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>
      </div>`).join('');
    orgsEl.hidden = false;
  }

  // Galeri gambar (opsional): satu pratinjau besar dan deretan gambar kecil per kelompok.
  function galleryHtml(items) {
    const groups = [...new Set(items.map((g) => g.group || 'Galeri'))];
    return `
      <figure class="gallery-main">
        <a target="_blank" rel="noopener"><img width="2000" height="1414" alt=""></a>
        <figcaption>
          <span aria-live="polite"><strong></strong><small></small></span>
          <button type="button" class="gallery-nav" data-step="-1" aria-label="Gambar sebelumnya">‹</button>
          <button type="button" class="gallery-nav" data-step="1" aria-label="Gambar berikutnya">›</button>
        </figcaption>
      </figure>` + groups.map((g) => `
      <h4>${esc(g)}</h4>
      <div class="gallery-thumbs">${items.map((it, i) => ((it.group || 'Galeri') === g ? `<button type="button" data-i="${i}"><img src="${esc(safeUrl(it.thumb) || it.file)}" alt="" width="124" height="120" loading="lazy"><span>${esc(it.title)}</span></button>` : '')).join('')}</div>`).join('');
  }

  function bindGallery(items) {
    const main = dialogBody.querySelector('.gallery-main');
    const link = main.querySelector('a');
    const img = main.querySelector('img');
    const thumbs = [...dialogBody.querySelectorAll('.gallery-thumbs button')];
    let cur = 0;
    const show = (i) => {
      cur = (i + items.length) % items.length;
      const it = items[cur];
      img.src = it.file;
      img.alt = it.title;
      link.href = it.file;
      link.setAttribute('aria-label', `Buka ${it.title} ukuran penuh`);
      main.querySelector('strong').textContent = it.title;
      main.querySelector('small').textContent = `${cur + 1} dari ${items.length} · ketuk gambar untuk ukuran penuh`;
      thumbs.forEach((t) => t.setAttribute('aria-pressed', String(Number(t.dataset.i) === cur)));
    };
    thumbs.forEach((t) => t.addEventListener('click', () => {
      show(Number(t.dataset.i));
      main.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }));
    main.querySelectorAll('.gallery-nav').forEach((b) => b.addEventListener('click', () => show(cur + Number(b.dataset.step))));
    show(0);
  }

  function openProject(p, card, catLabel) {
    const link = safeUrl(p.link);
    const docs = (p.documents || []).filter((d) => safeUrl(d.file) || (d.preview || []).length);
    const gallery = (p.gallery || []).filter((g) => safeUrl(g.file));
    dialog.classList.toggle('has-gallery', gallery.length > 0);
    dialogBody.innerHTML = `
      <span class="card-cat" style="color:${card.style.getPropertyValue('--accent')}">${esc(p.event || catLabel)} · ${esc(p.period || p.year)}</span>
      <h3 id="dialog-title">${esc(p.title)}</h3>
      <p>${esc(p.description || p.summary)}</p>
      ${(p.highlights || []).length ? `<ul class="highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      ${p.team ? `<p class="dialog-team"><strong>Tim:</strong> ${esc(p.team)}</p>` : ''}
      ${gallery.length ? galleryHtml(gallery) : ''}
      ${p.note ? `<p class="dialog-note">${esc(p.note)}</p>` : ''}
      ${[...new Set(docs.map((d) => d.group || 'Dokumen'))].map((g) => `<h4>${esc(g)}</h4><ul class="docs">${docs.filter((d) => (d.group || 'Dokumen') === g).map((d) => (d.preview ? `<li><button type="button" data-preview="${docs.indexOf(d)}">${esc(d.label)}<span>Pratinjau${d.pages ? ` · ${esc(d.pages)} ${esc(d.unit || 'halaman')}` : ''}</span></button></li>` : `<li><a href="${esc(d.file)}" target="_blank" rel="noopener">${esc(d.label)}<span>${esc(fileType(d.file))}${d.size ? ' · ' + esc(d.size) : ''}</span></a></li>`)).join('')}</ul>`).join('')}
      ${link ? `<div class="card-actions"><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Lihat proyek</a></div>` : ''}`;
    if (gallery.length) bindGallery(gallery);
    dialogBody.querySelectorAll('[data-preview]').forEach((b) => b.addEventListener('click', () => openPreview(docs[Number(b.dataset.preview)])));
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  // Dokumen terbatas: hanya beberapa halaman pratinjau yang ada di situs, sisanya lewat kontak.
  const previewDialog = document.getElementById('preview-dialog');
  function openPreview(d) {
    const unit = d.unit || 'halaman';
    const pages = d.preview.map(safeUrl).filter(Boolean);
    const mail = document.querySelector('#kontak a[href^="mailto:"]');
    const href = mail ? `${mail.getAttribute('href')}?subject=${encodeURIComponent('Permintaan dokumen: ' + d.label)}` : '#kontak';
    document.getElementById('preview-body').innerHTML = `
      <span class="card-cat">Pratinjau · ${pages.length} dari ${esc(d.pages)} ${esc(unit)}</span>
      <h3 id="preview-title">${esc(d.label)}</h3>
      <div class="preview-pages">${pages.map((f, i) => `<img src="${esc(f)}" alt="Pratinjau ${esc(d.label)}, gambar ${i + 1}">`).join('')}</div>
      <div class="preview-cta">
        <p><strong>Versi lengkap tidak dipublikasikan.</strong> Untuk melihatnya, hubungi Jiburutaru.</p>
        <a class="btn" href="${esc(href)}">Hubungi Jiburutaru</a>
      </div>`;
    if (typeof previewDialog.showModal === 'function') previewDialog.showModal();
    else previewDialog.setAttribute('open', '');
    previewDialog.scrollTop = 0;
  }
  previewDialog.addEventListener('click', (ev) => { if (ev.target === previewDialog) previewDialog.close(); });
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });

  function attachTilt(card) {
    card.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse' || reduceMotion.matches) return;
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width;
      const y = (ev.clientY - r.top) / r.height;
      card.classList.add('is-tilting');
      card.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }

  fetch('projects.json')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => renderProjects(d.projects || [], d.categories || [], d.organizations || []))
    .catch((err) => {
      cardsEl.innerHTML = `<p class="muted">Proyek gagal dimuat (${esc(err.message)}). Jika membuka file langsung, jalankan server lokal — lihat README.</p>`;
    });
})();
