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
  const safeUrl = (u) => (/^(https?:|mailto:|#|\.?\/)/i.test(u || '') ? u : '');

  const cardsEl = document.getElementById('project-cards');
  const filtersEl = document.getElementById('project-filters');
  const dialog = document.getElementById('project-dialog');
  const dialogBody = document.getElementById('dialog-body');

  const accents = ['var(--c-tentang)', 'var(--c-proyek)', 'var(--c-peta)', 'var(--c-kontak)'];

  function renderProjects(projects) {
    const cats = [...new Set(projects.map((p) => p.category).filter(Boolean))];
    const catColor = Object.fromEntries(cats.map((c, i) => [c, accents[i % accents.length]]));

    filtersEl.innerHTML = '';
    ['Semua', ...cats].forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = c;
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', () => {
        filtersEl.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        cardsEl.querySelectorAll('.card').forEach((card) => {
          card.classList.toggle('is-hidden', i !== 0 && card.dataset.cat !== c);
        });
      });
      filtersEl.appendChild(b);
    });

    cardsEl.innerHTML = '';
    projects.forEach((p, idx) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.cat = p.category || '';
      card.style.setProperty('--accent', catColor[p.category] || 'var(--c-proyek)');
      const link = safeUrl(p.link);
      card.innerHTML = `
        <div class="card-top">
          <span class="card-cat">${esc(p.category)}</span>
          <span class="card-year">${p.sample ? '<span class="badge-sample">contoh</span> ' : ''}${esc(p.year)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.summary)}</p>
        <ul class="tags">${(p.tags || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="card-actions">
          <button type="button" class="btn" data-open="${idx}">Detail</button>
          ${link ? `<a class="btn btn--ghost" href="${esc(link)}" ${link.startsWith('#') ? '' : 'target="_blank" rel="noopener"'}>Buka ↗</a>` : ''}
        </div>`;
      card.querySelector('[data-open]').addEventListener('click', () => openProject(p, card));
      attachTilt(card);
      cardsEl.appendChild(card);
      window.observeReveal(card, (idx % 3) * 90);
    });
  }

  function openProject(p, card) {
    const link = safeUrl(p.link);
    const repo = safeUrl(p.repo);
    dialogBody.innerHTML = `
      <span class="card-cat" style="color:${card.style.getPropertyValue('--accent')}">${esc(p.category)} · ${esc(p.year)}</span>
      <h3 id="dialog-title">${esc(p.title)}</h3>
      <p>${esc(p.description || p.summary)}</p>
      ${(p.highlights || []).length ? `<ul class="highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      <ul class="tags">${(p.tags || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="card-actions">
        ${link ? `<a class="btn" href="${esc(link)}" ${link.startsWith('#') ? 'data-close' : 'target="_blank" rel="noopener"'}>Lihat proyek</a>` : ''}
        ${repo ? `<a class="btn btn--ghost" href="${esc(repo)}" target="_blank" rel="noopener">Kode sumber</a>` : ''}
      </div>`;
    dialogBody.querySelectorAll('[data-close]').forEach((a) => a.addEventListener('click', () => dialog.close()));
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
    .then((d) => renderProjects(Array.isArray(d) ? d : d.projects || []))
    .catch((err) => {
      cardsEl.innerHTML = `<p class="muted">Proyek gagal dimuat (${esc(err.message)}). Jika membuka file langsung, jalankan server lokal — lihat README.</p>`;
    });
})();
