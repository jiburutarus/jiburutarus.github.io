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
  const dialog = document.getElementById('project-dialog');
  const dialogBody = document.getElementById('dialog-body');

  const accents = ['var(--c-peta)', 'var(--c-proyek)', 'var(--c-kontak)', 'var(--c-tentang)'];
  const fileType = (f) => (String(f).split('.').pop() || '').toUpperCase();

  function renderProjects(projects, categories) {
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
          const hide = Boolean(c.id) && card.dataset.cat !== c.id;
          card.classList.toggle('is-hidden', hide);
          if (!hide) shown += 1;
        });
        empty.textContent = `${c.label} belum diisi. Segera menyusul.`;
        empty.hidden = shown > 0;
      });
      filtersEl.appendChild(b);
    });

    cardsEl.innerHTML = '';
    projects.forEach((p, idx) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.cat = p.category || '';
      card.style.setProperty('--accent', color[p.category] || 'var(--c-proyek)');
      const image = safeUrl(p.image);
      const main = (p.documents || [])[0];
      const link = safeUrl(main ? main.file : p.link);
      card.innerHTML = `
        ${image ? `<div class="card-media"><img src="${esc(image)}" alt="" width="800" height="450" loading="lazy">${p.result ? `<span class="card-result">${esc(p.result)}</span>` : ''}</div>` : ''}
        <div class="card-top">
          <span class="card-cat">${esc(p.event || label[p.category])}</span>
          <span class="card-year">${esc(p.year)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.summary)}</p>
        <ul class="tags">${(p.tags || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="card-actions">
          <button type="button" class="btn" aria-label="Detail ${esc(p.title)}">Detail</button>
          ${link ? `<a class="btn btn--ghost" href="${esc(link)}" target="_blank" rel="noopener">${main ? `Buka ${esc(fileType(main.file))}` : 'Buka'}</a>` : ''}
        </div>`;
      card.querySelector('button').addEventListener('click', () => openProject(p, card, label[p.category]));
      attachTilt(card);
      cardsEl.appendChild(card);
      window.observeReveal(card, (idx % 3) * 90);
    });
    cardsEl.appendChild(empty);
  }

  function openProject(p, card, catLabel) {
    const link = safeUrl(p.link);
    const docs = (p.documents || []).filter((d) => safeUrl(d.file));
    dialogBody.innerHTML = `
      <span class="card-cat" style="color:${card.style.getPropertyValue('--accent')}">${esc(p.event || catLabel)} · ${esc(p.year)}</span>
      <h3 id="dialog-title">${esc(p.title)}</h3>
      <p>${esc(p.description || p.summary)}</p>
      ${(p.highlights || []).length ? `<ul class="highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      ${p.team ? `<p class="dialog-team"><strong>Tim:</strong> ${esc(p.team)}</p>` : ''}
      ${docs.length ? `<h4>Dokumen</h4><ul class="docs">${docs.map((d) => `<li><a href="${esc(d.file)}" target="_blank" rel="noopener">${esc(d.label)}<span>${esc(fileType(d.file))}${d.size ? ' · ' + esc(d.size) : ''}</span></a></li>`).join('')}</ul>` : ''}
      ${link ? `<div class="card-actions"><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Lihat proyek</a></div>` : ''}`;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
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
    .then((d) => renderProjects(d.projects || [], d.categories || []))
    .catch((err) => {
      cardsEl.innerHTML = `<p class="muted">Proyek gagal dimuat (${esc(err.message)}). Jika membuka file langsung, jalankan server lokal — lihat README.</p>`;
    });
})();
