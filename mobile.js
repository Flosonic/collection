/* Pixelthèque – confort smartphone : barre d'onglets, recherche dépliable, affichage en cartes par défaut. */
(function () {
  'use strict';
  const mq = window.matchMedia('(max-width:860px)');
  const $ = (s) => document.querySelector(s);
  const bar = document.createElement('nav');
  bar.id = 'tabbar'; bar.setAttribute('aria-label', 'Navigation');
  bar.innerHTML = '<button data-t="home"><i>🏠</i>Accueil</button><button data-t="all"><i>🗂</i>Collection</button><button data-t="search"><i>🔎</i>Recherche</button><button data-t="wish"><i>🎁</i>Wishlist</button><button data-t="more"><i>☰</i>Menu</button>';
  document.body.appendChild(bar);
  const go = (h) => { $('#sidebar').classList.remove('open'); location.hash = h; };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const t = b.dataset.t, top = $('.topbar'), side = $('#sidebar');
    if (t === 'home') go('#/dashboard');
    else if (t === 'all') go('#/all');
    else if (t === 'wish') { const a = document.querySelector('#sidebar a[href^="#/wish/"]'); go(a ? a.getAttribute('href') : '#/dashboard'); }
    else if (t === 'search') { top.classList.toggle('search-open'); if (top.classList.contains('search-open')) $('#globalSearch').focus(); }
    else if (t === 'more') side.classList.toggle('open');
    mark();
  });
  function mark() {
    const h = location.hash, side = $('#sidebar').classList.contains('open'), sr = $('.topbar').classList.contains('search-open');
    bar.querySelectorAll('button').forEach((b) => {
      const t = b.dataset.t;
      b.classList.toggle('on', (t === 'home' && /dashboard|^$|^#?$/.test(h)) || (t === 'all' && /#\/(all|console)/.test(h)) || (t === 'wish' && /#\/wish/.test(h)) || (t === 'more' && side) || (t === 'search' && sr));
    });
  }
  /* le menu se referme quand on choisit une page ; la barre se cache sous une fenêtre */
  document.addEventListener('click', (e) => { if (mq.matches && e.target.closest('#sidebar a')) $('#sidebar').classList.remove('open'); setTimeout(mark, 50); });
  window.addEventListener('hashchange', () => { setTimeout(mark, 50); });
  const modal = $('#modal');
  new MutationObserver(() => document.body.classList.toggle('modal-open', !modal.classList.contains('hidden'))).observe(modal, { attributes: true, attributeFilter: ['class'] });
  /* Sur téléphone : « Cartes » par défaut (plus lisible que les tableaux), une seule fois par type d'affichage — ensuite le choix de l'utilisateur est respecté. */
  const KEY = 'pix-mobile-defaults';
  let done = {}; try { done = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const seen = {};
  function defaults() {
    if (!mq.matches) return;
    ['mode', 'wmode', 'omode'].forEach((a) => {
      if (done[a]) return;
      const seg = document.querySelector('[data-act="' + a + '"]'); if (!seg) return;
      done[a] = 1; try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {}
      const b = document.querySelector('[data-act="' + a + '"][data-m="cards"]'); if (b && !b.classList.contains('on')) b.click();
    });
  }
  new MutationObserver(() => { clearTimeout(seen.t); seen.t = setTimeout(defaults, 60); }).observe($('#app'), { childList: true });
  mark(); defaults();
})();
