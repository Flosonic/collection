/* Pixelthèque – confort smartphone : barre ovale, bouton +, feuille Wishlist, filtres repliables. */
(function () {
  'use strict';
  const mq = window.matchMedia('(max-width:860px)');
  const $ = (s) => document.querySelector(s);
  const bar = document.createElement('nav');
  bar.id = 'tabbar'; bar.setAttribute('aria-label', 'Navigation');
  bar.innerHTML = '<button data-t="home"><i>🏠</i>Accueil</button><button data-t="all"><i>🗂</i>Collection</button><button data-t="search"><i>🔎</i>Recherche</button><button data-t="wish"><i>🎁</i>Wishlist</button><button data-t="more"><i>☰</i>Menu</button>';
  document.body.appendChild(bar);
  /* bouton + flottant et son menu */
  const shade = document.createElement('div'); shade.className = 'fabshade'; shade.style.display = 'none';
  const menu = document.createElement('div'); menu.className = 'fabmenu';
  menu.innerHTML = '<button data-a="new-game"><span>🎮</span>Nouveau jeu</button><button data-a="new-console"><span>🕹️</span>Nouvelle console</button><button data-a="new-wishlist"><span>🎁</span>Nouvelle wishlist</button>';
  const fab = document.createElement('button'); fab.className = 'fab'; fab.setAttribute('aria-label', 'Ajouter'); fab.textContent = '+';
  document.body.append(shade, menu, fab);
  const readonly = () => document.body.classList.contains('ro');
  const closeFab = () => { fab.classList.remove('open'); menu.classList.remove('show'); shade.style.display = 'none'; };
  fab.addEventListener('click', () => {
    if (menu.classList.contains('show')) return closeFab();
    fab.classList.add('open'); menu.classList.add('show'); shade.style.display = 'block';
  });
  shade.addEventListener('click', closeFab);
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    closeFab();
    if (b.dataset.a === 'new-wishlist') { const t = document.querySelector('#sidebar [data-act="new-wishlist"]'); if (t) t.click(); return; }
    const t = document.querySelector('.topbtns [data-act="' + b.dataset.a + '"]'); if (t) t.click();
  });
  function syncFab() { const hide = readonly() || (document.querySelector('.topbtns [data-act="new-game"]') || {}).offsetParent === undefined && false; fab.style.display = readonly() ? 'none' : ''; }
  /* feuille Wishlist (plusieurs listes) */
  const sheet = document.createElement('div'); sheet.className = 'wsheet';
  const wshade = document.createElement('div'); wshade.className = 'fabshade'; wshade.style.zIndex = '59';
  document.body.append(wshade);
  document.body.appendChild(sheet);
  const closeSheet = () => { sheet.classList.remove('show'); wshade.style.display = 'none'; };
  wshade.addEventListener('click', closeSheet);
  wshade.style.display = 'none';
  const go = (h) => { $('#sidebar').classList.remove('open'); closeSheet(); closeFab(); location.hash = h; };
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-w="new"]')) { closeSheet(); const t = document.querySelector('#sidebar [data-act="new-wishlist"]'); if (t) t.click(); return; } const a = e.target.closest('a'); if (a) { e.preventDefault(); go(a.getAttribute('href')); } });
  function wishSheet() {
    const links = [...document.querySelectorAll('#sidebar a[href^="#/wish/"]')];
    if (!links.length) { const t = document.querySelector('#sidebar [data-act="new-wishlist"]'); if (t) t.click(); return; }
    sheet.innerHTML = '<h3>🎁 Mes wishlists</h3>' + links.map((a) => {
      const n = a.querySelector('small'); const label = (a.querySelector('span') || a).textContent.trim();
      return '<a href="' + a.getAttribute('href') + '"><span>' + label + '</span>' + (n ? '<small>' + n.textContent + '</small>' : '') + '</a>';
    }).join('') + '<button class="wnew" data-w="new" type="button">＋ Nouvelle wishlist</button>';
    sheet.classList.add('show'); wshade.style.display = 'block';
  }
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const t = b.dataset.t, top = $('.topbar'), side = $('#sidebar');
    closeFab(); closeSheet();
    if (t === 'home') go('#/dashboard');
    else if (t === 'all') go('#/all');
    else if (t === 'wish') wishSheet();
    else if (t === 'search') { top.classList.toggle('search-open'); if (top.classList.contains('search-open')) $('#globalSearch').focus(); }
    else if (t === 'more') side.classList.toggle('open');
    mark();
  });
  function mark() {
    document.body.classList.toggle('page-check', /#\/check/.test(location.hash));
    const h = location.hash, side = $('#sidebar').classList.contains('open'), sr = $('.topbar').classList.contains('search-open');
    bar.querySelectorAll('button').forEach((b) => {
      const t = b.dataset.t;
      b.classList.toggle('on', (t === 'home' && /dashboard|^$|^#?$/.test(h)) || (t === 'all' && /#\/(all|console)/.test(h)) || (t === 'wish' && /#\/wish/.test(h)) || (t === 'more' && side) || (t === 'search' && sr));
    });
  }
  document.addEventListener('click', (e) => { if (mq.matches && e.target.closest('#sidebar a')) $('#sidebar').classList.remove('open'); setTimeout(mark, 50); });
  window.addEventListener('hashchange', () => { closeFab(); closeSheet(); setTimeout(mark, 50); });
  const modal = $('#modal');
  new MutationObserver(() => document.body.classList.toggle('modal-open', !modal.classList.contains('hidden'))).observe(modal, { attributes: true, attributeFilter: ['class'] });

  /* Filtres : un seul bouton « Filtres » qui se déplie (la recherche et les affichages restent visibles) */
  const openState = {};
  function foldFilters() {
    if (!mq.matches) return;
    document.querySelectorAll('#app .toolbar:not([data-folded])').forEach((tb) => {
      const sels = [...tb.children].filter((x) => x.tagName === 'SELECT');
      const chks = [...tb.children].filter((x) => x.tagName === 'LABEL' && x.querySelector('input[type=checkbox]'));
      if (sels.length + chks.length < 2) return;
      tb.dataset.folded = '1';
      const key = location.hash.split('?')[0];
      const d = document.createElement('details'); d.className = 'filt'; d.open = !!openState[key];
      const act = () => sels.filter((s) => s.value !== '' && s.id !== 'sortSel' && !/^sort$/.test(s.dataset.fa || '')).length + chks.filter((c) => c.querySelector('input').checked).length;
      const sm = document.createElement('summary');
      const body = document.createElement('div'); body.className = 'filtbody';
      const paint = () => { const n = act(); sm.innerHTML = '⚙️ Filtres &amp; tri' + (n ? ' <span class="fcount">' + n + '</span>' : ''); };
      sels.concat(chks).forEach((x) => body.appendChild(x));
      d.append(sm, body); paint();
      d.addEventListener('toggle', () => { openState[key] = d.open; });
      d.addEventListener('change', paint);
      const first = tb.querySelector('input[type=search]');
      first ? first.after(d) : tb.prepend(d);
    });
  }
  const seen = {};
  new MutationObserver(() => { clearTimeout(seen.t); seen.t = setTimeout(() => { foldFilters(); syncFab(); }, 30); }).observe($('#app'), { childList: true });
  mark(); foldFilters(); syncFab();
})();
