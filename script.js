/* =====================================================================
   Collection Jeux Vidéo – Fazerbleu   (V10 = version 1.0)
   Application 100 % navigateur (HTML + CSS + JavaScript vanilla).
   Les données de départ sont dans data.js (INITIAL_DATA).
   Tes modifications sont enregistrées dans le navigateur (IndexedDB, avec repli sur localStorage).
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Données & sauvegarde ---------- */
  const KEY = 'fazerbleu-collection-v1';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const APP_VERSION = '1.6.1';
  let READONLY = false, HIDE_PRICE = false, ONLY = null; /* lien de partage : lecture seule, prix masqués ou non */

  /* V8 : les données vivent dans IndexedDB (des centaines de Mo) et non plus dans localStorage (~5 Mo).
     Si IndexedDB est indisponible, on retombe automatiquement sur localStorage. */
  const IDB_NAME = 'fazerbleu-db', IDB_STORE = 'kv';
  let idb = null, useIdb = false, migratedFromLS = false;
  const idbOpen = () => new Promise((ok, ko) => {
    try {
      const r = indexedDB.open(IDB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE);
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('blocked'));
    } catch (e) { ko(e); }
  });
  const idbGet = (k) => new Promise((ok, ko) => { const q = idb.transaction(IDB_STORE).objectStore(IDB_STORE).get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
  const idbSet = (k, v) => new Promise((ok, ko) => { const tx = idb.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(v, k); tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error); tx.onabort = () => ko(tx.error); });
  function readLegacy() {
    try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d && d.version === 1) return d; } } catch (e) { /* ignore */ }
    return null;
  }
  async function loadAsync() {
    try {
      idb = await Promise.race([idbOpen(), new Promise((ok, ko) => setTimeout(() => ko(new Error('timeout')), 4000))]);
      const d = await idbGet(KEY);
      if (d && d.version === 1) { useIdb = true; return migrate(d); }
      const old = readLegacy();
      if (old) { /* première ouverture en V8 : on copie l'ancien stockage, on vérifie, et on le garde tant que tu ne l'as pas supprimé */
        await idbSet(KEY, old);
        const back = await idbGet(KEY);
        if (!back || JSON.stringify(back).length !== JSON.stringify(old).length) throw new Error('copie incomplète');
        useIdb = true; migratedFromLS = true; return migrate(old);
      }
      useIdb = true; return clone(INITIAL_DATA);
    } catch (e) {
      useIdb = false; const old = readLegacy();
      return old ? migrate(old) : clone(INITIAL_DATA);
    }
  }

  /* Mise à jour d'anciennes données enregistrées : on ajoute les nouvelles consoles,
     logos, jaquettes et photos SANS toucher à tes modifications. */
  function migrate(d) {
    if ((d.rev || 1) >= INITIAL_DATA.rev) return d;
    const order = INITIAL_DATA.consoles.map((c) => c.id);
    INITIAL_DATA.consoles.forEach((ic) => {
      const c = d.consoles.find((x) => x.id === ic.id);
      if (!c) { d.consoles.push(clone(ic)); return; }
      c.logo = ic.logo; c.logoBg = ic.logoBg;
      c.games.forEach((g) => {
        if (g.image || !g.nom) return;
        const m = ic.games.find((x) => x.nom === g.nom);
        if (m && m.image) g.image = m.image;
      });
      (c.machines || []).forEach((m) => {
        const im = ic.machines.find((x) => x.nom === m.nom); if (!im) return;
        if ((!m.image || /^images\//.test(m.image)) && im.image) m.image = im.image;
        if (m.valeur === undefined && im.valeur !== undefined) m.valeur = im.valeur;
      });
    });
    d.consoles.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
    d.rev = INITIAL_DATA.rev;
    return d;
  }

  const BASE_EDITIONS = ['Standard', 'Choix des joueurs', 'Player\'s Choice', 'Platinum', 'Essentials', 'Greatest Hits', 'Nintendo Selects', 'Les Incontournables', 'Game of the Year'];
  const BASE_LANGUES = ['FR', 'EN', 'IT', 'DE', 'ES', 'NL', 'PT', 'JP', 'Multilingue'];
  const BASE_ETATS = ['Neuf', 'Parfait Etat', 'Très Bon Etat', 'Bon Etat', 'Mauvais Etat', 'Très Mauvais Etat', 'Abimé', 'Boite Cassée', 'Oui', 'Non', 'Notice en Ligne', 'Démat'];

  /* Infos de base sur les consoles : type (salon / portable) et année de sortie (premier lancement) */
  const CONSOLE_META = {
    mastersystem: { type: 'salon', annee: 1985 }, megadrive: { type: 'salon', annee: 1988 }, megacd: { type: 'salon', annee: 1991 }, saturn: { type: 'salon', annee: 1994 },
    dreamcast: { type: 'salon', annee: 1998 }, gamegear: { type: 'portable', annee: 1990 }, segapico: { type: 'salon', annee: 1993 }, n64: { type: 'salon', annee: 1996 }, ps4: { type: 'salon', annee: 2013 },
  };
  const KNOWN = [ /* du plus précis au plus général */
    ['switch 2', 2025, 'portable'], ['switch', 2017, 'portable'], ['wii u', 2012, 'salon'], ['wii', 2006, 'salon'], ['gamecube', 2001, 'salon'], ['super nintendo', 1990, 'salon'], ['snes', 1990, 'salon'],
    ['nes', 1983, 'salon'], ['3ds', 2011, 'portable'], ['game boy advance', 2001, 'portable'], ['gba', 2001, 'portable'], ['game boy color', 1998, 'portable'], ['game boy', 1989, 'portable'], ['ds', 2004, 'portable'],
    ['ps vita', 2011, 'portable'], ['vita', 2011, 'portable'], ['psp', 2004, 'portable'], ['playstation 5', 2020, 'salon'], ['ps5', 2020, 'salon'], ['playstation 4', 2013, 'salon'], ['ps4', 2013, 'salon'],
    ['playstation 3', 2006, 'salon'], ['ps3', 2006, 'salon'], ['playstation 2', 2000, 'salon'], ['ps2', 2000, 'salon'], ['playstation', 1994, 'salon'], ['ps1', 1994, 'salon'],
    ['amiibo', 2014, 'salon'], ['xbox series', 2020, 'salon'], ['xbox one', 2013, 'salon'], ['xbox 360', 2005, 'salon'], ['xbox', 2001, 'salon'], ['dreamcast', 1998, 'salon'], ['saturn', 1994, 'salon'],
    ['mega drive', 1988, 'salon'], ['master system', 1985, 'salon'], ['game gear', 1990, 'portable'], ['neo geo', 1990, 'salon'], ['lynx', 1989, 'portable'],
  ];
  function guessMeta(nom) {
    const n = String(nom || '').toLowerCase();
    const k = KNOWN.find((x) => new RegExp('(^|[^a-z0-9])' + x[0].replace(/ /g, '\\s*') + '([^a-z0-9]|$)').test(n));
    return k ? { annee: k[1], type: k[2] } : { annee: '', type: 'salon' };
  }

  /* Met les données au format de la V3 (idempotent : sans danger si déjà fait) */
  function normalize(d) {
    const o = d.options || (d.options = {});
    const add = (k, vals) => {
      o[k] = o[k] || [];
      const rm = (d.removedOpts && d.removedOpts[k]) || [];
      vals.forEach((v) => { if (v && o[k].indexOf(v) < 0 && rm.indexOf(v) < 0) o[k].push(v); });
    };
    add('etats', BASE_ETATS); add('licences', []); add('versions', []);
    add('editions', BASE_EDITIONS); add('langues', BASE_LANGUES); add('notices', ['Oui', 'Non']);
    add('marques', ['Nintendo', 'SEGA', 'PlayStation', 'Xbox', 'Autres']); add('supports', ['Cartouche', 'CD', 'DVD', 'Blu-ray', 'Carte', 'Disquette']);
    d.consoles.forEach((c) => { add('marques', [c.marque]); add('supports', [c.support]); });
    d.consoles.forEach((c) => {
      c.machines = c.machines || [];
      c.machines.forEach((m) => { if (!m.id) m.id = uid(); });
      c.games.forEach((g) => {
        if (!g.id) g.id = uid();
        if (g.special === undefined) { g.editionNote = g.edition || ''; g.special = !!g.edition; }
        delete g.edition;
        if (g.platine === undefined) {
          g.platine = /tout termin/i.test(g.desc100 || '') || g.cent === '100%';
          if (g.cent && g.cent !== '100%') g.desc100 = g.cent + (g.desc100 ? ' · ' + g.desc100 : '');
        }
        delete g.cent;
        add('etats', [g.support, g.boite, g.notice, g.qualite]);
        add('licences', [g.licence]); add('versions', [g.version]);
      });
    });
    /* 1.4 : « Collector » dans la liste Édition = la case ⭐ Édition spéciale (plus de double emploi) */
    const isColEd = (v) => /^(collector|edition collector|édition collector|edition speciale|édition spéciale)$/i.test(String(v || '').trim());
    o.editions = (o.editions || []).filter((v) => !isColEd(v));
    d.consoles.forEach((c) => c.games.forEach((g) => { if (isColEd(g.typeEdition)) { g.special = true; g.typeEdition = ''; } }));
    /* 1.4 : wishlists — la catégorie devient la console (groupeLabel) ; les anciens libellés « N Jeux manquants » sont vidés, « section » devient « cat » */
    d.wishCats = d.wishCats || {};
    Object.values(d.wishlists).forEach((l) => l.forEach((w) => {
      if (!w.id) w.id = uid();
      if (w.v14) return; w.v14 = 1;
      if (/manquant/i.test(w.groupeLabel || '')) w.groupeLabel = '';
      if (w.section && !w.cat) w.cat = w.section; delete w.section;
    }));
    d.commandes.forEach((x) => { if (!x.id) x.id = uid(); });
    d.presets = d.presets || []; d.lastBackup = d.lastBackup || 0; d.modified = d.modified || 0;
    d.orderMode = d.orderMode || 'auto'; if (d.logoV !== 2) { d.logoV = 2; d.logoStyle = 'auto'; } if (['auto', 'white', 'black', 'mono'].indexOf(d.logoStyle) < 0) d.logoStyle = 'auto';
    const DEFAULT_WISH = { general: 'Générale', sonic: 'Sonic Full FR', zelda: 'Zelda' };
    d.wishNames = d.wishNames || {};
    Object.keys(d.wishlists).forEach((k) => { if (!d.wishNames[k]) d.wishNames[k] = DEFAULT_WISH[k] || 'Ma liste'; });
    if (!d.brandOrder) d.brandOrder = [...new Set(d.consoles.map((c) => c.marque))];
    d.consoles.forEach((c) => {
      const m = CONSOLE_META[c.id] || guessMeta(c.nom);
      if (['auto', 'white', 'black', 'mono'].indexOf(c.logoBgMode) < 0) c.logoBgMode = (c.logoTone === 'black' || c.id === 'saturn') ? 'black' : '';
      { const BC = { Nintendo: '#e4372c', SEGA: '#7d8494', PlayStation: '#2f7bff', Xbox: '#2faa3f' }; if (BC[c.marque]) c.couleur = BC[c.marque]; }
      if (c.logoBgAuto === undefined) c.logoBgAuto = !!(c.logoTone || c.id === 'saturn'); /* fond choisi automatiquement : le mode Monochrome peut le remplacer */
      if (!c.type) c.type = m.type;
      if (c.annee === undefined || c.annee === null || c.annee === '') c.annee = m.annee || '';
    });
  }
  let DB = clone(INITIAL_DATA);
  normalize(DB);

  let lastSer = null, pend = false; /* lastSer sert à dater la dernière vraie modification */
  function persist() {
    if (READONLY) return;
    if (!useIdb) {
      try { localStorage.setItem(KEY, JSON.stringify(DB)); }
      catch (e) { toast('Sauvegarde automatique impossible (stockage plein ?) : exporte un fichier JSON.'); }
      return;
    }
    if (pend) return; pend = true;
    Promise.resolve().then(() => { pend = false; idbSet(KEY, DB).catch(() => toast('Sauvegarde automatique impossible : exporte un fichier JSON.')); });
  }
  /* Historique des prix : chaque estimation est gardée avec sa date, à partir de l'activation */
  function trackPrices() {
    if (!DB.histOn || READONLY) return;
    const now = Date.now(); let tot = 0;
    DB.consoles.forEach((c) => c.games.forEach((g) => {
      const p = g.prixEstime; if (p == null || p === '' || isNaN(p)) return;
      tot += Number(p) * (Number(g.quantite) || 1);
      const h = g.hist || (g.hist = []);
      if (!h.length || h[h.length - 1][1] !== Number(p)) h.push([now, Number(p)]);
    }));
    const vh = DB.valHist || (DB.valHist = []), last = vh[vh.length - 1], r = Math.round(tot);
    if (!last || last[1] !== r) { if (last && vh.length > 1 && now - last[0] < 3600000) { last[0] = now; last[1] = r; } else vh.push([now, r]); }
    if (vh.length > 600) vh.splice(1, vh.length - 600);
  }
  function save() {
    trackPrices();
    const body = JSON.stringify(Object.assign({}, DB, { modified: 0, lastBackup: 0 }));
    if (body !== lastSer) { if (lastSer !== null) DB.modified = Date.now(); lastSer = body; }
    persist();
    setTimeout(() => { if (typeof updateTop === 'function') updateTop(); }, 0);
    autoPush();
  }
  let autoT = null;
  function autoPush() {
    if (READONLY || ONLY || typeof sync !== 'function') return;
    const s = sync(); if (!s.auto || !s.token) return;
    clearTimeout(autoT); autoT = setTimeout(() => { if (unsent()) cloudPush(true); }, 30000);
  }

  /* ---------- 2. Petits outils ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => (n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('fr-FR') + ' €');
  const parseEuro = (t) => {
    const m = /^\s*([\d\s]+(?:[,.]\d+)?)\s*€/.exec(t || '');
    return m ? parseFloat(m[1].replace(/\s/g, '').replace(',', '.')) : null;
  };
  const parseRange = (t) => {
    if (!t || t.indexOf('€') < 0) return [null, null];
    const n = (t.match(/\d+(?:[,.]\d+)?/g) || []).map((x) => parseFloat(x.replace(',', '.'))).filter((x) => x < 5000);
    return n.length ? [n[0], n.length > 1 ? n[1] : n[0]] : [null, null];
  };
  let toastTimer, UNDO = null;
  function toast(msg, withUndo) {
    const t = $('#toast'); t.textContent = msg;
    if (withUndo && UNDO) { const b = document.createElement('button'); b.className = 'toastbtn'; b.dataset.act = 'undo'; b.textContent = 'Annuler'; t.appendChild(b); }
    t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), withUndo ? 9000 : 3200);
  }
  /* Annuler : on garde une copie de la collection juste avant une suppression ou une opération groupée */
  function snap(label) { try { UNDO = { label, json: JSON.stringify(DB), at: Date.now() }; } catch (e) { UNDO = null; } }
  function undo() {
    if (!UNDO) { toast('Rien à annuler'); return; }
    try {
      const d = JSON.parse(UNDO.json); UNDO = null;
      DB = d; normalize(DB); lastSer = null; save(); DB.modified = Date.now(); persist();
      S.sel = new Set(); renderNav(); router(); toast('Action annulée ✔');
    } catch (e) { toast('Annulation impossible'); }
  }
  const undoBar = () => (!READONLY && UNDO && Date.now() - UNDO.at < 1800000) ? '<div class="backupbar"><span>↶ Dernière action : <b>' + esc(UNDO.label) + '</b></span><span class="btns"><button class="btn small" data-act="undo">Annuler</button></span></div>' : '';

  /* Couleur d'un état (Neuf, Parfait, Très bon, Bon, Mauvais…) */
  function etatKey(v) {
    if (!v) return 'none';
    if (/^neuf/i.test(v)) return 'neuf';
    if (/^parfait/i.test(v) || /^oui/i.test(v)) return 'parfait';
    if (/^très bon|^tres bon/i.test(v)) return 'tbon';
    if (/^bon/i.test(v)) return 'bon';
    if (/très mauvais|cass|^non/i.test(v)) return 'bad';
    if (/mauvais|abim/i.test(v)) return 'mauvais';
    if (/démat|en ligne|bo[iî]te seule/i.test(v)) return 'info';
    return 'autre';
  }
  const pill = (v) => v ? '<span class="pill e-' + etatKey(v) + '">' + esc(v) + '</span>' : '<span class="muted">—</span>';
  const fdate = (t) => (t ? new Date(t).toLocaleDateString('fr-FR') : '');
  const isStale = (g) => !g.prixDate || Date.now() - g.prixDate > 15552000000; /* 6 mois */
  const ago = (t) => { if (!t) return 'jamais'; const d = Math.floor((Date.now() - t) / 86400000); return d <= 0 ? "aujourd'hui" : d === 1 ? 'hier' : 'il y a ' + d + ' jours'; };
  const isCollector = (v) => !!v && !/^non/i.test(String(v).trim());

  function logoHtml(c, big) {
    return c.logo
      ? '<span class="logo' + (big ? ' big' : '') + monoCls(c) + '" style="background:' + logoBg(c) + ';--bc:' + brandColor(c.marque) + '"><img src="' + esc(c.logo) + '" alt=""></span>'
      : '<span class="logo ph' + (big ? ' big' : '') + '">🎮</span>';
  }
  const cover = (g, cls) => g.image ? '<img class="cv ' + cls + '" src="' + esc(g.image) + '" alt="">' : '<span class="cv ph ' + cls + '">🎮</span>';
  const thumbs = (x) => '<div class="thumbs">' + (x.image ? '<img class="cv sm" src="' + esc(x.image) + '" alt="">' : '') + (x.imageEdition ? '<img class="cv sm gold" src="' + esc(x.imageEdition) + '" alt="">' : '') + (!x.image && !x.imageEdition ? '<span class="cv ph sm">🎮</span>' : '') + '</div>';
  /* La zone de jaquette prend la forme de l'image (portrait, carré, paysage…) */
  const adaptCover = (img) => { const p = img.closest('.gcover,.tcover'); if (p && img.naturalHeight) p.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(3)); };
  const adaptAll = () => document.querySelectorAll('.gcover img,.tcover img').forEach((i) => { if (i.complete) adaptCover(i); });
  document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') adaptCover(e.target); }, true);
  const edImgs = (x) => (Array.isArray(x.imagesEdition) && x.imagesEdition.length ? x.imagesEdition : (x.imageEdition ? [x.imageEdition] : []));
  const zoomImg = (src, cls) => '<img class="' + cls + ' zoomable" data-act="zoom" data-src="' + esc(src) + '" src="' + esc(src) + '" alt="">';

  /* Statut d'un jeu : calculé à partir de la boîte et de la notice */
  function statut(g) {
    if (g.support === 'Démat') return 'Démat';
    if (g.boiteSeule) return 'Boîte seule';
    if (g.boite === 'Non') return 'Loose';
    if (g.notice === 'Non') return 'Notice manquante';
    return 'Complet';
  }
  function counters(c) {
    const r = { boites: 0, physiques: 0, complets: 0, loose: 0, notices: 0, demat: 0, total: 0, valeur: 0, depense: 0, platine: 0, speciales: 0, gamekeys: 0 };
    c.games.forEach((g) => {
      const q = Number(g.quantite) || 1;
      if (g.boiteSeule) { r.boites += q; r.depense += Number(g.prixAchat) || 0; return; } /* boîte sans le jeu : ni jeu, ni valeur de jeu */
      r.total += q;
      r.valeur += (Number(g.prixEstime) || 0) * q;
      r.depense += Number(g.prixAchat) || 0;
      if (g.platine) r.platine += 1;
      if (g.special) r.speciales += 1;
      if (g.gamekey) r.gamekeys += q;
      if (g.support === 'Démat') { r.demat += q; return; }
      r.physiques += q;
      if (g.boite === 'Non') r.loose += q;
      if (g.notice === 'Non') r.notices += q;
      if (g.boite !== 'Non' && g.notice !== 'Non') r.complets += q;
    });
    return r;
  }
  const rowClass = (g) => (g.special ? ' is-special' : '') + (g.platine ? ' is-platine' : '');

  /* ---------- 3. État de l'interface ---------- */
  const isMob = () => window.matchMedia('(max-width:860px)').matches;
  const S = { print: { what: 'collection', compact: true }, mode: isMob() ? 'cards' : 'table', wishMode: isMob() ? 'cards' : 'table', orderMode: isMob() ? 'cards' : 'table', allMode: isMob() ? 'cards' : 'table', filters: {}, sort: {}, tab: {}, fold: {}, dom: {}, sel: new Set(), selRoute: '', curKeys: [], bulkField: 'boite', all: { q: '', cons: '', licence: '', statut: '', flag: '', sort: 'nom', tab: 'jeux', lq: '' }, allLimit: 200 };
  const BRAND_COLORS = { Nintendo: '#e4372c', SEGA: '#7d8494', PlayStation: '#2f7bff', Xbox: '#2faa3f', Microsoft: '#2faa3f' };
  const brandColor = (b) => BRAND_COLORS[b] || '#8e6bd8';
  const brandList = () => {
    const all = [...new Set(DB.consoles.map((c) => c.marque))], o = DB.brandOrder || [];
    return o.filter((b) => all.indexOf(b) >= 0).concat(all.filter((b) => o.indexOf(b) < 0));
  };
  /* Consoles d'une marque : auto = salon puis portables, chacun par année ; manuel = ton ordre */
  const consolesOf = (b) => {
    const l = DB.consoles.filter((c) => c.marque === b);
    return DB.orderMode === 'manuel' ? l : l.slice().sort((x, y) => (x.type === 'portable') - (y.type === 'portable') || (Number(x.annee) || 9999) - (Number(y.annee) || 9999));
  };
  const orderedConsoles = () => [].concat(...brandList().map(consolesOf));
  const LOGO_BGS = { white: '#ffffff', black: '#0f1117' }; /* le noir = couleur du fond du site */
  const isSwitch2 = (c) => /switch\s*2/i.test(c.nom);
  const isPS5 = (c) => /(ps\s*5|playstation\s*5)/i.test(c.nom);
  const isDemat = (g) => g.support === 'Démat';
  /* Logo monochrome : blanc en mode sombre, noir en mode clair (seulement si l'image a un fond transparent) */
  const ALPHA = {};
  const logoMode = (c) => (c.logoBgAuto && (DB.logoStyle === 'mono' || DB.logoStyle === 'auto')) ? DB.logoStyle : (c.logoBgMode || DB.logoStyle);
  function logoIsMono(c) {
    const lm = logoMode(c); if ((lm !== 'mono' && lm !== 'auto') || !c.logo) return false;
    const src = c.logo;
    if (ALPHA[src] === undefined) {
      ALPHA[src] = null;
      const img = new Image();
      img.onload = () => {
        let ok = true;
        try {
          const w = Math.min(96, img.naturalWidth || 96), h = Math.max(1, Math.round(w * (img.naturalHeight || 1) / (img.naturalWidth || 1)));
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const x = cv.getContext('2d'); x.drawImage(img, 0, 0, w, h);
          const p = x.getImageData(0, 0, w, h).data; let t = 0, sum = 0, sq = 0, n = 0;
          for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 30) t++; else { const L = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; sum += L; sq += L * L; n++; } }
          if (t / (w * h) > 0.1 && n) { const m = sum / n, sd = Math.sqrt(Math.max(0, sq / n - m * m)); ok = (sd < 38 ? 'f' : 'd') + (m >= 128 ? 'l' : 'd'); } else ok = false;
        } catch (e) { ok = 'd'; }
        ALPHA[src] = ok;
        { clearTimeout(logoIsMono.t); logoIsMono.t = setTimeout(() => { renderNav(); const ae = document.activeElement; if (route()[0] !== 'game' && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) && !FORM_OPEN) router(); }, 120); }
      };
      img.onerror = () => { ALPHA[src] = false; };
      img.src = src;
    }
    return ALPHA[src] !== false;
  }
  const monoCls = (c) => {
    if (!logoIsMono(c)) return '';
    const t = ALPHA[c.logo] || 'dd';
    if (logoMode(c) === 'auto') return ' lauto ' + (t[1] === 'l' ? 'ltone' : 'dtone');
    return ' mono ' + (t[0] === 'f' ? 'flat' : 'detail') + (t[1] === 'l' ? ' lt' : '');
  };
  function logoBg(c) { const md = logoMode(c); if (md === 'mono' && logoIsMono(c)) return 'transparent'; if (md === 'auto' && logoIsMono(c)) return ''; const m = (md === 'mono' || md === 'auto') ? 'white' : md; return LOGO_BGS[m] || LOGO_BGS.white; }
  const tabOf = (c) => S.tab[c.id] || (c.games.some((g) => !isDemat(g)) || !c.games.some(isDemat) ? 'phys' : 'demat');
  const consoleById = (id) => DB.consoles.find((c) => c.id === id);
  const route = () => (location.hash || '#/dashboard').slice(2).split('/');

  /* ---------- 4. Navigation ---------- */
  /* Icônes du menu (SVG : plus lisibles que les emojis) */
  const svgi = (d) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const NAVIC = {
    all: svgi('<rect x="3" y="3" width="7" height="9" rx="1.3"/><rect x="14" y="3" width="7" height="5" rx="1.3"/><rect x="14" y="12" width="7" height="9" rx="1.3"/><rect x="3" y="16" width="7" height="5" rx="1.3"/>'),
    print: svgi('<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><rect x="7" y="14" width="10" height="7" rx="1"/><circle cx="17.2" cy="11.6" r=".6" fill="currentColor"/>'),
    info: svgi('<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r=".7" fill="currentColor"/>'),
  };
  function renderNav() {
    const [view, id] = route();
    if (ONLY) { $('#sidebar').innerHTML = '<h3>Wishlist</h3><a class="active" href="#/wish/' + ONLY + '"><span>' + esc(wishName(ONLY)) + '</span><small>' + DB.wishlists[ONLY].length + '</small></a>'; return; }
    const a = (href, label, count, active) =>
      '<a href="' + href + '" class="' + (active ? 'active' : '') + '"><span>' + label + '</span>' + (count != null ? '<small>' + count + '</small>' : '') + '</a>';
    let h = '<h3>Tableau de bord</h3>' + a('#/dashboard', '📊 Vue d\'ensemble', null, view === 'dashboard') + a('#/stats', '📈 Statistiques', null, view === 'stats') + a('#/check', '🔎 Brocante', null, view === 'check') + a('#/all', '<span class="nic">' + NAVIC.all + '</span>Tous les jeux', DB.consoles.reduce((x, c) => x + c.games.length, 0), view === 'all') + (READONLY ? '' : (() => { const n = DB.consoles.reduce((x, c) => x + c.games.filter((g) => !g.nom).length, 0); return n || view === 'titles' ? a('#/titles', '✏️ Compléter les titres', n || null, view === 'titles') : ''; })());
    h += '<h3>Ma collection</h3>';
    brandList().forEach((b) => {
      h += '<div class="navbrand" style="' + (BRAND_COLORS[b] && b === 'Microsoft' ? 'color:' + BRAND_COLORS[b] : '') + '">' + esc(b) + '</div>';
      let prevT = null;
      consolesOf(b).forEach((c) => {
      if (c.type === 'portable' && prevT && prevT !== 'portable') h += '<div class="navsub">Portables</div>';
      prevT = c.type;
      h += a('#/console/' + c.id, '<span class="nl">' + logoHtml(c) + '<span>' + esc(c.nom) + '</span></span>', counters(c).total, (view === 'console' || view === 'game') && id === c.id);
      });
    });
    if (!READONLY || Object.keys(DB.wishlists).some((k) => DB.wishlists[k].length)) {
      h += '<h3 class="navh">Wishlist' + (READONLY ? '' : '<button class="navplus" data-act="new-wishlist" title="Nouvelle wishlist" aria-label="Nouvelle wishlist">+</button>') + '</h3>';
      Object.keys(DB.wishlists).forEach((k) => {
        if (!READONLY || DB.wishlists[k].length) h += a('#/wish/' + k, esc(wishName(k)), DB.wishlists[k].length, view === 'wish' && id === k);
      });
    }
    if (!READONLY) {
      h += '<h3>Commandes</h3>' + a('#/orders', '📦 Précommandes & commandes', DB.commandes.length, view === 'orders');
      h += '<h3>Paramètres</h3>' + a('#/settings', '⚙️ Général', unsent() ? '☁️' : null, view === 'settings') + a('#/print', '<span class="nic">' + NAVIC.print + '</span>Impression', null, view === 'print') + a('#/about', '<span class="nic">' + NAVIC.info + '</span>À propos', null, view === 'about');
    }
    $('#sidebar').innerHTML = h;
    updateTop();
  }

  function router() {
    $('#sidebar').classList.remove('open');
    $('#globalSearch').value = '';
    renderNav();
    const [view, id, gid] = route();
    const app = $('#app');
    if (READONLY && ['settings', 'orders', 'print', 'titles', 'about'].indexOf(view) >= 0) { location.hash = '#/dashboard'; return; }
    if (ONLY && (view !== 'wish' || id !== ONLY)) { location.hash = '#/wish/' + ONLY; return; }
    if (S.selRoute !== location.hash) { S.sel = new Set(); S.selRoute = location.hash; }
    if (view === 'game' && !(consoleById(id) && consoleById(id).games.some((g) => g.id === gid))) { location.hash = consoleById(id) ? '#/console/' + id : '#/dashboard'; return; }
    if (view === 'console' && consoleById(id)) app.innerHTML = consoleView(consoleById(id));
    else if (view === 'wish' && DB.wishlists[id]) app.innerHTML = wishView(id);
    else if (view === 'orders') app.innerHTML = orderView();
    else if (view === 'settings') app.innerHTML = settingsView();
    else if (view === 'stats') app.innerHTML = statsView();
    else if (view === 'print') app.innerHTML = printView();
    else if (view === 'titles') app.innerHTML = titlesView();
    else if (view === 'about') app.innerHTML = aboutView();
    else if (view === 'all') app.innerHTML = allView();
    else if (view === 'check') app.innerHTML = checkView();
    else if (view === 'game') app.innerHTML = vitrineView(id, gid);
    else app.innerHTML = dashboardView();
    if (view === 'console') paintConsole();
    if (view === 'wish') paintWish();
    if (view === 'all') paintAll();
    if (view === 'orders') paintOrders();
    if (view === 'check') { paintCheck(); }
    if (view === 'game') initCase();
    if (view === 'settings') foldSettings();
    initMarquee();
    window.scrollTo(0, 0);
  }

  /* ---------- 5. Tableau de bord ---------- */
  const stat = (v, l) => (HIDE_PRICE && /valeur|dépensé/i.test(l)) ? '' : '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>';
  const dash = (n, f) => (n ? f(n) : '<span class="muted">—</span>');
  function dashboardView() {
    if (!DB.consoles.length && !READONLY) return welcomeView();
    const all = DB.consoles.map((c) => ({ c, k: counters(c) }));
    const sum = (f, withFigs) => all.reduce((s, x) => s + (!withFigs && isFig(x.c) ? 0 : f(x.k)), 0);
    const figs = all.filter((x) => isFig(x.c)).reduce((s, x) => s + x.k.total, 0);
    const missing = DB.consoles.reduce((s, c) => s + c.games.filter((g) => !g.nom).length, 0);
    const recent = [];
    DB.consoles.forEach((c) => c.games.forEach((g) => { if (g.ajoute) recent.push({ c, g }); }));
    recent.sort((a, b) => b.g.ajoute - a.g.ajoute);

    let h = '<h2 class="page">Vue d\'ensemble</h2><p class="sub">' + DB.consoles.length + ' consoles · ' + sum((k) => k.total) + ' jeux' + (figs ? ' · ' + figs + ' figurine' + (figs > 1 ? 's' : '') : '') + '</p>';
    h += undoBar();

    /* Frise des jaquettes qui défile toute seule (pause quand la souris passe dessus) */
    const covers = [];
    DB.consoles.forEach((c) => c.games.forEach((g) => { if (g.image) covers.push({ c, g }); }));
    if (covers.length) {
      const pick = covers.slice().sort(() => Math.random() - 0.5).slice(0, 30);
      const items = pick.map((x) => '<a draggable="false" href="#/console/' + x.c.id + '" data-act="view-game" data-c="' + x.c.id + '" data-id="' + x.g.id + '" title="' + esc(x.g.nom) + '"><img src="' + esc(x.g.image) + '" alt="' + esc(x.g.nom) + '" decoding="async" draggable="false"></a>').join('');
      h += '<div class="marquee"><div class="marquee-track">' + items + items + '</div></div>';
    }

    h += '<div class="grid stats">' +
      stat(sum((k) => k.total), 'jeux (exemplaires)') + stat(sum((k) => k.physiques), 'physiques') + stat(sum((k) => k.demat), 'dématérialisés') +
      stat(sum((k) => k.complets), 'complets') + stat(eur(sum((k) => k.valeur, true)), 'valeur estimée') + stat(eur(sum((k) => k.depense, true)), 'dépensé (prix connus)') +
      (sum((k) => k.boites) ? stat('📦 ' + sum((k) => k.boites), 'boîtes seules (non comptées)') : '') + stat('🏆 ' + sum((k) => k.platine), 'terminés à 100 %') + stat('⭐ ' + sum((k) => k.speciales), 'éditions spéciales') + (figs ? stat('🧸 ' + figs, 'figurines (non comptées dans les jeux)') : '') + '</div>';

    /* Consoles : regroupées par marque, logo à la place du titre */
    h += '<h3>Consoles</h3>';
    brandList().forEach((b) => {
      const cs = consolesOf(b).map((c) => all.find((x) => x.c === c));
      h += '<div class="brandhead" style="--c:' + brandColor(b) + '"><span class="dot" style="background:' + brandColor(b) + '"></span><b>' + esc(b) + '</b><small>' + cs.length + ' console' + (cs.length > 1 ? 's' : '') + ' · ' + cs.reduce((n, x) => n + x.k.total, 0) + ' jeux</small></div><div class="grid tiles2">';
      cs.forEach(({ c, k }) => {
        const fg = isFig(c);
        h += '<a class="card tile2" style="--c:' + brandColor(c.marque) + '" href="#/console/' + c.id + '" title="' + esc(c.nom) + '" aria-label="' + esc(c.nom) + '">' +
          '<div class="tlogo' + (c.logo ? monoCls(c) : '') + '" style="background:' + (c.logo ? logoBg(c) : 'var(--panel2)') + '">' + (c.logo ? '<img src="' + esc(c.logo) + '" alt="' + esc(c.nom) + '">' : '<b>' + esc(c.nom) + '</b>') + '</div>' +
          '<div class="tnums"><div><b>' + k.total + '</b><span>' + (fg ? 'figurines' : 'jeux') + '</span></div>' + (fg ? '' : '<div><b>' + k.complets + '</b><span>complets</span></div><div><b>' + k.loose + '</b><span>loose</span></div>') + (k.demat ? '<div><b>' + k.demat + '</b><span>démat</span></div>' : '') + '</div>' +
          '<div class="tval"><span>Valeur estimée</span><b>' + eur(k.valeur) + '</b></div></a>';
      });
      h += '</div>';
    });

    /* Tableau par marque, avec total */
    const T = { machines: 0, achat: 0, valeurM: 0, jeux: 0, valeurJ: 0, phys: 0, comp: 0, loose: 0, demat: 0, plat: 0 };
    let rows = '';
    brandList().forEach((b) => {
      const cs = DB.consoles.filter((c) => c.marque === b), ks = cs.map(counters), kg = cs.filter((c) => !isFig(c)).map(counters);
      const ms = [].concat(...cs.map((c) => c.machines));
      const r = {
        machines: ms.length, achat: ms.reduce((s, m) => s + (parseEuro(m.achat) || 0), 0), valeurM: ms.reduce((s, m) => s + (Number(m.valeur) || 0), 0),
        jeux: kg.reduce((s, k) => s + k.total, 0), valeurJ: ks.reduce((s, k) => s + k.valeur, 0), phys: kg.reduce((s, k) => s + k.physiques, 0),
        comp: kg.reduce((s, k) => s + k.complets, 0), loose: kg.reduce((s, k) => s + k.loose, 0), demat: kg.reduce((s, k) => s + k.demat, 0), plat: kg.reduce((s, k) => s + k.platine, 0),
      };
      Object.keys(T).forEach((x) => { T[x] += r[x]; });
      rows += '<tr><td><span class="dot" style="background:' + brandColor(b) + '"></span>' + esc(b) + '</td><td>' + r.machines + '</td><td>' + dash(r.achat, eur) + '</td><td>' + dash(r.valeurM, eur) + '</td><td>' + r.jeux + '</td><td>' + dash(r.valeurJ, eur) + '</td><td>' + r.phys + '</td><td>' + r.comp + '</td><td>' + r.loose + '</td><td>' + r.demat + '</td><td>' + r.plat + '</td></tr>';
    });
    h += '<div class="card"><h3>Par marque</h3><div class="tablewrap"><table class="brandtable" style="min-width:0"><thead><tr><th>Marque</th><th>Consoles</th><th>Prix des consoles (achat)</th><th>Valeur des consoles</th><th>Jeux</th><th>Valeur des jeux</th><th>Physiques</th><th>Complets</th><th>Loose</th><th>Démat</th><th>🏆 100 %</th></tr></thead><tbody>' + rows +
      '<tr class="totalrow"><td>Total</td><td>' + T.machines + '</td><td>' + dash(T.achat, eur) + '</td><td>' + dash(T.valeurM, eur) + '</td><td>' + T.jeux + '</td><td>' + dash(T.valeurJ, eur) + '</td><td>' + T.phys + '</td><td>' + T.comp + '</td><td>' + T.loose + '</td><td>' + T.demat + '</td><td>' + T.plat + '</td></tr></tbody></table></div></div>';

    h += '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">';
    h += '<div class="card"><h3>Derniers ajouts</h3>' + (recent.length
      ? recent.slice(0, 6).map((r) => '<div>' + esc(r.g.nom || 'Sans titre') + ' <span class="muted">· ' + esc(r.c.nom) + '</span></div>').join('')
      : '<p class="muted">Aucun ajout pour l\'instant. Utilise « + Ajouter un jeu » dans une console.</p>') + '</div>';
    h += '<div class="card"><h3>Commandes en cours</h3>' + (DB.commandes.filter((o) => o.statut !== 'Reçu').slice(0, 6)
      .map((o) => '<div>' + esc(o.nom || 'Article à identifier') + ' <span class="muted">· ' + esc(o.site) + ' · ' + esc(o.date) + '</span></div>').join('') || '<p class="muted">Aucune commande en cours.</p>') + '</div>';
    h += '</div>';
    return h;
  }

  /* ---------- 6. Vue d'une console ---------- */
  function machineCard(c, m) {
    return '<div class="machine' + (m.special ? ' is-special' : '') + '" data-act="view-machine" data-c="' + c.id + '" data-id="' + m.id + '" style="cursor:pointer" title="Voir la fiche"><div class="mphoto">' + (m.image ? '<img class="mimg" src="' + esc(m.image) + '" alt="">' : '<span class="mph">🕹️</span>') + '</div>' +
      '<div class="mtxt"><b>' + esc(m.nom) + (m.special ? ' <span class="badge gold">⭐ Collector</span>' : '') + '</b>' +
      (m.valeur ? '<div>Valeur estimée : <b>' + eur(m.valeur) + '</b></div>' : '') + '<div class="muted mmore">Touche pour voir le détail</div></div>' +
      '<div class="mact"><button class="btn small" data-act="edit-machine" data-c="' + c.id + '" data-id="' + m.id + '" title="Modifier">✏️</button> <button class="btn small danger" data-act="del-machine" data-c="' + c.id + '" data-id="' + m.id + '" title="Supprimer">🗑</button></div></div>';
  }
  function viewMachine(cid, mid) {
    const c = consoleById(cid), m = c && c.machines.find((x) => x.id === mid); if (!m) return;
    const item = Object.assign({}, m, { collector: m.special ? 'Oui' : 'Non' });
    viewItem(esc(m.nom) + (m.special ? ' ⭐' : ''), c.nom, item, [['Prix d\'achat & Magasin', m.achat], ['Valeur estimée', m.valeur ? eur(m.valeur) : ''], ['N° de série', m.serie], ['Modèle', m.modele], ['Détails', m.note]], 'edit-machine', 'del-machine', ' data-c="' + cid + '"');
  }

  function consoleView(c) {
    const k = counters(c);
    const F = S.filters[c.id] || (S.filters[c.id] = { q: '', statut: '', licence: '', flag: '' });
    const licences = [...new Set(c.games.map((g) => g.licence).filter(Boolean))].sort();
    const sel = (key, list, cur, all) => '<select data-f="' + key + '"><option value="">' + all + '</option>' + list.map((x) => '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>';

    let h = '<div class="pagehead">' + logoHtml(c, true) + '<h2 class="page" style="color:' + c.couleur + '">' + esc(c.nom) + '</h2>' +
      (() => { const A = '<button class="btn small" data-act="edit-console" data-c="' + c.id + '">✏️ Modifier la console</button><button class="btn small danger" data-act="del-console" data-c="' + c.id + '">🗑 Supprimer la console</button>'; return isMob() ? '<details class="pmenu"><summary class="btn small">⋯ Actions</summary><div class="pmenu-box">' + A + '</div></details>' : '<div class="pageactions">' + A + '</div>'; })() + '</div>';
    h += '<p class="sub">' + esc(c.marque) + ' · support : ' + esc(c.support) + '</p>';
    h += '<div class="grid stats">' + stat(k.total, 'Total') + stat(k.physiques, 'Physiques') + stat(k.complets, 'Complets') + stat(k.loose, 'Loose') +
      stat(k.notices, 'Notices manquantes') + (k.demat ? stat(k.demat, 'Dématérialisés') : '') + (k.boites ? stat('📦 ' + k.boites, 'Boîtes seules') : '') + stat('🏆 ' + k.platine, 'Terminés à 100 %') + stat('⭐ ' + k.speciales, 'Éditions spéciales') + (isSwitch2(c) && k.gamekeys ? stat('🔑 ' + k.gamekeys, 'Game-Key Cards') : '') + stat(eur(k.valeur), 'Valeur estimée') + '</div>';

    h += '<div class="card"><div class="cardhead"><h3>Matériel (' + c.machines.length + ')</h3><button class="btn small primary" data-act="add-machine" data-c="' + c.id + '">+ Ajouter une console</button></div>' +
      (c.machines.length ? '<div class="machines">' + c.machines.map((m) => machineCard(c, m)).join('') + '</div>' : '<p class="muted" style="margin:0">Aucun matériel pour l\'instant.</p>') + '</div>';

    const tb = tabOf(c);
    h += '<div class="tabs"><button data-act="tab" data-t="phys" class="' + (tb === 'phys' ? 'on' : '') + '">💿 Jeux physiques <span>' + k.physiques + '</span></button><button data-act="tab" data-t="demat" class="' + (tb === 'demat' ? 'on' : '') + '">☁️ Jeux dématérialisés <span>' + k.demat + '</span></button></div>';
    h += '<div class="toolbar"><input data-f="q" type="search" placeholder="Filtrer cette console…" value="' + esc(F.q) + '">' +
      sel('statut', ['Complet', 'Loose', 'Notice manquante', 'Démat', 'Boîte seule'], F.statut, 'Tous statuts') +
      (licences.length ? sel('licence', licences, F.licence, 'Toutes licences') : '') +
      '<select data-f="flag"><option value="">Tous les jeux</option><option value="special"' + (F.flag === 'special' ? ' selected' : '') + '>⭐ Éditions spéciales</option><option value="platine"' + (F.flag === 'platine' ? ' selected' : '') + '>🏆 Terminés à 100 %</option><option value="non"' + (F.flag === 'non' ? ' selected' : '') + '>Pas encore à 100 %</option><option value="old"' + (F.flag === 'old' ? ' selected' : '') + '>⏳ Estimation ancienne</option></select>' +
      '<select id="sortSel" title="Trier les jeux">' + SORTS.map((o) => '<option value="' + o[0] + '"' + (curSort(c) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select><span class="spacer"></span><div class="seg"><button data-act="mode" data-m="table" class="' + (S.mode === 'table' ? 'on' : '') + '">Tableau</button><button data-act="mode" data-m="cards" class="' + (S.mode === 'cards' ? 'on' : '') + '">Cartes</button><button data-act="mode" data-m="wall" class="' + (S.mode === 'wall' ? 'on' : '') + '">Vitrine</button><button data-act="mode" data-m="spine" class="' + (S.mode === 'spine' ? 'on' : '') + '">Tranches</button></div>' +
      '<button class="btn primary" data-act="add-game" data-id="' + c.id + '">+ Ajouter un jeu</button></div>';
    const BUILTIN = [['Tous', {}], ['Loose', { statut: 'Loose' }], ['Notice manquante', { statut: 'Notice manquante' }], ['⭐ Collectors', { flag: 'special' }], ['🏆 Platine', { flag: 'platine' }], ['⏳ Estimations anciennes', { flag: 'old' }]];
    const full = (f) => Object.assign({ q: '', statut: '', licence: '', flag: '' }, f);
    const same = (f) => { const x = full(f); return ['q', 'statut', 'licence', 'flag'].every((k) => (F[k] || '') === x[k]); };
    const curB = BUILTIN.findIndex((p) => same(p[1])), curU = DB.presets.find((p) => same(p.f));
    h += '<div class="toolbar presetbar"><label class="muted" for="presetSel">Filtres rapides</label><select id="presetSel">' +
      (curB < 0 && !curU ? '<option value="" selected>Filtre personnalisé</option>' : '') +
      '<optgroup label="Filtres rapides">' + BUILTIN.map((p, i) => '<option value="b' + i + '"' + (curB === i && !curU ? ' selected' : '') + '>' + p[0] + '</option>').join('') + '</optgroup>' +
      (DB.presets.length ? '<optgroup label="Mes filtres">' + DB.presets.map((p) => '<option value="u' + p.id + '"' + (curU && curU.id === p.id ? ' selected' : '') + '>' + esc(p.nom) + '</option>').join('') + '</optgroup>' : '') +
      '</select><button class="btn small" data-act="save-preset">Enregistrer ce filtre</button>' + (curU ? '<button class="btn small danger" data-act="del-preset" data-pid="' + curU.id + '">Supprimer « ' + esc(curU.nom) + ' »</button>' : '') + '</div>';
    h += '<div id="bulkbar"></div><div id="results"></div>';
    return h;
  }
  const SORTS = [['', 'Tri : ordre de saisie'], ['nom:1', 'Nom A → Z'], ['anneeSortie:1', 'Sortie : plus ancien d\'abord'], ['anneeSortie:-1', 'Sortie : plus récent d\'abord'], ['prixEstime:-1', 'Prix estimé ↓'], ['anneeAchat:-1', 'Achat : plus récent d\'abord']];
  const curSort = (c) => { const o = S.sort[c.id]; return o ? o.key + ':' + o.dir : ''; };
  const BUILTIN_PRESETS = [{}, { statut: 'Loose' }, { statut: 'Notice manquante' }, { flag: 'special' }, { flag: 'platine' }, { flag: 'old' }];

  function filteredGames(c) {
    const F = S.filters[c.id];
    const q = F.q.trim().toLowerCase();
    const tab = tabOf(c);
    let list = c.games.filter((g) => {
      if (isDemat(g) !== (tab === 'demat')) return false;
      if (F.statut && statut(g) !== F.statut) return false;
      if (F.licence && !hasLic(g, F.licence)) return false;
      if (F.flag === 'special' && !g.special) return false;
      if (F.flag === 'platine' && !g.platine) return false;
      if (F.flag === 'non' && g.platine) return false;
      if (F.flag === 'old' && !isStale(g)) return false;
      if (q && !JSON.stringify(g, (key, v) => (key === 'image' || key === 'imageEdition' || key === 'tranche' ? undefined : v)).toLowerCase().includes(q)) return false;
      return true;
    });
    const so = S.sort[c.id];
    if (so) {
      list = list.slice().sort((a, b) => {
        const x = a[so.key], y = b[so.key];
        if (so.key === 'anneeSortie' || so.key === 'anneeAchat') { const nx = parseInt(x, 10), ny = parseInt(y, 10); if (isNaN(nx) && isNaN(ny)) return 0; if (isNaN(nx)) return 1; if (isNaN(ny)) return -1; return so.dir * (nx - ny); }
        const r = (typeof x === 'number' || typeof y === 'number' || typeof x === 'boolean') ? (Number(x) || 0) - (Number(y) || 0) : String(x || '').localeCompare(String(y || ''), 'fr');
        return so.dir * r;
      });
    }
    return list;
  }

  const gameTitle = (g) => g.nom ? esc(g.nom) : '<span class="muted">Titre à renseigner</span>';
  const gameIcons = (g) => (g.boiteSeule ? ' <span class="pill" title="Tu n\'as que la boîte">📦 boîte seule</span>' : '') + (compilItems(g).length ? ' <span class="pill" title="' + esc(compilItems(g).map((x) => x.t).join(' + ')) + '">💽 ' + compilItems(g).length + ' en 1</span>' : '') + (g.exemplaire ? ' <span class="pill exp" title="Exemplaire">' + esc(g.exemplaire) + '</span>' : '') + (g.lien ? ' <span class="ico" title="Débloqué grâce à un autre jeu">🔗</span>' : '') + (g.special ? ' <span class="ico gold" title="Édition spéciale">⭐</span>' : '') + (g.platine ? ' <span class="ico plat" title="Terminé à 100 %">🏆</span>' : '') + (g.gamekey ? ' <span class="ico key" title="Game-Key Card : la cartouche ne contient que la clé de téléchargement">🔑</span>' : '');

  const SPINE_BOX = [32, 216], SPINE_IMG = [64, 432];
  /* Tranche normalisée : taille fixe, photo non déformée, marges prolongées avec les bords de la photo */
  function fitSpine(src, w, h) {
    const cv = document.createElement('canvas'); cv.width = SPINE_IMG[0]; cv.height = SPINE_IMG[1]; const x = cv.getContext('2d');
    const sc = Math.min(cv.width / w, cv.height / h), dw = Math.max(1, Math.round(w * sc)), dh = Math.max(1, Math.round(h * sc)), ox = Math.round((cv.width - dw) / 2), oy = Math.round((cv.height - dh) / 2);
    if (oy > 0) { x.drawImage(src, 0, 0, w, 1, 0, 0, cv.width, oy + 1); x.drawImage(src, 0, h - 1, w, 1, 0, oy + dh - 1, cv.width, cv.height - oy - dh + 1); }
    if (ox > 0) { x.drawImage(src, 0, 0, 1, h, 0, oy, ox + 1, dh); x.drawImage(src, w - 1, 0, 1, h, ox + dw - 1, oy, cv.width - ox - dw + 1, dh); }
    x.drawImage(src, 0, 0, w, h, ox, oy, dw, dh);
    return cv;
  }
  /* Anciennes tranches (avant 1.2) : remises à la taille standard une seule fois */
  function normSpines() {
    const todo = []; DB.consoles.forEach((c) => c.games.forEach((g) => { if (g.tranche && !g.trancheV) todo.push(g); }));
    if (!todo.length || READONLY) return;
    let left = todo.length;
    todo.forEach((g) => {
      const img = new Image();
      const end = () => { if (--left === 0) { save(); if (route()[0] === 'console') refresh(); } };
      img.onload = () => { try { let src = img; if (img.width > img.height * 1.2) { const r = document.createElement('canvas'); r.width = img.height; r.height = img.width; const rx = r.getContext('2d'); rx.translate(r.width, 0); rx.rotate(Math.PI / 2); rx.drawImage(img, 0, 0); src = r; } g.tranche = encodeCanvas(fitSpine(src, src.width, src.height)); g.trancheV = 1; } catch (e) { g.trancheV = 1; } end(); };
      img.onerror = () => { g.trancheV = 1; end(); };
      img.src = g.tranche;
    });
  }
  /* Vue « Tranches » : les jeux vus de dos, rangés sur une étagère. La couleur de chaque tranche vient de la jaquette. */
  const strHash = (t) => { let h = 0; String(t).split('').forEach((ch) => { h = (h * 31 + ch.charCodeAt(0)) | 0; }); return Math.abs(h); };
  function spineHtml(c, g) {
    const hh = strHash(g.id + (g.nom || '')), w = SPINE_BOX[0], ht = SPINE_BOX[1];
    if (g.tranche) return '<div class="sp-cell"><a class="spine has-img' + rowClass(g) + '" href="#/game/' + c.id + '/' + g.id + '" title="' + esc(g.nom || 'Sans titre') + '" style="width:' + w + 'px;height:' + ht + 'px;background-image:url(' + esc(g.tranche) + ')"></a></div>';
    return '<div class="sp-cell"><a class="spine' + rowClass(g) + '" href="#/game/' + c.id + '/' + g.id + '" title="' + esc(g.nom || 'Sans titre') + '" data-gid="' + g.id + '" data-src="' + esc(g.image || '') + '" style="width:' + w + 'px;height:' + ht + 'px;--sp:hsl(' + (hh % 360) + ',34%,30%)">' +
      '<span class="sp-top" style="background:' + brandColor(c.marque) + '"></span><span class="sp-title">' + esc(g.nom || 'Sans titre') + '</span><span class="sp-ico">' + (g.platine ? '🏆' : g.special ? '⭐' : '') + '</span></a></div>';
  }
  function domColor(key, src, cb) {
    if (S.dom[key]) return cb(S.dom[key]);
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = cv.height = 24;
        const x = cv.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
        const px = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, wt = 0;
        for (let i = 0; i < px.length; i += 4) {
          const R = px[i], G = px[i + 1], B = px[i + 2]; if (px[i + 3] < 128) continue;
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0, w = 0.05 + sat * sat * (mx / 255) * 4;
          r += R * w; g += G * w; b += B * w; wt += w;
        }
        if (!wt) return;
        r /= wt; g /= wt; b /= wt;
        const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255; let h = 0, sat = 0, l = (mx + mn) / 2;
        if (mx !== mn) {
          const dd = mx - mn; sat = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
          if (mx === r / 255) h = ((g - b) / 255 / dd + (g < b ? 6 : 0)); else if (mx === g / 255) h = ((b - r) / 255 / dd + 2); else h = ((r - g) / 255 / dd + 4);
          h *= 60;
        }
        const col = 'hsl(' + Math.round(h) + ',' + Math.round(Math.max(30, Math.min(75, sat * 100))) + '%,' + Math.round(Math.max(22, Math.min(42, l * 100))) + '%)';
        S.dom[key] = col; cb(col);
      } catch (e) { /* image locale (file://) : on garde la couleur par défaut */ }
    };
    img.src = src;
  }
  function paintSpines() {
    document.querySelectorAll('.spine[data-src]').forEach((el) => { const src = el.dataset.src; if (src) domColor(el.dataset.gid, src, (col) => el.style.setProperty('--sp', col)); });
  }

  const itemsOf = (c, list) => list.map((g) => ({ c, g }));
  function shelfHtml(items) { return '<div class="shelf">' + items.map((x) => spineHtml(x.c, x.g)).join('') + '</div>'; }
  function wallHtml(items) {
    return '<div class="wall">' + items.map(({ c, g }) => '<a class="vit' + rowClass(g) + '" href="#/game/' + c.id + '/' + g.id + '" data-act="view-game" data-c="' + c.id + '" data-id="' + g.id + '" data-sk="' + c.id + '|' + g.id + '" title="' + esc(g.nom || '') + '">' +
      (g.image ? '<img src="' + esc(g.image) + '" alt="' + esc(g.nom) + '">' : '<span class="vph">' + (g.nom ? esc(g.nom) : '🎮') + '</span>') +
      '<span class="vcap"><b>' + esc(g.nom || 'Sans titre') + '</b>' + (HIDE_PRICE ? '' : '<small>' + eur(g.prixEstime) + '</small>') + '</span></a>').join('') + '</div>';
  }
  function cardsHtml(items, showCons) {
    return '<div class="grid cards">' + items.map(({ c, g }) =>
      '<div class="game' + rowClass(g) + (S.sel.has(c.id + '|' + g.id) ? ' picked' : '') + '" data-act="view-game" data-c="' + c.id + '" data-id="' + g.id + '" data-sk="' + c.id + '|' + g.id + '">' +
      '<div class="gcover">' + cover(g, 'card') + '</div><div class="gbody"><h4>' + gameTitle(g) + gameIcons(g) + '</h4>' +
      '<div class="row">' + (showCons ? '<span class="pill">' + esc(c.nom) + '</span>' : '') + pill(statut(g)) + pill(g.qualite) + (g.version ? '<span class="pill">' + esc(g.version) + '</span>' : '') + (g.gamekey ? '<span class="pill e-info">🔑 Game-Key Card</span>' : '') + (g.pretQui ? '<span class="pill e-mauvais" title="Prêté">🤝 ' + esc(g.pretQui) + '</span>' : '') + '</div>' +
      '<p>' + esc([g.licence, g.anneeSortie].filter(Boolean).join(' · ')) + '</p>' +
      (g.special && g.editionNote ? '<p class="goldtxt clamp2" title="' + esc(g.editionNote) + '">⭐ ' + esc(g.editionNote) + '</p>' : '') +
      (g.notes && !(g.special && g.editionNote) ? '<p class="clamp2">' + esc(g.notes.slice(0, 120)) + (g.notes.length > 120 ? '…' : '') + '</p>' : '') +
      '<div class="gfoot"><span class="price' + (g.prixEstime == null ? ' none' : '') + '" title="' + (g.prixDate ? 'Estimation du ' + fdate(g.prixDate) : "Date de l'estimation non renseignée") + '">' + eur(g.prixEstime) + '</span></div></div></div>').join('') + '</div>';
  }

  function paintConsole() {
    const c = consoleById(route()[1]); if (!c) return;
    const list = filteredGames(c), dm = tabOf(c) === 'demat';
    const q = list.reduce((s, g) => s + (Number(g.quantite) || 1), 0);
    const v = list.reduce((s, g) => s + (Number(g.prixEstime) || 0) * (Number(g.quantite) || 1), 0);
    let h = '';
    if (!list.length) { $('#results').innerHTML = h + '<div class="card">Aucun jeu ne correspond.</div>'; S.curKeys = []; paintBulk(); return; }

    if (S.mode === 'spine') h += shelfHtml(itemsOf(c, list));
    else if (S.mode === 'wall') h += wallHtml(itemsOf(c, list));
    else if (S.mode === 'cards') h += cardsHtml(itemsOf(c, list));
    else {
      const th = (k, l) => '<th data-act="sort" data-k="' + k + '">' + l + (S.sort[c.id] && S.sort[c.id].key === k ? (S.sort[c.id].dir > 0 ? ' ▲' : ' ▼') : '') + '</th>';
      h += '<div class="tablewrap"><table><thead><tr>' + (READONLY ? '' : '<th class="chk"><input type="checkbox" data-selall title="Tout sélectionner"></th>') + th('nom', 'Jeu') + (dm ? '' : th('support', c.support) + th('boite', 'Boîte') + th('notice', 'Notice') + th('qualite', 'Qualité')) +
        th('quantite', 'Qté') + th('prixEstime', 'Estimé') + th('achat', 'Prix d\'achat & Magasin') + th('version', 'Version') + th('anneeSortie', 'Sortie') + th('anneeAchat', 'Achat') +
        th('test', 'Test') + th('desc100', '100 %') + '<th>Notes</th><th></th></tr></thead><tbody>';
      list.forEach((g) => {
        h += '<tr class="' + rowClass(g).trim() + '" data-act="view-game" data-c="' + c.id + '" data-id="' + g.id + '" data-sk="' + c.id + '|' + g.id + '" style="cursor:pointer">' + (READONLY ? '' : '<td class="chk"><input type="checkbox" data-sel="' + c.id + '|' + g.id + '"' + (S.sel.has(c.id + '|' + g.id) ? ' checked' : '') + '></td>') + '<td><div class="tcell">' + cover(g, 'sm') +
          '<span class="title">' + gameTitle(g) + gameIcons(g) + '</span>' + (g.verifier ? ' <span class="pill e-mauvais">à vérifier</span>' : '') + '</div></td>' +
          (dm ? '' : '<td>' + pill(g.support) + '</td><td>' + pill(g.boite) + '</td><td>' + pill(g.notice) + '</td><td>' + pill(g.qualite) + '</td>') + '<td class="n">' + g.quantite + '</td><td class="n">' + eur(g.prixEstime) + (g.prixDate ? '<small class="pdate' + (isStale(g) ? ' old' : '') + '">' + (isStale(g) ? '⏳ ' : '') + fdate(g.prixDate) + '</small>' : '') + '</td>' +
          '<td class="nowrap">' + esc(g.achat) + '</td><td>' + esc(g.version) + '</td><td class="n">' + esc(g.anneeSortie) + '</td><td class="n">' + esc(g.anneeAchat) + '</td><td>' + esc(g.test) + '</td>' +
          '<td>' + esc(g.desc100) + '</td><td>' + esc((g.notes || '').slice(0, 70)) + ((g.notes || '').length > 70 ? '…' : '') + '</td>' +
          '<td class="actions"><button class="btn small" data-act="edit-game" data-c="' + c.id + '" data-id="' + g.id + '">✏️</button> <button class="btn small danger" data-act="del-game" data-c="' + c.id + '" data-id="' + g.id + '">🗑</button></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    $('#results').innerHTML = h;
    S.curKeys = list.map((g) => c.id + '|' + g.id); paintBulk();
    if (S.mode === 'spine') paintSpines();
  }

  /* ---------- 7. Wishlists ---------- */
  const wishName = (k) => (DB.wishNames && DB.wishNames[k]) || k;
  function wishView(key) {
    const l = DB.wishlists[key];
    const mn = l.reduce((s, w) => s + (w.prixMin || 0) * (w.quantite || 1), 0), mx = l.reduce((s, w) => s + (w.prixMax || 0) * (w.quantite || 1), 0);
    const ACTS = '<button class="btn small" data-act="wshare" data-k="' + key + '">🔗 Partager cette liste</button><button class="btn small" data-act="rename-wishlist" data-k="' + key + '">✏️ Renommer</button><button class="btn small danger" data-act="del-wishlist" data-k="' + key + '">🗑 Supprimer la liste</button>';
    return '<div class="pagehead"><h2 class="page">Wishlist ' + esc(wishName(key)) + '</h2>' + (isMob() ? '<details class="pmenu"><summary class="btn small">⋯ Actions</summary><div class="pmenu-box">' + ACTS + '</div></details>' : '<div class="pageactions">' + ACTS + '</div>') + '</div><p class="sub">' + l.length + ' jeux à acheter · ' + new Set(l.map((w) => w.groupeLabel ? 'L' + plain(w.groupeLabel) : 'G' + (w.groupe || 0))).size + ' console' + (l.length && new Set(l.map((w) => w.groupeLabel ? 'L' + plain(w.groupeLabel) : 'G' + (w.groupe || 0))).size > 1 ? 's' : '') + (HIDE_PRICE ? '' : ' · budget estimé ' + eur(mn) + ' à ' + eur(mx) + ' (lignes sans prix chiffré ignorées)') + '</p>' +
      '<div class="toolbar"><input id="wishQ" type="search" placeholder="Filtrer…">' +
      '<label class="muted"><input type="checkbox" id="wishPrio"> Prioritaires</label><label class="muted"><input type="checkbox" id="wishCol"> ⭐ Collectors</label><span class="spacer"></span>' +
      '<div class="seg"><button data-act="wmode" data-m="table" class="' + (S.wishMode === 'table' ? 'on' : '') + '">Tableau</button><button data-act="wmode" data-m="cards" class="' + (S.wishMode === 'cards' ? 'on' : '') + '">Cartes</button><button data-act="wmode" data-m="wall" class="' + (S.wishMode === 'wall' ? 'on' : '') + '">Vitrine</button></div>' +
      '<button class="btn primary" data-act="add-wish" data-k="' + key + '">+ Ajouter</button></div><div id="results"></div>';
  }
  function paintWish() {
    const key = route()[1], l = DB.wishlists[key];
    const q = ($('#wishQ') || {}).value ? $('#wishQ').value.toLowerCase() : '';
    const prio = $('#wishPrio') && $('#wishPrio').checked, col = $('#wishCol') && $('#wishCol').checked;
    const list = l.filter((w) => (!q || JSON.stringify(w, (k, v) => (k === 'image' || k === 'imageEdition' || k === 'tranche' ? undefined : v)).toLowerCase().includes(q)) && (!prio || w.priorite) && (!col || isCollector(w.collector)));
    /* 1.4 : une « bande » par console (groupeLabel), puis des catégories propres à cette console */
    const bkOf = (w) => (w.groupeLabel ? 'L|' + plain(w.groupeLabel) : 'G|' + (w.groupe || 0));
    const bands = [], bmap = {};
    list.forEach((w) => { const k = bkOf(w); if (!bmap[k]) { bmap[k] = { k, label: w.groupeLabel || '', items: [] }; bands.push(bmap[k]); } bmap[k].items.push(w); });
    const bandHead = (b, tag) => {
      const cats = (DB.wishCats[key + '|' + b.k] || []);
      const ctl = READONLY ? '' : '<span class="bandctl"><button class="btn small" data-act="band-rename" data-k="' + key + '" data-b="' + esc(b.k) + '" title="Renommer / changer de console">✏️</button><button class="btn small" data-act="band-cats" data-k="' + key + '" data-b="' + esc(b.k) + '" title="Gérer les catégories de cette console">🏷 Catégories' + (cats.length ? ' (' + cats.length + ')' : '') + '</button><button class="btn small primary" data-act="band-add" data-k="' + key + '" data-b="' + esc(b.k) + '" title="Ajouter un jeu à cette console">+</button></span>';
      return '<' + tag[0] + ' class="' + tag[1] + '"' + (tag[0] === 'tr' ? '><td colspan="8"' : '') + '><div class="bandline"><span>🎮 ' + (b.label ? esc(b.label) : '<i class="muted">Console à renseigner</i>') + ' <small class="muted">· ' + b.items.length + ' jeu' + (b.items.length > 1 ? 'x' : '') + '</small></span>' + ctl + '</div>' + (tag[0] === 'tr' ? '</td></tr>' : '</' + tag[0] + '>');
    };
    const catSort = (b) => { const order = DB.wishCats[key + '|' + b.k] || []; const idx = (w) => { const i = order.indexOf(w.cat || ''); return w.cat ? (i < 0 ? 999 : i) : -1; }; return b.items.map((w, i) => [w, i]).sort((x, y) => idx(x[0]) - idx(y[0]) || x[1] - y[1]).map((x) => x[0]); };
    let h;
    if (!bands.length) h = '<div class="card">Aucun jeu dans cette liste.</div>';
    else if (S.wishMode === 'wall') {
      h = '';
      bands.forEach((b) => {
        h += bandHead(b, ['div', 'cardband']);
        let lc = null; h += '<div class="wall">';
        catSort(b).forEach((w) => {
          if ((w.cat || '') !== lc) { lc = w.cat || ''; if (lc) h += '<div class="catband">' + esc(lc) + '</div>'; }
          h += '<div class="vit' + (isCollector(w.collector) ? ' is-special' : '') + '" data-act="view-wish" data-k="' + key + '" data-id="' + w.id + '" title="' + esc(w.nom || '') + '" style="cursor:pointer">' +
            (w.image ? '<img src="' + esc(w.image) + '" alt="' + esc(w.nom) + '">' : '<span class="vph">' + (w.nom ? esc(w.nom) : '🎁') + '</span>') +
            '<span class="vcap"><b>' + esc(w.nom || 'Jeu à identifier') + '</b>' + (HIDE_PRICE || !w.prix ? '' : '<small>' + esc(w.prix) + '</small>') + '</span></div>';
        });
        h += '</div>';
      });
    } else if (S.wishMode === 'cards') {
      h = '<div class="grid cards">';
      bands.forEach((b) => {
        h += bandHead(b, ['div', 'cardband']);
        let lc = null;
        catSort(b).forEach((w) => {
          if ((w.cat || '') !== lc) { lc = w.cat || ''; if (lc) h += '<div class="catband">' + esc(lc) + '</div>'; }
          h += '<div class="game' + (isCollector(w.collector) ? ' is-special' : '') + '" data-act="view-wish" data-k="' + key + '" data-id="' + w.id + '">' +
            '<div class="gcover">' + (w.image ? '<img class="cv card" src="' + esc(w.image) + '" alt="" loading="lazy">' : '<span class="cv ph card">🎮</span>') + '</div>' +
            '<div class="gbody"><h4>' + (w.nom ? esc(w.nom) : '<span class="muted">Jeu à identifier</span>') + (isCollector(w.collector) ? ' <span class="ico gold">⭐</span>' : '') + '</h4>' +
            '<div class="row">' + (w.priorite ? '<span class="pill e-mauvais">priorité</span>' : '') + (w.version ? '<span class="pill">' + esc(w.version) + '</span>' : '') + (w.typeEdition ? '<span class="pill">' + esc(w.typeEdition) + '</span>' : '') + (isCollector(w.collector) ? '<span class="pill e-parfait">Collector</span>' : '') + '</div>' +
            '<p>' + esc([w.licence, w.date, w.description].filter(Boolean).join(' · ')) + '</p>' +
            '<p><b>' + (w.prix ? esc(w.prix) : '—') + '</b>' + (w.quantite > 1 ? ' · ×' + w.quantite : '') + '</p>' +
            (w.imageEdition ? '<p class="goldtxt">⭐ Photo du collector disponible</p>' : '') + '</div></div>';
        });
      });
      h += '</div>';
    } else {
      h = '<div class="tablewrap"><table><thead><tr><th>Jeu</th><th>Collector</th><th>Sortie</th><th>Version</th><th>Description</th><th>Estimation</th><th>Qté</th><th></th></tr></thead><tbody>';
      bands.forEach((b) => {
        h += bandHead(b, ['tr', 'band']);
        let lc = null;
        catSort(b).forEach((w) => {
          if ((w.cat || '') !== lc) { lc = w.cat || ''; if (lc) h += '<tr class="catrow"><td colspan="8">🏷 ' + esc(lc) + '</td></tr>'; }
          h += '<tr class="' + (isCollector(w.collector) ? 'is-special' : '') + '" data-act="view-wish" data-k="' + key + '" data-id="' + w.id + '" style="cursor:pointer"><td><div class="tcell">' + thumbs(w) + '<span class="title">' +
            (w.nom ? esc(w.nom) : '<span class="muted">Jeu à identifier</span>') + (isCollector(w.collector) ? ' <span class="ico gold">⭐</span>' : '') + '</span>' + (w.priorite ? ' <span class="pill e-mauvais">priorité</span>' : '') + '</div></td>' +
            '<td>' + pill(w.collector) + '</td><td>' + esc(w.date) + '</td><td>' + esc(w.version) + (w.typeEdition ? ' <small class="muted">' + esc(w.typeEdition) + '</small>' : '') + '</td><td>' + esc(w.description) + '</td><td class="nowrap">' + esc(w.prix) + '</td><td>' + w.quantite + '</td>' +
            '<td class="actions"><button class="btn small" data-act="buy-wish" data-k="' + key + '" data-id="' + w.id + '" title="Acheté ! Ajouter à ma collection">✅</button> <button class="btn small" data-act="edit-wish" data-k="' + key + '" data-id="' + w.id + '">✏️</button> <button class="btn small danger" data-act="del-wish" data-k="' + key + '" data-id="' + w.id + '">🗑</button></td></tr>';
        });
      });
      h += '</tbody></table></div>';
    }
    $('#results').innerHTML = h;
  }

  /* ---------- 8. Commandes ---------- */
  function orderView() {
    const om = S.orderMode || 'table', sg = (m, l) => '<button data-act="omode" data-m="' + m + '" class="' + (om === m ? 'on' : '') + '">' + l + '</button>';
    return '<h2 class="page">Précommandes & commandes</h2><p class="sub" id="orderSub"></p>' +
      '<div class="toolbar"><input id="orderQ" type="search" placeholder="Filtrer…"><span class="spacer"></span><div class="seg">' + sg('table', 'Tableau') + sg('cards', 'Cartes') + sg('wall', 'Vitrine') + sg('spine', 'Tranches') + '</div><button class="btn primary" data-act="add-order">+ Ajouter</button></div><div id="results"></div>';
  }
  function paintOrders() {
    const q = ($('#orderQ') || {}).value ? $('#orderQ').value.toLowerCase() : '';
    const list = DB.commandes.filter((o) => !q || JSON.stringify(o, (k, v) => (k === 'image' || k === 'imageEdition' || k === 'tranche' ? undefined : v)).toLowerCase().includes(q));
    const tot = DB.commandes.reduce((s, o) => s + (parseEuro(o.prix) || 0) * (o.quantite || 1), 0);
    $('#orderSub').textContent = DB.commandes.length + ' commandes · total en euros : ' + eur(tot) + ' (les prix en $ ne sont pas additionnés)';
    const om = S.orderMode || 'table';
    if (om !== 'table') {
      const nm = (o) => o.nom || 'Titre à renseigner', sp = (o) => (isCollector(o.collector) ? ' is-special' : '');
      let h2;
      if (!list.length) h2 = '<div class="card">Aucune commande.</div>';
      else if (om === 'wall') h2 = '<div class="wall">' + list.map((o) => '<div class="vit' + sp(o) + '" data-act="view-order" data-id="' + o.id + '" title="' + esc(nm(o)) + '" style="cursor:pointer">' +
        (o.image ? '<img src="' + esc(o.image) + '" alt="' + esc(o.nom) + '">' : '<span class="vph">' + (o.nom ? esc(o.nom) : '📦') + '</span>') +
        '<span class="vcap"><b>' + esc(nm(o)) + '</b><small>' + esc(o.statut || '') + (o.prix ? ' · ' + esc(o.prix) : '') + '</small></span></div>').join('') + '</div>';
      else if (om === 'cards') h2 = '<div class="grid cards">' + list.map((o) => '<div class="game' + sp(o) + '" data-act="view-order" data-id="' + o.id + '">' +
        '<div class="gcover">' + (o.image ? '<img class="cv card" src="' + esc(o.image) + '" alt="" loading="lazy">' : '<span class="cv ph card">📦</span>') + '</div>' +
        '<div class="gbody"><h4>' + esc(nm(o)) + (isCollector(o.collector) ? ' <span class="ico gold">⭐</span>' : '') + '</h4>' +
        '<div class="row">' + pill(o.statut === 'Reçu' ? 'Oui' : o.statut) + (isCollector(o.collector) ? '<span class="pill e-parfait">Collector</span>' : '') + '</div>' +
        '<p>' + esc([o.site, o.date].filter(Boolean).join(' · ')) + '</p><p><b>' + (o.prix ? esc(o.prix) : '—') + '</b>' + (o.quantite > 1 ? ' · ×' + o.quantite : '') + '</p>' +
        (o.livraison ? '<p class="muted">🚚 ' + esc(o.livraison) + '</p>' : '') + '</div></div>').join('') + '</div>';
      else h2 = '<div class="shelf">' + list.map((o) => { const hh = strHash(o.id + (o.nom || '')); return '<div class="sp-cell"><div class="spine' + sp(o) + '" data-act="view-order" data-id="' + o.id + '" title="' + esc(nm(o)) + '" data-gid="o' + o.id + '" data-src="' + esc(o.image || '') + '" style="cursor:pointer;width:' + SPINE_BOX[0] + 'px;height:' + SPINE_BOX[1] + 'px;--sp:hsl(' + (hh % 360) + ',34%,30%)"><span class="sp-top" style="background:#f0be3c"></span><span class="sp-title">' + esc(nm(o)) + '</span><span class="sp-ico">' + (isCollector(o.collector) ? '⭐' : '') + '</span></div></div>'; }).join('') + '</div>';
      $('#results').innerHTML = h2; if (om === 'spine') paintSpines(); return;
    }
    let h = '<div class="tablewrap"><table><thead><tr><th>Article</th><th>Statut</th><th>Collector</th><th>Sortie</th><th>Site</th><th>Qté</th><th>Prix</th><th>Prélèvement</th><th>Livraison</th><th></th></tr></thead><tbody>';
    list.forEach((o) => {
      h += '<tr class="' + (isCollector(o.collector) ? 'is-special' : '') + '" data-act="view-order" data-id="' + o.id + '" style="cursor:pointer"><td><div class="tcell">' + thumbs(o) + '<span class="title">' + (o.nom ? esc(o.nom) : '<span class="muted">Titre à renseigner</span>') + (isCollector(o.collector) ? ' <span class="ico gold">⭐</span>' : '') + '</span></div></td><td>' + pill(o.statut === 'Reçu' ? 'Oui' : o.statut) + '</td><td>' + pill(o.collector) + '</td><td>' + esc(o.date) + '</td><td>' + esc(o.site) + '</td><td>' + o.quantite + '</td><td class="n">' + esc(o.prix) + '</td><td>' + esc(o.prelevement) + '</td><td>' + esc(o.livraison) + '</td>' +
        '<td class="actions"><button class="btn small" data-act="edit-order" data-id="' + o.id + '">✏️</button> <button class="btn small danger" data-act="del-order" data-id="' + o.id + '">🗑</button></td></tr>';
    });
    $('#results').innerHTML = h + '</tbody></table></div>';
  }

  /* ---------- 9. Paramètres ---------- */
  function settingsView() {
    return '<h2 class="page">Général</h2><p class="sub">Version ' + APP_VERSION + ' · tes données sont enregistrées dans ce navigateur. Fais régulièrement une sauvegarde JSON.</p>' +
      '<div class="card"><h3>Sauvegarde</h3><p class="muted" style="margin:0 0 10px">Dernière sauvegarde : <b>' + ago(DB.lastBackup) + '</b></p><div class="toolbar" style="margin-top:0"><button class="btn primary" data-act="export-json">⬇ Exporter tout (JSON)</button>' +
      '<label class="btn">⬆ Importer un JSON<input type="file" id="importFile" accept=".json" hidden></label></div></div>' +
      '<div class="card"><h3>Espace de stockage</h3>' + gauge() + legacyBtn() + '<div class="toolbar"><button class="btn" data-act="optimize">🗜 Optimiser mes photos</button></div><p class="muted" style="margin:0">Réduit le poids des photos déjà ajoutées (sans changer leur apparence à l\'écran).</p></div>' +
      '<div class="card"><h3>Prix et estimations</h3><p class="muted" style="margin:0 0 10px">Importe un fichier CSV de prix (par exemple l\'export de ta collection sur PriceCharting) : les estimations des jeux dont le titre correspond sont mises à jour, avec la date du jour.</p>' +
      '<div class="toolbar" style="margin-top:0"><label class="btn">⬆ Importer des prix (CSV)<input type="file" id="priceFile" accept=".csv,.txt" hidden></label>' +
      '<button class="btn" data-act="fresh">Considérer toutes mes estimations comme à jour aujourd\'hui</button><a class="btn" href="https://www.pricecharting.com/" target="_blank" rel="noopener">Ouvrir PriceCharting ↗</a></div></div>' +
      '<div class="card"><h3>Export CSV d\'une console</h3><div class="toolbar">' + DB.consoles.map((c) => '<button class="btn" data-act="export-csv" data-id="' + c.id + '">' + esc(c.nom) + '</button>').join('') + '</div></div>' +
      histCard() + orderCard() +
      syncCard() + shareCard() +
      '<div class="card"><h3>Zone dangereuse</h3><button class="btn danger" data-act="reset">Revenir aux données de départ</button></div>';
  }

  /* ---------- 10. Formulaires ---------- */
  function encodeCanvas(cv) {
    const w = cv.toDataURL('image/webp', 0.85); /* WebP : léger et garde la transparence */
    return w.indexOf('data:image/webp') === 0 ? w : cv.toDataURL('image/png');
  }
  const IMG_MAX = 760; /* 1.4 : jaquettes enregistrées jusqu'à 760 px (avant : 380) */
  function resizeImage(file, cb, spine) {
    const img = new Image();
    img.onload = () => {
      if (spine) { /* tranche : redressée si horizontale, puis mise à la taille standard */
        let src = img;
        if (img.width > img.height * 1.2) { const r = document.createElement('canvas'); r.width = img.height; r.height = img.width; const rx = r.getContext('2d'); rx.translate(r.width, 0); rx.rotate(Math.PI / 2); rx.drawImage(img, 0, 0); src = r; }
        cb(encodeCanvas(fitSpine(src, src.width, src.height))); return;
      }
      const k = Math.min(1, IMG_MAX / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      cb(encodeCanvas(cv));
    };
    img.src = URL.createObjectURL(file);
  }

  /* Types de champs : text, number, textarea, select, check, choice (liste + « + »), image */
  function openForm(title, fields, values, onSubmit) {
    const lists = {};
    let h = '<div class="form-grid">';
    fields.forEach((f, i) => {
      let v = values[f.k] == null ? '' : values[f.k];
      if (f.type === 'images' && !v && values.imageEdition) v = [values.imageEdition];
      const hidden = (f.showIf && !values[f.showIf]) || (f.hideIf && [].concat(f.hideIf).some((n) => values[n])) ? ' hidden' : '';
      h += '<div class="field' + (f.wide ? ' wide' : '') + (f.type === 'check' ? ' checkfield' : '') + '"' + (f.showIf ? ' data-if="' + f.showIf + '"' : '') + (f.hideIf ? ' data-hideif="' + [].concat(f.hideIf).join(' ') + '"' : '') + ' style="' + (hidden ? 'display:none' : '') + '">';
      if (f.type === 'check') {
        h += '<label class="chk"><input type="checkbox" name="' + f.k + '"' + (v ? ' checked' : '') + '> <span>' + esc(f.label) + '</span></label>';
      } else {
        h += '<label>' + esc(f.label) + '</label>';
        if (f.type === 'images') {
          const arr = Array.isArray(v) ? v : (v ? [v] : []);
          h += '<input type="hidden" name="' + f.k + '" value="' + esc(JSON.stringify(arr)) + '"><div class="multiimg" data-name="' + f.k + '"><div class="mthumbs"></div><label class="btn small addph">＋ Ajouter des photos<input type="file" accept="image/*" multiple hidden></label></div>';
        } else if (f.type === 'image') {
          h += '<input type="hidden" name="' + f.k + '" value="' + esc(v) + '"><div class="imgfield" data-name="' + f.k + '"><img class="cv sm' + (v ? '' : ' hidden') + '" src="' + esc(v) + '" alt="">' +
            '<input type="file" accept="image/*"><button type="button" class="btn small clr">Retirer</button></div>';
        } else if (f.type === 'choice') {
          let opts = (DB.options[f.opt] || []).slice();
          if (v && opts.indexOf(v) < 0) opts.push(v);
          if (f.opt !== 'etats') opts.sort((a, b) => a.localeCompare(b, 'fr'));
          h += '<div class="choicewrap" data-opt="' + f.opt + '" data-key="' + f.k + '"><div class="choice"><select name="' + f.k + '"><option value="">—</option>' +
            opts.map((o) => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' +
            '<button type="button" class="btn small plus" title="Ajouter un choix à la liste">＋</button><button type="button" class="btn small minus" title="Retirer des choix de la liste">−</button></div>' +
            '<div class="rmbox" style="display:none"></div>' +
            '<div class="addbox" style="display:none"><input type="text" placeholder="Nouveau choix…"><button type="button" class="btn small primary ok">Ajouter</button></div></div>';
        } else if (f.type === 'textarea') h += '<textarea name="' + f.k + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>' + esc(v) + '</textarea>';
        else if (f.type === 'select') h += '<select name="' + f.k + '">' + f.opts.map((o, j) => '<option' + (f.names ? ' value="' + esc(o) + '"' : '') + (o === v ? ' selected' : '') + '>' + esc(f.names ? f.names[j] : o) + '</option>').join('') + '</select>';
        else {
          h += '<input name="' + f.k + '" type="' + (f.type || 'text') + '" ' + (f.ph ? 'placeholder="' + esc(f.ph) + '" ' : '') + (f.type === 'number' ? 'step="any" ' : '') + (f.list ? 'list="dl' + i + '" ' : '') + 'value="' + esc(v) + '">';
          if (f.list) lists[i] = f.list;
        }
      }
      h += '</div>';
    });
    h += '</div>';
    Object.keys(lists).forEach((i) => { h += '<datalist id="dl' + i + '">' + lists[i].map((o) => '<option value="' + esc(o) + '">').join('') + '</datalist>'; });
    h += '<div class="form-actions"><button type="button" class="btn" id="cancelForm">Annuler</button><button class="btn primary" type="submit">Enregistrer</button></div>';

    $('#modalTitle').textContent = title;
    $('.modal-box').classList.remove('wide');
    const form = $('#modalForm'); form.innerHTML = h; FORM_OPEN = true; FORM_DIRTY = false;
    form.addEventListener('input', () => { FORM_DIRTY = true; }); form.addEventListener('change', () => { FORM_DIRTY = true; });

    /* Cases à cocher qui affichent d'autres champs (ex. édition spéciale) */
    const isOn = (n) => !!(form.elements[n] && form.elements[n].checked);
    const applyVis = () => {
      /* showIf ET hideIf peuvent se cumuler sur un même champ : on calcule les deux ensemble */
      form.querySelectorAll('[data-if],[data-hideif]').forEach((e) => {
        const shown = (!e.dataset.if || isOn(e.dataset.if)) && !(e.dataset.hideif && e.dataset.hideif.split(' ').some(isOn));
        e.style.display = shown ? '' : 'none';
      });
    };
    form.querySelectorAll('input[type=checkbox]').forEach((cb) => { cb.onchange = applyVis; });
    /* Plusieurs photos (édition collector) */
    form.querySelectorAll('.multiimg').forEach((w) => {
      const hid = form.elements[w.dataset.name], box = w.querySelector('.mthumbs'), file = w.querySelector('input[type=file]');
      const get = () => { try { return JSON.parse(hid.value || '[]'); } catch (e) { return []; } };
      const paint = () => { box.innerHTML = get().map((u, i) => '<span class="mth"><img src="' + esc(u) + '" alt=""><button type="button" data-i="' + i + '" title="Retirer cette photo">✕</button></span>').join(''); box.querySelectorAll('button').forEach((b) => { b.onclick = () => { const a = get(); a.splice(Number(b.dataset.i), 1); hid.value = JSON.stringify(a); FORM_DIRTY = true; paint(); }; }); };
      file.onchange = () => { const fs = [...file.files]; file.value = ''; let todo = fs.length; fs.forEach((f) => resizeImage(f, (url) => { const a = get(); a.push(url); hid.value = JSON.stringify(a); FORM_DIRTY = true; if (--todo <= 0) paint(); })); };
      paint();
    });
    /* Photos : image réduite avant enregistrement */
    form.querySelectorAll('.imgfield').forEach((w) => {
      const hid = form.elements[w.dataset.name], prev = w.querySelector('img'), file = w.querySelector('input[type=file]');
      file.onchange = () => { if (file.files[0]) resizeImage(file.files[0], (url) => { hid.value = url; prev.src = url; prev.classList.remove('hidden'); }, w.dataset.name === 'tranche'); };
      w.querySelector('.clr').onclick = () => { hid.value = ''; prev.classList.add('hidden'); file.value = ''; };
    });
    /* Listes déroulantes avec le petit « + » pour ajouter un choix */
    form.querySelectorAll('.choicewrap').forEach((w) => {
      const sel = w.querySelector('select'), box = w.querySelector('.addbox'), inp = box.querySelector('input'), opt = w.dataset.opt;
      const addChoice = () => {
        const val = inp.value.trim(); if (!val) return;
        if (DB.options[opt].indexOf(val) < 0) { DB.options[opt].push(val); }
        if (DB.removedOpts && DB.removedOpts[opt]) DB.removedOpts[opt] = DB.removedOpts[opt].filter((x) => x !== val);
        save();
        if (![...sel.options].some((o) => o.value === val)) { const o = document.createElement('option'); o.textContent = val; sel.appendChild(o); }
        sel.value = val; inp.value = ''; box.style.display = 'none';
      };
      const rmb = w.querySelector('.rmbox'), minus = w.querySelector('.minus');
      const paintRm = () => {
        const cur = sel.value, l = (DB.options[opt] || []).slice(); if (opt !== 'etats') l.sort((a, b) => a.localeCompare(b, 'fr'));
        rmb.innerHTML = '<small class="muted">Touche ✕ pour retirer un choix de la liste (les jeux qui l\'utilisent le gardent).</small><div class="rmchips">' + (l.map((o) => '<span class="rmchip">' + esc(o) + ' <button type="button" data-rm="' + esc(o) + '" title="Retirer ce choix">✕</button></span>').join('') || '<span class="muted">Liste vide</span>') + '</div>';
        rmb.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => {
          const val = b.dataset.rm, n = optUsage(opt, val);
          if (!confirm('Retirer « ' + val + ' » de la liste ?' + (n ? '\n' + n + ' élément' + (n > 1 ? 's' : '') + ' l\'utilise' + (n > 1 ? 'nt' : '') + ' encore : ils le gardent, mais il ne sera plus proposé.' : ''))) return;
          DB.options[opt] = DB.options[opt].filter((x) => x !== val);
          DB.removedOpts = DB.removedOpts || {}; (DB.removedOpts[opt] = DB.removedOpts[opt] || []).indexOf(val) < 0 && DB.removedOpts[opt].push(val);
          save();
          document.querySelectorAll('.choicewrap[data-opt="' + opt + '"] select').forEach((sl) => { [...sl.options].forEach((o) => { if (o.value === val && o.value !== sl.value) o.remove(); }); });
          paintRm();
        }; });
        void cur;
      };
      minus.onclick = () => { if (rmb.style.display === 'none') { paintRm(); rmb.style.display = 'block'; } else rmb.style.display = 'none'; };
      w.querySelector('.plus').onclick = () => { box.style.display = box.style.display === 'none' ? 'flex' : 'none'; if (box.style.display === 'flex') inp.focus(); };
      box.querySelector('.ok').onclick = addChoice;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addChoice(); } };
    });

    form.onsubmit = (e) => {
      e.preventDefault();
      const out = {};
      fields.forEach((f) => {
        const el = form.elements[f.k];
        if (f.type === 'check') out[f.k] = el.checked;
        else if (f.type === 'images') { try { out[f.k] = JSON.parse(el.value || '[]'); } catch (er) { out[f.k] = []; } if (f.k === 'imagesEdition') out.imageEdition = out[f.k][0] || ''; }
        else if (f.type === 'number') out[f.k] = el.value.trim() === '' ? null : Number(el.value);
        else out[f.k] = el.value.trim();
      });
      closeModal(); onSubmit(out);
    };
    $('#cancelForm').onclick = closeModal;
    $('#modal').classList.remove('hidden');
  }
  /* Combien d'éléments utilisent un choix (pour prévenir avant de le retirer) */
  function optUsage(opt, val) {
    const keys = { etats: ['support', 'boite', 'qualite'], notices: ['notice'], licences: ['licence'], versions: ['version'], editions: ['typeEdition'], langues: ['langueBoite'], marques: ['marque'], supports: ['support'] }[opt] || [];
    let n = 0;
    DB.consoles.forEach((c) => { if (opt === 'marques' && c.marque === val) n++; if (opt === 'supports' && c.support === val) n++; if (opt === 'marques' || opt === 'supports') return; c.games.forEach((g) => { if (keys.some((k) => g[k] === val)) n++; if (opt === 'etats' && g.notice === val) n++; }); });
    return n;
  }
  let FORM_OPEN = false, FORM_DIRTY = false;
  function closeModal() { LAST_VIEW = null; const ex = $('#modalExpand'); if (ex) ex.classList.add('hidden'); FORM_OPEN = false; FORM_DIRTY = false; $('#modal').classList.add('hidden'); $('#modalForm').innerHTML = ''; $('.modal-box').classList.remove('wide'); }
  /* Fermeture « douce » (clic à côté, Échap, croix) : un formulaire modifié demande confirmation, un clic à côté ne le ferme jamais */
  function softClose(outside) {
    if (FORM_OPEN) { if (outside) return; if (FORM_DIRTY && !confirm('Fermer sans enregistrer ? Ce que tu as saisi sera perdu.')) return; }
    closeModal();
  }

  /* Jeu lié : ex. version Switch 2 (gratuite avec Nintendo Switch Online) débloquée grâce à la cartouche Switch 1 */
  function linkField(c) {
    const o = [''], n = ['— Aucun —'];
    DB.consoles.forEach((k) => { if (k.id === c.id) return; k.games.filter((x) => x.nom).slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).forEach((x) => { o.push(k.id + '|' + x.id); n.push(x.nom + ' (' + k.nom + ')'); }); });
    return { k: 'lien', label: '🔗 Débloqué grâce à un autre jeu', type: 'select', opts: o, names: n, wide: true };
  }
  const linkTarget = (g) => { if (!g.lien) return null; const [cid, gid] = g.lien.split('|'), c = consoleById(cid), x = c && c.games.find((y) => y.id === gid); return x ? { c, g: x } : null; };
  function linkedFrom(g) {
    const own = DB.consoles.find((k) => k.games.indexOf(g) >= 0), out = []; if (!own) return out;
    DB.consoles.forEach((k) => k.games.forEach((x) => { if (x.lien === own.id + '|' + g.id) out.push({ c: k, g: x }); }));
    return out;
  }
  const isFig = (c) => !!c && /amiibo|figurine/i.test((c.nom || '') + ' ' + (c.support || ''));
  function gameFields(c) {
    if (isFig(c)) return [
      { k: 'nom', label: 'Nom de la figurine / carte', wide: true },
      { k: 'typeEdition', label: 'Type', type: 'choice', opt: 'editions', ph: '' },
      { k: 'licence', label: 'Série Amiibo (ex. Super Smash Bros., Zelda)', type: 'choice', opt: 'licences' },
      { k: 'version', label: 'Région / version', type: 'choice', opt: 'versions' },
      { k: 'boite', label: 'Boîte', type: 'choice', opt: 'etats' },
      { k: 'support', label: 'État de la figurine', type: 'choice', opt: 'etats' },
      { k: 'quantite', label: 'Quantité', type: 'number' },
      { k: 'prixEstime', label: 'Prix estimé (€)', type: 'number' },
      { k: 'achat', label: 'Prix d\'achat & Magasin', ph: 'ex. 15€ - Micromania' },
      { k: 'anneeSortie', label: 'Année de sortie' },
      { k: 'special', label: '⭐ Édition spéciale / rare', type: 'check' },
      { k: 'editionNote', label: 'Détail', showIf: 'special', wide: true },
      { k: 'imagesEdition', label: 'Photos supplémentaires', type: 'images', showIf: 'special', wide: true },
      { k: 'notes', label: 'Notes', type: 'textarea', wide: true },
      { k: 'image', label: 'Photo', type: 'image', wide: true },
    ];
    const f = [
      { k: 'nom', label: 'Nom du jeu', wide: true },
      { k: 'demat', label: '☁️ Jeu dématérialisé', type: 'check' },
      { k: 'boiteSeule', label: '📦 Boîte seule (sans le jeu)', type: 'check', hideIf: 'demat' },
    ];
    if (isSwitch2(c)) f.push({ k: 'gamekey', label: '🔑 Game-Key Card', type: 'check', hideIf: 'demat' });
    return f.concat([
      { k: 'licence', label: 'Licence / série', type: 'choice', opt: 'licences' },
      { k: 'version', label: 'Version', type: 'choice', opt: 'versions' },
      { k: 'typeEdition', label: 'Édition', type: 'choice', opt: 'editions' },
      { k: 'autreLangue', label: '🌍 Boîte dans une autre langue que la version', type: 'check', hideIf: 'demat' },
      { k: 'langueBoite', label: 'Langue de la boîte', type: 'choice', opt: 'langues', showIf: 'autreLangue', hideIf: 'demat' },
      { k: 'support', label: c.support, type: 'choice', opt: 'etats', hideIf: ['demat', 'boiteSeule'] },
      { k: 'boite', label: 'Boîte', type: 'choice', opt: 'etats', hideIf: 'demat' },
      { k: 'notice', label: 'Notice', type: 'choice', opt: 'notices', hideIf: 'demat' },
      { k: 'qualite', label: 'Qualité globale', type: 'choice', opt: 'etats', hideIf: 'demat' },
      ...(isSwitch2(c) || isPS5(c) ? [linkField(c)] : []),
      { k: 'pretQui', label: '🤝 Prêté à (laisser vide si le jeu est à la maison)', ph: 'ex. Thomas' },
      { k: 'pretDepuis', label: 'Prêté depuis le', type: 'date' },
      { k: 'exemplaire', label: 'Exemplaire', ph: 'ex. Exemplaire 2 (si tu en as plusieurs)' },
      { k: 'quantite', label: 'Quantité', type: 'number' },
      { k: 'prixEstime', label: 'Prix estimé (€)', type: 'number' },
      { k: 'achat', label: 'Prix d\'achat & Magasin', ph: 'ex. 25€ - Cash Express' },
      { k: 'anneeSortie', label: 'Année de sortie' }, { k: 'anneeAchat', label: 'Année d\'achat' },
      { k: 'test', label: 'Test', list: ['Jeu Fonctionnel', 'A tester'] },
      { k: 'desc100', label: 'Objectif / avancement 100 %', list: ['Un jour je le ferais à 100%', 'Pas prévu de 100%'] },
      { k: 'platine', label: '🏆 Terminé à 100 %', type: 'check' },
      { k: 'special', label: '⭐ Édition spéciale', type: 'check' },
      { k: 'editionNote', label: 'Détail de l\'édition', ph: 'ex. Steelbook, Day One…', showIf: 'special', wide: true },
      { k: 'imagesEdition', label: 'Photos de l\'édition spéciale', type: 'images', showIf: 'special', wide: true },
      { k: 'contenu', label: 'Jeux contenus (2 en 1, compilation)', type: 'textarea', ph: 'Un jeu par ligne, ex. :\nSonic Advance | Sonic\nSonic Pinball Party | Sonic', wide: true },
      { k: 'notes', label: 'Notes - Histoire', type: 'textarea', wide: true },
      { k: 'image', label: 'Jaquette', type: 'image', wide: true },
      { k: 'tranche', label: 'Tranche du jeu', type: 'image', wide: true },
    ]);
  }

  function editGame(cid, gid, pre, done) {
    const c = consoleById(cid);
    const isNew = !gid;
    const g = isNew ? Object.assign({ support: c.support === 'CD' ? 'Neuf' : 'Très Bon Etat', quantite: 1 }, pre || {}) : c.games.find((x) => x.id === gid);
    const vals = Object.assign({}, g, { demat: isDemat(g) || !!(pre && pre.demat), autreLangue: !!(g.langueBoite || (pre && pre.langueBoite)) });
    openForm(isNew ? 'Ajouter un jeu – ' + c.nom : 'Modifier le jeu', gameFields(c), vals, (v) => {
      if (isFig(c)) { v.notice = v.notice || 'Oui'; v.qualite = v.qualite || v.support; }
      if (v.lien) v.demat = true;
      const wasBox = !isNew && g.boiteSeule;
      if (v.demat) { v.support = 'Démat'; v.boite = ''; v.notice = ''; v.qualite = ''; v.gamekey = false; v.boiteSeule = false; v.langueBoite = ''; }
      else if (v.boiteSeule) { v.support = ''; v.gamekey = false; }
      else if (v.support === 'Démat' || (wasBox && !v.support)) v.support = 'Très Bon Etat';
      if (!v.autreLangue) v.langueBoite = '';
      delete v.autreLangue;
      if (/collector/i.test(v.typeEdition || '')) { v.special = true; v.typeEdition = ''; }
      delete v.demat;
      v.prixAchat = parseEuro(v.achat);
      if (v.licence && DB.options.licences.indexOf(v.licence) < 0) DB.options.licences.push(v.licence);
      if (v.prixEstime != null && (isNew || Number(v.prixEstime) !== Number(g.prixEstime))) v.prixDate = Date.now();
      if (v.tranche && v.tranche !== g.tranche) v.trancheV = 1;
      if (isNew) { v.id = uid(); v.groupe = 0; v.section = 'Principal'; v.ajoute = Date.now(); c.games.push(v); } else Object.assign(g, v);
      save(); renderNav(); refresh(); toast('Jeu enregistré');
      if (done) done();
    });
  }

  /* Fiche détaillée d'un jeu */
  /* Morceaux de la fiche d'un jeu (partagés entre la fenêtre de détail et la vitrine) */
  const gBadges = (g, st) => '<div class="badges">' + (g.platine ? '<span class="badge plat">🏆 Terminé à 100 %</span>' : '') + (g.special ? '<span class="badge gold">⭐ Édition spéciale</span>' : '') + (g.gamekey ? '<span class="badge e-info">🔑 Game-Key Card</span>' : '') +
    '<span class="badge e-' + etatKey(st === 'Complet' ? 'Parfait' : st === 'Loose' ? 'Non' : st === 'Démat' || st === 'Boîte seule' ? 'Démat' : 'Abimé') + '">' + esc(st) + '</span></div>';
  const gStates = (c, g) => '<div class="etats">' + [[c.support === 'CD' ? '💿' : '🎮', c.support, g.boiteSeule ? 'Absent' : g.support], ['📦', 'Boîte', g.boite], ['📖', 'Notice', g.notice], ['✨', 'Qualité globale', g.qualite]]
    .map((x) => '<div class="etat e-' + etatKey(x[2]) + '"><i>' + x[0] + '</i><div><span>' + esc(x[1]) + '</span><b>' + esc(x[2] || '—') + '</b></div></div>').join('') + '</div>';
  function gValue(c, g) {
    const stale = g.prixEstime != null && isStale(g);
    return '<div class="dsec"><div class="dsechead"><h4>Valeur et achat</h4><a class="btn small" target="_blank" rel="noopener" href="https://www.pricecharting.com/search-products?type=prices&q=' + encodeURIComponent((g.nom || '') + ' ' + c.nom) + '">🔎 Voir sur PriceCharting</a></div><div class="etats">' +
      (HIDE_PRICE ? '' : '<div class="etat plain big"><i>💰</i><div><span>Prix estimé</span><b>' + eur(g.prixEstime) + '</b><small class="pdate' + (stale ? ' old' : '') + '">' + (g.prixDate ? (stale ? '⏳ ' : '') + 'mis à jour le ' + fdate(g.prixDate) : 'date de mise à jour non renseignée') + '</small></div></div>') +
      (READONLY ? '' : '<div class="etat plain"><i>🛒</i><div><span>Prix d\'achat & Magasin</span><b>' + esc(g.achat || '—') + '</b></div></div>') +
      '<div class="etat plain"><i>🔢</i><div><span>Quantité</span><b>' + esc(g.quantite) + '</b></div></div></div>' + histList(g) + '</div>';
  }
  function gMore(g) {
    let lk = '';
    const tg = linkTarget(g), fr = linkedFrom(g), lnk = (x) => '<a href="#/game/' + x.c.id + '/' + x.g.id + '">' + esc(x.g.nom || 'Sans titre') + ' <span class="muted">(' + esc(x.c.nom) + ')</span></a>';
    if (tg) lk += '<div class="dsec linkbox"><h4>🔗 Débloqué grâce à</h4><p style="margin:0">' + lnk(tg) + '<br><span class="muted">Il faut garder ce jeu (cartouche ou disque) pour accéder à cette version.</span></p></div>';
    if (fr.length) lk += '<div class="dsec linkbox"><h4>🔗 Donne accès à</h4><p style="margin:0">' + fr.map(lnk).join('<br>') + '</p></div>';
    const info = [['Année de sortie', g.anneeSortie], ['Année d\'achat', g.anneeAchat], ['Version', g.version], ['Édition', g.typeEdition], ['Langue de la boîte', g.langueBoite], ['Licence', g.licence], ['Test', g.test], ['Objectif / avancement 100 %', g.desc100]].filter((r) => r[1]);
    const own = DB.consoles.find((k) => k.games.indexOf(g) >= 0);
    const cps = own ? own.games.filter((x) => x !== g && x.nom && sameEd(x, g)) : [];
    if (cps.length) lk += '<div class="dsec linkbox"><h4>Autres exemplaires</h4><p style="margin:0">' + cps.map((x) => '<a href="#/game/' + own.id + '/' + x.id + '">' + esc(x.exemplaire || x.version || 'Exemplaire') + '</a> <span class="muted">· ' + esc(statut(x)) + (x.qualite ? ' · ' + esc(x.qualite) : '') + '</span>').join('<br>') + '</p></div>';
    const ci = compilItems(g);
    if (ci.length) lk += '<div class="dsec linkbox"><h4>💽 ' + ci.length + ' jeux sur cette cartouche</h4><p style="margin:0">' + ci.map((x) => esc(x.t) + (x.l ? ' <span class="muted">· ' + esc(x.l) + '</span>' : '')).join('<br>') + '</p></div>';
    let h = lk;
    if (info.length) h += '<div class="dsec"><h4>Informations</h4><dl class="dgrid">' + info.map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl></div>';
    if (g.special) h += '<div class="dsec goldbox"><h4>⭐ Édition spéciale / collector</h4><div class="dedition">' + edImgs(g).map((u) => zoomImg(u, 'eimg')).join('') + '<p>' + esc(g.editionNote || 'Pas de détail renseigné.') + '</p></div></div>';
    if (g.notes) h += '<div class="dsec"><h4>Notes - Histoire</h4><p class="dnotes">' + esc(g.notes) + '</p></div>';
    return h;
  }

  function viewGame(cid, gid) {
    const c = consoleById(cid), g = c.games.find((x) => x.id === gid); if (!g) return;
    const st = statut(g);
    let h = '<div class="dhero' + rowClass(g) + '"><div class="dcover">' + (g.image ? zoomImg(g.image, 'dimg') : '<span class="cv ph big">🎮</span>') + '</div><div class="dinfo">' + gBadges(g, st) +
      '<h2 class="dtitle">' + gameTitle(g) + '</h2><p class="dsub">' + [c.nom, g.licence, g.version, g.anneeSortie].filter(Boolean).map(esc).join(' · ') + '</p>' +
      '<div class="dsubsec"><h4>État de l\'exemplaire</h4>' + gStates(c, g) + '</div></div></div>' + gValue(c, g) + gMore(g) +
      '<div class="form-actions"><button type="button" class="btn danger" data-act="del-game" data-c="' + cid + '" data-id="' + gid + '">Supprimer</button>' +
      (READONLY ? '' : '<button type="button" class="btn" data-act="add-copy" data-c="' + cid + '" data-id="' + gid + '">➕ Autre exemplaire</button>') +
      '<button type="button" class="btn primary" data-act="edit-game" data-c="' + cid + '" data-id="' + gid + '">Modifier</button></div>';
    showModal('', h, true, '#/game/' + cid + '/' + gid);
  }

  /* ---------- Fiche vitrine : une page par jeu, grande jaquette ---------- */
  function vitrineView(cid, gid) {
    const c = consoleById(cid), n = c.games.length, i = c.games.findIndex((x) => x.id === gid), g = c.games[i];
    const prev = c.games[(i - 1 + n) % n], next = c.games[(i + 1) % n], st = statut(g);
    const link = (x, t, label) => '<a class="btn small" href="#/game/' + cid + '/' + x.id + '" title="' + t + '">' + label + '</a>';
    let h = '<div class="vnav"><a class="btn small" href="#/console/' + cid + '">← ' + esc(c.nom) + '</a><span class="vcount">' + (i + 1) + ' / ' + n + '</span><span class="spacer"></span>' +
      link(prev, 'Précédent (←)', '‹ Précédent') + link(next, 'Suivant (→)', 'Suivant ›') + '<button class="btn small" data-act="edit-game" data-c="' + cid + '" data-id="' + gid + '">✏️ Modifier</button></div>';
    h += '<div class="vstage' + rowClass(g) + '"><div class="vleft"><div class="vcover">' +
      (g.image ? '<img id="vmain" class="zoomable" data-act="zoom" data-src="' + esc(g.image) + '" src="' + esc(g.image) + '" alt="">' : '<span class="vnone">🎮</span>') + '</div>' +
      ((g.image ? 1 : 0) + edImgs(g).length > 1 ? '<div class="vthumbs">' + [g.image].concat(edImgs(g)).filter(Boolean).map((u, i) => '<button' + (i === 0 ? ' class="on"' : '') + ' data-act="vswap" data-src="' + esc(u) + '" title="' + (g.image && i === 0 ? 'Jaquette' : 'Édition collector') + '"><img src="' + esc(u) + '" alt=""></button>').join('') + '</div>' : '') + (isCaseGame(c, g) ? caseHtml() : '') + '</div>' +
      '<div class="vside">' + gBadges(g, st) + '<h2 class="vtitle">' + gameTitle(g) + '</h2><p class="dsub">' + [c.nom, g.licence, g.version, g.anneeSortie].filter(Boolean).map(esc).join(' · ') + '</p>' +
      '<div class="dsubsec"><h4>État de l\'exemplaire</h4>' + gStates(c, g) + '</div>' + gValue(c, g) + gMore(g) + '</div></div>';
    return h;
  }
  /* Boîte 3D qui s'ouvre (ton test d'animation) – réservée pour l'instant à Sonic Unleashed sur Wii */
  const isCaseGame = (c, g) => /\bwii\b(?!\s*u)/i.test((c.nom || '').trim()) && /sonic\s*unleashed/i.test(g.nom || '');
  const BX = 'images/boite/unleashed-wii-';
  function boxOverlay() {
    let ov = $('#bxov'); if (ov) return ov;
    ov = document.createElement('div'); ov.id = 'bxov'; ov.className = 'bxov';
    ov.innerHTML = '<div class="bxtop"><img src="' + BX + 'logo.webp" alt=""><button class="bxbtn" data-bx="close">✕ Fermer</button></div>' +
      '<div class="bxstage" id="bxstage"><div class="bxpose"><div class="bxrot" id="bxrot"><div class="bxbox">' +
      '<div class="bxf bxback" style="background-image:url(' + BX + 'back.webp)"></div><div class="bxf bxtray"></div>' +
      '<div class="bxf bxspine" style="background-image:url(' + BX + 'spine.webp)"></div><div class="bxf bxspine bxin"></div><div class="bxf bxedge bxr"></div><div class="bxf bxedge bxt"></div><div class="bxf bxedge bxb"></div>' +
      '<div class="bxdiscwrap"><div class="bxdisc" style="background-image:url(' + BX + 'disc.webp)"></div></div>' +
      '<div class="bxdoor"><div class="bxf bxfront" style="background-image:url(' + BX + 'front.webp)"></div><div class="bxf bxinner"></div></div>' +
      '</div></div></div></div><div class="bxbar"><button class="bxbtn p" data-bx="tog" id="bxtog">Ouvrir la boîte</button><button class="bxbtn" data-bx="spin" id="bxspin">↻ Faire tourner</button></div>' +
      '<div class="bxcap">Glisse au doigt ou à la souris pour tourner la boîte et voir la tranche et le dos.</div>';
    document.body.appendChild(ov);
    const st = $('#bxstage'), rot = $('#bxrot'), tog = $('#bxtog'), sp = $('#bxspin');
    const B = ov.bx = { ry: 24, rx: 6, auto: false, raf: 0, t: 0 };
    const apply = () => { rot.style.setProperty('--ry', B.ry + 'deg'); rot.style.setProperty('--rx', B.rx + 'deg'); };
    B.apply = apply;
    B.setOpen = (v) => { st.classList.toggle('open', v); tog.textContent = v ? 'Fermer la boîte' : 'Ouvrir la boîte'; if (v) { B.ry = 14; B.rx = 6; apply(); } };
    const loop = () => { if (!B.auto) return; B.ry += 0.6; apply(); B.raf = requestAnimationFrame(loop); };
    B.show = () => { ov.classList.add('on'); B.setOpen(false); B.ry = 24; B.rx = 6; apply(); clearTimeout(B.t); B.t = setTimeout(() => B.setOpen(true), 600); };
    B.hide = () => { ov.classList.remove('on'); B.auto = false; cancelAnimationFrame(B.raf); clearTimeout(B.t); sp.textContent = '↻ Faire tourner'; };
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bx]'); if (!b) return;
      if (b.dataset.bx === 'close') B.hide();
      else if (b.dataset.bx === 'tog') B.setOpen(!st.classList.contains('open'));
      else if (b.dataset.bx === 'spin') { B.auto = !B.auto; sp.textContent = B.auto ? '■ Arrêter' : '↻ Faire tourner'; if (B.auto) loop(); }
    });
    let dx, dy, dr = false;
    st.addEventListener('pointerdown', (e) => { dr = true; dx = e.clientX; dy = e.clientY; st.classList.add('drag'); try { st.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } B.auto = false; sp.textContent = '↻ Faire tourner'; });
    st.addEventListener('pointermove', (e) => { if (!dr) return; B.ry += (e.clientX - dx) * 0.5; B.rx = Math.max(-40, Math.min(40, B.rx - (e.clientY - dy) * 0.3)); dx = e.clientX; dy = e.clientY; apply(); });
    const up = () => { dr = false; st.classList.remove('drag'); };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov.classList.contains('on')) B.hide(); });
    window.addEventListener('hashchange', () => { if (ov.classList.contains('on')) B.hide(); });
    return ov;
  }
  const caseHtml = () => '<button class="btn small boxbtn" data-act="box-open" type="button">📦 Voir la boîte en 3D</button>';
  const initCase = () => {};
  let LAST_VIEW = null;
  function showModal(title, html, wide, expandHref, isZoom) {
    if (!isZoom) LAST_VIEW = { title, html, wide, expandHref };
    const ex = $('#modalExpand'); if (ex) { if (expandHref) { ex.href = expandHref; ex.classList.remove('hidden'); } else ex.classList.add('hidden'); }
    $('#modalTitle').textContent = title;
    FORM_OPEN = false; FORM_DIRTY = false; $('.modal-box').classList.toggle('wide', !!wide);
    $('#modalForm').onsubmit = (e) => e.preventDefault();
    $('#modalForm').innerHTML = html;
    $('#modal').classList.remove('hidden');
  }

  /* Fiche simple pour wishlist / commandes */
  function viewItem(title, sub, item, rows, editAct, delAct, extra, buyAct) {
    const attrs = ' data-id="' + item.id + '"' + (extra || '');
    let h = '<div class="dhero' + (isCollector(item.collector) ? ' is-special' : '') + '"><div class="dcover">' +
      (item.image ? zoomImg(item.image, 'dimg') : '<span class="cv ph big">🎮</span>') + '</div><div class="dinfo"><h2 class="dtitle">' + title + '</h2><p class="dsub">' + esc(sub) + '</p>' +
      '<dl class="dgrid">' + rows.filter((r) => r[1] !== '' && r[1] != null).map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl></div></div>';
    if (edImgs(item).length || (item.editionNote && isCollector(item.collector))) h += '<div class="dsec goldbox"><h4>⭐ Édition collector</h4><div class="dedition">' + edImgs(item).map((u) => zoomImg(u, 'eimg')).join('') + (item.editionNote ? '<p>' + esc(item.editionNote) + '</p>' : '') + '</div></div>';
    h += '<div class="form-actions"><button type="button" class="btn danger" data-act="' + delAct + '"' + attrs + '>Supprimer</button><button type="button" class="btn" data-act="' + editAct + '"' + attrs + '>Modifier</button>' +
      (buyAct ? '<button type="button" class="btn primary" data-act="' + buyAct + '"' + attrs + '>✅ Acheté ! Ajouter à ma collection</button>' : '') + '</div>';
    showModal('', h, true);
  }

  const wishFields = (key) => {
    const l = DB.wishlists[key] || [], cons = [];
    l.forEach((w) => { if (w.groupeLabel && cons.indexOf(w.groupeLabel) < 0) cons.push(w.groupeLabel); });
    DB.consoles.forEach((c) => { if (cons.indexOf(c.nom) < 0) cons.push(c.nom); });
    const cats = [];
    Object.keys(DB.wishCats).filter((k) => k.indexOf(key + '|') === 0).forEach((k) => DB.wishCats[k].forEach((x) => { if (cats.indexOf(x) < 0) cats.push(x); }));
    l.forEach((w) => { if (w.cat && cats.indexOf(w.cat) < 0) cats.push(w.cat); });
    return [
      { k: 'nom', label: 'Nom du jeu', wide: true },
      { k: 'groupeLabel', label: '🎮 Console', ph: 'ex. Mega Drive', list: cons },
      { k: 'cat', label: 'Catégorie de la console (facultatif)', ph: 'ex. Steelbooks, Accessoires…', list: cats },
      { k: 'licence', label: 'Licence / série', type: 'choice', opt: 'licences' },
      { k: 'version', label: 'Version', type: 'choice', opt: 'versions' },
      { k: 'typeEdition', label: 'Édition', type: 'choice', opt: 'editions' },
      { k: 'autreLangue', label: '🌍 Boîte dans une autre langue que la version', type: 'check' },
      { k: 'langueBoite', label: 'Langue de la boîte', type: 'choice', opt: 'langues', showIf: 'autreLangue' },
      { k: 'demat', label: '☁️ Version dématérialisée', type: 'check' },
      { k: 'date', label: 'Date de sortie' },
      { k: 'prix', label: 'Estimation prix d\'achat', ph: 'ex. 20 - 30€' }, { k: 'quantite', label: 'Quantité', type: 'number' },
      { k: 'priorite', label: 'Prioritaire ?', type: 'select', opts: ['Non', 'Oui'] },
      { k: 'special', label: '⭐ Édition spéciale / collector', type: 'check' },
      { k: 'editionNote', label: 'Détail de l\'édition', ph: 'ex. Steelbook, Day One…', showIf: 'special', wide: true },
      { k: 'imagesEdition', label: 'Photos de l\'édition spéciale', type: 'images', showIf: 'special', wide: true },
      { k: 'contenu', label: 'Jeux contenus (2 en 1, compilation)', type: 'textarea', ph: 'Un jeu par ligne', wide: true },
      { k: 'description', label: 'Description / notes', type: 'textarea', wide: true },
      { k: 'image', label: 'Jaquette / photo', type: 'image', wide: true },
    ];
  };
  function editWish(key, id, preBand) {
    const l = DB.wishlists[key], isNew = !id;
    const last = l.length ? l[l.length - 1] : null;
    const w = isNew ? { quantite: 1, collector: 'Non', groupe: last ? last.groupe : 0, groupeLabel: preBand != null ? preBand : (last ? last.groupeLabel : ''), cat: '' } : l.find((x) => x.id === id);
    const vals = Object.assign({}, w, { priorite: w.priorite ? 'Oui' : 'Non', special: isCollector(w.collector), autreLangue: !!w.langueBoite, demat: !!w.demat });
    openForm(isNew ? 'Ajouter à la wishlist' : 'Modifier', wishFields(key), vals, (v) => {
      v.priorite = v.priorite === 'Oui';
      v.collector = (v.special || /collector/i.test(v.typeEdition || '')) ? 'Oui' : 'Non'; if (v.collector === 'Oui') v.special = true;
      if (/collector/i.test(v.typeEdition || '')) v.typeEdition = '';
      if (!v.autreLangue) v.langueBoite = ''; delete v.autreLangue; delete v.special;
      const r = parseRange(v.prix); v.prixMin = r[0]; v.prixMax = r[1];
      /* même console = même bande ; nouvelle console = nouvelle bande */
      const same = l.find((x) => x.groupeLabel && plain(x.groupeLabel) === plain(v.groupeLabel));
      v.groupe = same ? same.groupe : l.reduce((m, x) => Math.max(m, x.groupe || 0), -1) + 1;
      if (v.groupeLabel && v.cat) { const ck = key + '|L|' + plain(v.groupeLabel); DB.wishCats[ck] = DB.wishCats[ck] || []; if (DB.wishCats[ck].indexOf(v.cat) < 0) DB.wishCats[ck].push(v.cat); }
      v.v14 = 1;
      if (isNew) { v.id = uid(); l.push(v); } else Object.assign(w, v);
      save(); renderNav(); refresh(); toast('Wishlist mise à jour');
    });
  }
  /* Bandes (consoles) d'une wishlist : renommer, catégories */
  const bandItems = (key, bk) => DB.wishlists[key].filter((w) => (w.groupeLabel ? 'L|' + plain(w.groupeLabel) : 'G|' + (w.groupe || 0)) === bk);
  function bandRename(key, bk) {
    const its = bandItems(key, bk); if (!its.length) return;
    const old = its[0].groupeLabel || '';
    openForm('Console de ce groupe', [{ k: 'nom', label: 'Nom de la console', wide: true, ph: 'ex. Mega Drive', list: DB.consoles.map((c) => c.nom) }], { nom: old }, (v) => {
      const nom = (v.nom || '').trim(); snap('Renommage du groupe ' + (old || '(sans nom)'));
      const same = DB.wishlists[key].find((x) => x.groupeLabel && plain(x.groupeLabel) === plain(nom) && its.indexOf(x) < 0);
      const g = same ? same.groupe : its[0].groupe;
      its.forEach((w) => { w.groupeLabel = nom; w.groupe = g; });
      if (old && DB.wishCats[key + '|L|' + plain(old)] && nom) { const ok = key + '|L|' + plain(old), nk = key + '|L|' + plain(nom); if (ok !== nk) { DB.wishCats[nk] = (DB.wishCats[nk] || []).concat(DB.wishCats[ok].filter((x) => (DB.wishCats[nk] || []).indexOf(x) < 0)); delete DB.wishCats[ok]; } }
      save(); renderNav(); refresh(); toast('Console enregistrée');
    });
  }
  function bandCats(key, bk) {
    const its = bandItems(key, bk); if (!its.length) return;
    const ck = key + '|' + bk, cats = () => { const a = (DB.wishCats[ck] || []).slice(); its.forEach((w) => { if (w.cat && a.indexOf(w.cat) < 0) a.push(w.cat); }); return a; };
    const paint = () => {
      const l = cats(), n = (c) => bandItems(key, bk).filter((w) => w.cat === c).length;
      showModal('Catégories · ' + (its[0].groupeLabel || 'ce groupe'), '<p class="muted" style="margin:0 0 10px">Les catégories rangent les jeux à l\'intérieur de cette console (ex. Steelbooks, Accessoires). Elles sont propres à cette console.</p><div class="rmchips">' +
        (l.map((c) => '<span class="rmchip">' + esc(c) + ' <small class="muted">(' + n(c) + ')</small> <button type="button" data-act="cat-ren" data-c="' + esc(c) + '" title="Renommer">✏️</button><button type="button" data-act="cat-del" data-c="' + esc(c) + '" title="Retirer">✕</button></span>').join('') || '<span class="muted">Aucune catégorie</span>') + '</div>' +
        '<div class="addbox" style="display:flex;margin-top:12px"><input type="text" id="catNew" placeholder="Nouvelle catégorie…"><button type="button" class="btn small primary" data-act="cat-add">Ajouter</button></div>' +
        '<div class="form-actions"><button type="button" class="btn primary" data-act="cat-close">Terminé</button></div>', false);
      FORM_OPEN = true;
      const inp = $('#catNew'); if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); BANDCAT.add(); } };
    };
    BANDCAT = {
      paint,
      add() { const i = $('#catNew'), v = (i.value || '').trim(); if (!v) return; DB.wishCats[ck] = DB.wishCats[ck] || []; if (DB.wishCats[ck].indexOf(v) < 0) DB.wishCats[ck].push(v); save(); paint(); },
      ren(c) { const v = (prompt('Nouveau nom de la catégorie « ' + c + ' » :', c) || '').trim(); if (!v || v === c) return; snap('Renommage de catégorie'); its.forEach((w) => { if (w.cat === c) w.cat = v; }); DB.wishCats[ck] = (DB.wishCats[ck] || []).map((x) => (x === c ? v : x)); save(); paint(); },
      del(c) { const n = its.filter((w) => w.cat === c).length; if (!confirm('Retirer la catégorie « ' + c + ' » ?' + (n ? '\n' + n + ' jeu' + (n > 1 ? 'x' : '') + ' ne sera plus rangé dans une catégorie (aucun jeu n\'est supprimé).' : ''))) return; snap('Retrait de catégorie'); its.forEach((w) => { if (w.cat === c) w.cat = ''; }); DB.wishCats[ck] = (DB.wishCats[ck] || []).filter((x) => x !== c); save(); paint(); },
      close() { closeModal(); refresh(); },
    };
    paint();
  }
  let BANDCAT = null;
  function editOrder(id) {
    const isNew = !id, o = isNew ? { quantite: 1, statut: 'Précommande', collector: 'Oui' } : DB.commandes.find((x) => x.id === id);
    openForm(isNew ? 'Ajouter une commande' : 'Modifier la commande', [
      { k: 'nom', label: 'Article', wide: true }, { k: 'statut', label: 'Statut', type: 'select', opts: ['Précommande', 'Commandé', 'Expédié', 'Reçu'] }, { k: 'collector', label: 'Collector / édition' },
      { k: 'date', label: 'Date de sortie' }, { k: 'site', label: 'Site' }, { k: 'quantite', label: 'Quantité', type: 'number' }, { k: 'prix', label: 'Prix d\'achat (ex. 99€)' },
      { k: 'prelevement', label: 'Prélèvement', wide: true }, { k: 'livraison', label: 'Livraison', wide: true },
      { k: 'image', label: 'Photo / visuel', type: 'image', wide: true }, { k: 'imagesEdition', label: 'Photos de l\'édition collector', type: 'images', wide: true }], o, (v) => {
      if (isNew) { v.id = uid(); DB.commandes.push(v); } else Object.assign(o, v);
      save(); renderNav(); refresh(); toast('Commande enregistrée');
    });
  }

  function editConsole(cid) {
    const c = cid ? consoleById(cid) : null;
    openForm(c ? 'Modifier la console' : 'Nouvelle console', [
      { k: 'nom', label: 'Nom', ph: 'ex. PlayStation 3', wide: true },
      { k: 'marque', label: 'Marque', type: 'choice', opt: 'marques' }, { k: 'support', label: 'Support des jeux', type: 'choice', opt: 'supports' },
      { k: 'type', label: 'Type de console', type: 'select', opts: ['salon', 'portable'], names: ['Console de salon', 'Console portable'] },
      { k: 'annee', label: 'Année de sortie', ph: 'Vide : je la devine', type: 'number' },
      { k: 'logoBgMode', label: 'Fond du logo', type: 'select', opts: ['', 'auto', 'white', 'black', 'mono'], names: ['Comme le réglage général', 'Automatique (suit jour / nuit)', 'Blanc', 'Noir', 'Monochrome'] },
      { k: 'logo', label: 'Logo de la console', type: 'image', wide: true }], c || { support: 'Cartouche', type: 'salon', logoBgMode: '' }, (v) => {
      v.nom = v.nom || 'Nouvelle console'; v.marque = v.marque || 'Autres'; v.support = v.support || 'Cartouche';
      const gm = guessMeta(v.nom);
      if (v.annee === '' || v.annee == null) { v.annee = gm.annee; if (!c) v.type = gm.type; }
      let target;
      if (c) { if (v.logoBgMode !== c.logoBgMode) v.logoBgAuto = false; if (v.logo !== c.logo) c.logoTone = null; if (v.logo !== c.logo) delete ALPHA[c.logo]; Object.assign(c, v); c.couleur = brandColor(c.marque); target = c; }
      else {
        target = { id: 'c' + uid(), nom: v.nom, marque: v.marque, support: v.support, type: v.type, annee: v.annee, logo: v.logo, logoBgMode: v.logoBgMode, couleur: brandColor(v.marque), machines: [], games: [] };
        DB.consoles.push(target); c2 = target;
      }
      if (target.logo && /^data:/.test(target.logo) && !target.logoTone) computeTone(target.logo, (t) => { target.logoTone = t; if (!target.logoBgMode) { target.logoBgMode = t; target.logoBgAuto = true; } save(); renderNav(); refresh(); });
      save(); renderNav(); toast('Console enregistrée');
      if (!c) location.hash = '#/console/' + c2.id; else refresh();
    });
  }
  let c2 = null;

  function editMachine(cid, mid) {
    const c = consoleById(cid), isNew = !mid;
    const m = isNew ? {} : c.machines.find((x) => x.id === mid);
    openForm(isNew ? 'Ajouter une console – ' + c.nom : 'Modifier la console', [
      { k: 'nom', label: 'Nom / modèle (ex. Mega Drive 2)', wide: true }, { k: 'achat', label: 'Prix d\'achat & Magasin', ph: 'ex. 50€ - Cash Express' }, { k: 'valeur', label: 'Valeur estimée (€)', type: 'number' },
      { k: 'serie', label: 'Numéro de série' }, { k: 'modele', label: 'Référence du modèle' },
      { k: 'special', label: '⭐ Console collector / édition limitée', type: 'check' },
      { k: 'editionNote', label: 'Détail de l\'édition', ph: 'ex. Pack Pokémon, coloris limité…', showIf: 'special', wide: true },
      { k: 'imagesEdition', label: 'Photos du contenu de la boîte', type: 'images', showIf: 'special', wide: true },
      { k: 'note', label: 'Détails (boîte, manettes, jeu inclus…)', type: 'textarea', wide: true },
      { k: 'image', label: 'Photo de la console (PNG sans fond conseillé)', type: 'image', wide: true }], m, (v) => {
      if (v.valeur != null && Number(v.valeur) !== Number(m.valeur)) v.valeurDate = Date.now();
      if (isNew) { v.id = uid(); c.machines.push(v); } else Object.assign(m, v);
      save(); refresh(); toast('Matériel enregistré');
    });
  }

  /* ---------- 9b. Statistiques ---------- */
  function statsView() {
    const rows = [];
    DB.consoles.forEach((c) => c.games.forEach((g) => { if (!g.boiteSeule && !isFig(c)) rows.push({ c, g, q: Number(g.quantite) || 1 }); }));
    const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
    const hbars = (items, fmt) => {
      const max = Math.max(1, ...items.map((i) => i.v));
      return '<div class="hbars">' + items.map((i) => '<div class="hbar"><span class="hl">' + i.l + '</span><div class="ht"><i style="width:' + Math.max(2, i.v / max * 100) + '%;' + (i.cls ? '' : 'background:' + i.col) + '" class="' + (i.cls || '') + '"></i></div><b>' + (fmt ? fmt(i.v) : i.v) + '</b></div>').join('') + '</div>';
    };
    const brands = brandList().map((b) => { const r = rows.filter((x) => x.c.marque === b); return { l: esc(b), col: brandColor(b), v: sum(r, (x) => x.q), val: sum(r, (x) => (Number(x.g.prixEstime) || 0) * x.q) }; });
    const perConsole = orderedConsoles().map((c) => ({ l: esc(c.nom), col: brandColor(c.marque), v: counters(c).total }));
    const perValue = orderedConsoles().map((c) => ({ l: esc(c.nom), col: brandColor(c.marque), v: counters(c).valeur })).filter((x) => x.v > 0);

    /* Rond : complet / loose / notice manquante / démat */
    const st = { 'Complet': ['#2ecc71', 0], 'Loose': ['#e0503f', 0], 'Notice manquante': ['#f0b43c', 0], 'Démat': ['#5b8cff', 0] };
    rows.forEach((x) => { st[statut(x.g)][1] += x.q; });
    const tot = sum(Object.values(st), (v) => v[1]) || 1;
    let acc = 0;
    const conic = Object.values(st).map((v) => { const a = acc / tot * 100; acc += v[1]; return v[0] + ' ' + a + '% ' + acc / tot * 100 + '%'; }).join(',');
    const donut = '<div class="donutwrap"><div class="donut" style="background:conic-gradient(' + conic + ')"><span>' + tot + '<small>jeux</small></span></div><div class="legend">' +
      Object.entries(st).map(([k, v]) => '<div><i style="background:' + v[0] + '"></i>' + k + ' <b>' + v[1] + '</b> <span class="muted">(' + Math.round(v[1] / tot * 100) + ' %)</span></div>').join('') + '</div></div>';

    /* Qualité globale */
    const ql = {};
    rows.forEach((x) => { const k = x.g.qualite || 'Non renseigné'; ql[k] = (ql[k] || 0) + x.q; });
    const qual = Object.entries(ql).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ l: esc(k), v, cls: 'e-' + etatKey(k === 'Non renseigné' ? '' : k) }));

    /* Années d'achat */
    const yrs = {}; let unknown = 0;
    rows.forEach((x) => { const y = (String(x.g.anneeAchat || '').match(/(19|20)\d\d/) || [])[0]; if (y) yrs[y] = (yrs[y] || 0) + x.q; else unknown += x.q; });
    const ys = Object.keys(yrs).sort(), ymax = Math.max(1, ...ys.map((y) => yrs[y]));
    let cum = 0;
    const cols = ys.map((y) => { cum += yrs[y]; return '<div class="vcol"><b>' + yrs[y] + '</b><div class="vb"><i style="height:' + Math.max(3, yrs[y] / ymax * 100) + '%"></i></div><span>' + y + '</span><small>Σ ' + cum + '</small></div>'; }).join('');

    const top = rows.filter((x) => x.g.prixEstime).sort((a, b) => b.g.prixEstime - a.g.prixEstime).slice(0, 10);
    const vy = {}; rows.forEach((x) => { const y = (String(x.g.anneeAchat || '').match(/(19|20)\d\d/) || [])[0]; if (y && x.g.prixEstime) vy[y] = (vy[y] || 0) + x.g.prixEstime * x.q; });
    const perYearVal = Object.keys(vy).sort().map((y) => ({ l: y, col: 'var(--accent)', v: vy[y] }));
    const vl = {}; rows.forEach((x) => { const l = x.g.licence; if (l && x.g.prixEstime) vl[l] = (vl[l] || 0) + x.g.prixEstime * x.q; });
    const perLicVal = Object.keys(vl).sort((a, b) => vl[b] - vl[a]).slice(0, 12).map((l) => ({ l: esc(l), col: '#8e6bd8', v: vl[l] }));
    const card = (t, body) => '<div class="card"><h3>' + t + '</h3>' + body + '</div>';
    const items = [
      ['marques', card('Jeux par marque', hbars(brands, null) + (HIDE_PRICE ? '' : '<p class="muted" style="margin:10px 0 0">Valeur estimée : ' + brands.map((b) => b.l + ' <b>' + eur(b.val) + '</b>').join(' · ') + '</p>'))],
      ['etat', card('État de la collection', donut)],
      ['console', card('Jeux par console', hbars(perConsole, null))],
      ['valeur', card('Valeur estimée par console', hbars(perValue, eur))],
      ['qualite', card('Qualité globale', hbars(qual, null))],
      ['valAnnee', HIDE_PRICE || !perYearVal.length ? '' : card('Valeur estimée par année d\'achat', hbars(perYearVal, eur))],
      ['valLic', HIDE_PRICE || !perLicVal.length ? '' : card('Valeur estimée par licence (12 premières)', hbars(perLicVal, eur))],
      ['top', HIDE_PRICE ? '' : card('Top 10 des jeux les plus chers', '<ol class="toplist">' + top.map((x) => '<li><span>' + esc(x.g.nom || 'Sans titre') + ' <small class="muted">' + esc(x.c.nom) + '</small></span><b>' + eur(x.g.prixEstime) + '</b></li>').join('') + '</ol>')],
      ['hist', histChart()],
      ['annees', card('Évolution : jeux achetés par année', ys.length ? '<div class="vchart">' + cols + '</div><p class="muted" style="margin:6px 0 0">Σ = total cumulé.' + (unknown ? ' ' + unknown + ' jeux sans année d\'achat ne sont pas comptés.' : '') + '</p>' : '<p class="muted">Renseigne l\'« Année d\'achat » de tes jeux pour voir ce graphique.</p>')],
    ].filter((x) => x[1]);
    const edit = !!S.statsEdit && !READONLY, hid = DB.statsHidden || [];
    const order = (DB.statsOrder || []).filter((id) => items.some((x) => x[0] === id));
    items.forEach((x) => { if (order.indexOf(x[0]) < 0) order.push(x[0]); });
    const body = order.filter((id) => edit || hid.indexOf(id) < 0).map((id) => {
      const html = items.find((x) => x[0] === id)[1], off = hid.indexOf(id) >= 0;
      const ctl = edit ? '<div class="sctl"><button class="btn small" data-act="stat-up" data-id="' + id + '" title="Monter">↑</button><button class="btn small" data-act="stat-down" data-id="' + id + '" title="Descendre">↓</button><button class="btn small" data-act="stat-hide" data-id="' + id + '">' + (off ? '👁 Afficher' : '🚫 Masquer') + '</button></div>' : '';
      return html.replace('<div class="card"><h3>', '<div class="card' + (id === 'hist' || id === 'annees' ? ' wide' : '') + (off ? ' dim' : '') + '" data-sid="' + id + '"><h3>').replace('</h3>', '</h3>' + ctl);
    }).join('');
    return '<h2 class="page">Statistiques</h2><p class="sub">' + sum(rows, (x) => x.q) + ' jeux · ' + DB.consoles.length + ' consoles' + (HIDE_PRICE ? '' : ' · valeur estimée ' + eur(sum(rows, (x) => (Number(x.g.prixEstime) || 0) * x.q))) + '</p>' +
      (READONLY ? '' : '<div class="toolbar"><span class="spacer"></span>' + (edit ? '<button class="btn" data-act="stat-reset">Réinitialiser</button><button class="btn primary" data-act="stat-edit">✔ Terminé</button>' : '<button class="btn" data-act="stat-edit">✏️ Personnaliser</button>') + '</div>') +
      '<div class="grid statgrid">' + body + '</div>';
  }

  /* ---------- 9c. Impression (brocante) ---------- */
  function printView() {
    const P = S.print, d = new Date().toLocaleDateString('fr-FR');
    let h = '<div class="noprint"><h2 class="page">Impression</h2><p class="sub">Une liste propre à imprimer ou à enregistrer en PDF (bouton Imprimer, puis « Enregistrer au format PDF »).</p><div class="toolbar">' +
      '<div class="seg"><button data-act="pwhat" data-m="collection" class="' + (P.what === 'collection' ? 'on' : '') + '">Ma collection</button><button data-act="pwhat" data-m="wishlist" class="' + (P.what === 'wishlist' ? 'on' : '') + '">Mes manques (wishlists)</button></div>' +
      (P.what === 'collection' ? '<div class="seg"><button data-act="pcompact" data-m="1" class="' + (P.compact ? 'on' : '') + '">Titres seulement</button><button data-act="pcompact" data-m="0" class="' + (!P.compact ? 'on' : '') + '">Détaillé</button></div>' : '') +
      '<span class="spacer"></span><button class="btn primary" data-act="print">🖨 Imprimer</button></div></div>';
    h += '<div class="printdoc"><h1>' + (P.what === 'collection' ? 'Ma collection' : 'Ma liste de recherche') + ' – Fazerbleu <small>' + d + '</small></h1>';
    if (P.what === 'collection') {
      orderedConsoles().forEach((c) => {
        const gs = c.games.filter((g) => g.nom).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        h += '<h3>' + esc(c.nom) + ' <small>(' + counters(c).total + ')</small></h3>';
        if (P.compact) h += '<ul class="plist">' + gs.map((g) => '<li>' + esc(g.nom) + (g.version && /collector|steelbook/i.test(g.version) ? ' <em>(' + esc(g.version) + ')</em>' : '') + (g.special ? ' ★' : '') + '</li>').join('') + '</ul>';
        else h += '<table class="ptable"><thead><tr><th>Jeu</th><th>Version</th><th>État</th><th>Qualité</th><th>Qté</th></tr></thead><tbody>' + gs.map((g) => '<tr><td>' + esc(g.nom) + (g.special ? ' ★' : '') + '</td><td>' + esc(g.version) + '</td><td>' + esc(statut(g)) + '</td><td>' + esc(g.qualite) + '</td><td>' + (g.quantite || 1) + '</td></tr>').join('') + '</tbody></table>';
      });
    } else {
      Object.keys(DB.wishlists).forEach((k) => {
        const l = DB.wishlists[k].filter((w) => w.nom);
        h += '<h3>Wishlist ' + esc(wishName(k)) + ' <small>(' + l.length + ')</small></h3><ul class="plist wl">' + l.map((w) => '<li>☐ ' + esc(w.nom) + (w.priorite ? ' <b>!</b>' : '') + (w.version ? ' <em>' + esc(w.version) + '</em>' : '') + (w.prix ? ' <span class="pp">' + esc(w.prix) + '</span>' : '') + '</li>').join('') + '</ul>';
      });
    }
    return h + '</div>';
  }

  /* ---------- 9d. Wishlist / commande → collection ---------- */
  function buyItem(kind, key, id) {
    const src = kind === 'wish' ? DB.wishlists[key].find((x) => x.id === id) : DB.commandes.find((x) => x.id === id);
    if (!src) return;
    const col = isCollector(src.collector), yr = (String(src.date || '').match(/(19|20)\d\d/) || [])[0] || '';
    const pre = {
      nom: src.nom || '', version: src.version || '', image: src.image || '', imageEdition: src.imageEdition || '', imagesEdition: (src.imagesEdition || []).slice(), special: col,
      licence: src.licence || '', typeEdition: src.typeEdition || '', langueBoite: src.langueBoite || '', contenu: src.contenu || '', demat: !!src.demat,
      notes: kind === 'wish' && !col ? (src.description || '') : '',
      editionNote: col ? (kind === 'wish' ? (src.editionNote || src.description || '') : (/^oui$/i.test(src.collector) ? '' : src.collector)) : '',
      anneeSortie: yr, anneeAchat: String(new Date().getFullYear()), quantite: src.quantite || 1,
      achat: kind === 'order' ? [src.prix, src.site].filter(Boolean).join(' - ') : '',
      prixEstime: kind === 'wish' ? (src.prixMax || src.prixMin || null) : null,
    };
    const hay = [src.nom, src.description, src.version, src.groupeLabel, src.cat].join(' ').toLowerCase();
    const guess = (DB.consoles.find((c) => src.groupeLabel && plain(c.nom) === plain(src.groupeLabel)) || DB.consoles.find((c) => hay.indexOf(c.nom.toLowerCase()) >= 0) || consoleById(route()[1]) || DB.consoles[0]).id;
    const est = kind === 'wish' ? (src.prixMax || src.prixMin || '') : (parseEuro(src.prix) || '');
    openForm('Acheté ! Où le ranger, et à quel prix ?', [{ k: 'cid', label: 'Console', type: 'select', opts: DB.consoles.map((c) => c.id), names: DB.consoles.map((c) => c.nom) },
      { k: 'paye', label: 'Prix payé (€)', type: 'number', ph: 'ex. 25' }, { k: 'magasin', label: 'Magasin / site', ph: 'ex. Cash Express, Vinted, Micromania…' }, { k: 'date', label: 'Date d\'achat', type: 'date' }], { cid: guess, paye: est, magasin: kind === 'order' ? (src.site || '') : '', date: new Date().toISOString().slice(0, 10) }, (v) => {
      if (v.paye !== '' && v.paye != null || v.magasin) { pre.achat = [v.paye !== '' && v.paye != null ? String(v.paye).replace('.', ',') + '€' : '', v.magasin].filter(Boolean).join(' - '); }
      if (v.date) pre.anneeAchat = v.date.slice(0, 4);
      editGame(v.cid, null, pre, () => {
        if (kind === 'wish') DB.wishlists[key] = DB.wishlists[key].filter((x) => x.id !== id); else DB.commandes = DB.commandes.filter((x) => x.id !== id);
        save(); renderNav(); refresh(); toast('Ajouté à ta collection (retiré de la liste)');
      });
    });
  }

  /* ---------- 9e. Photos plus légères & espace de stockage ---------- */
  let QUOTA = 5000000;
  const usage = () => JSON.stringify(DB).length;
  const gauge = () => { const p = Math.min(100, usage() / QUOTA * 100); return '<div class="gauge' + (p > 80 ? ' hot' : '') + '"><i style="width:' + p.toFixed(1) + '%"></i></div><p class="muted" style="margin:6px 0 0">' + Math.round(usage() / 1024).toLocaleString('fr-FR') + (useIdb ? ' Ko utilisés — ton navigateur te laisse des centaines de Mo : aucun souci d\'espace.' : ' Ko utilisés sur environ 5 000 Ko (' + Math.round(p) + ' %)') + '</p>'; };
  const legacyBtn = () => { let has = false; try { has = useIdb && !!localStorage.getItem(KEY); } catch (e) { /* ignore */ } return has ? '<p class="muted" style="margin:10px 0 0">Une ancienne copie de tes données existe encore dans l\'ancien stockage du navigateur (gardée par sécurité après le passage à la V8). Quand tu as vérifié que tout est bien là, tu peux la supprimer.</p><div class="toolbar"><button class="btn small" data-act="del-legacy">Supprimer l\'ancienne copie</button></div>' : ''; };
  function optimizeImages() {
    const items = [], push = (o) => { ['image', 'imageEdition', 'logo'].forEach((k) => { if (o[k] && /^data:/.test(o[k])) items.push([o, k]); }); (Array.isArray(o.imagesEdition) ? o.imagesEdition : []).forEach((u, i) => { if (/^data:/.test(u)) items.push([o.imagesEdition, i]); }); };
    DB.consoles.forEach((c) => { push(c); c.games.forEach(push); c.machines.forEach(push); });
    Object.values(DB.wishlists).forEach((l) => l.forEach(push)); DB.commandes.forEach(push);
    const before = usage(); let i = 0;
    const next = () => {
      if (i >= items.length) { save(); router(); toast(items.length ? 'Photos optimisées : ' + Math.max(0, Math.round((before - usage()) / 1024)) + ' Ko gagnés' : 'Aucune photo à optimiser'); return; }
      const it = items[i++], img = new Image();
      img.onload = () => {
        const k = Math.min(1, IMG_MAX / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const u = encodeCanvas(cv); if (u.length < it[0][it[1]].length) it[0][it[1]] = u; next();
      };
      img.onerror = next; img.src = it[0][it[1]];
    };
    toast('Optimisation en cours…'); next();
  }

  /* ---------- 9f. Import de prix (CSV, ex. export PriceCharting) ---------- */
  function parseCsv(t) {
    t = t.replace(/^﻿/, '');
    const first = t.split(/\r?\n/)[0], delim = first.split(';').length > first.split(',').length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }
  const normName = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\b(pal|ntsc|fr|eur|\[.*?\])\b/g, '').replace(/[^a-z0-9]/g, '');
  function readPriceFile(file) {
    const r = new FileReader();
    r.onload = () => {
      const rows = parseCsv(String(r.result));
      if (rows.length < 2) { toast('Fichier vide ou illisible'); return; }
      const head = rows[0].map((x) => x.trim()), data = rows.slice(1);
      const find = (re) => (head.find((x) => re.test(x)) || head[0]);
      openForm('Importer des prix', [
        { k: 'cn', label: 'Colonne du NOM du jeu', type: 'select', opts: head, names: head },
        { k: 'cp', label: 'Colonne du PRIX à utiliser', type: 'select', opts: head, names: head },
        { k: 'cc', label: 'Colonne de la CONSOLE (pour éviter les confusions)', type: 'select', opts: [''].concat(head), names: ['(ignorer)'].concat(head) },
        { k: 'rate', label: 'Taux de conversion (ex. 0,92 si les prix sont en $)', type: 'number' },
      ], { cn: find(/product|name|titre|nom|title/i), cp: find(/loose|price|prix|cib/i), cc: head.find((x) => /console/i.test(x)) || '', rate: 1 }, (v) => {
        const ni = head.indexOf(v.cn), pi = head.indexOf(v.cp), ci = v.cc ? head.indexOf(v.cc) : -1, rate = v.rate || 1;
        const map = {};
        data.forEach((row) => {
          const p = parseFloat(String(row[pi] || '').replace(/[^\d.,-]/g, '').replace(',', '.'));
          if (!isNaN(p)) (map[normName(row[ni])] = map[normName(row[ni])] || []).push({ p, con: ci >= 0 ? normName(row[ci]) : '' });
        });
        let n = 0;
        DB.consoles.forEach((c) => c.games.forEach((g) => {
          const hits = (map[normName(g.nom)] || []).filter((x) => !x.con || x.con.indexOf(normName(c.nom)) >= 0 || normName(c.nom).indexOf(x.con) >= 0);
          if (hits.length) { g.prixEstime = Math.round(hits[0].p * rate * 100) / 100; g.prixDate = Date.now(); n++; }
        }));
        save(); router(); toast(n + ' prix mis à jour');
      });
    };
    r.readAsText(file);
  }

  /* ---------- 9g. Brocante : « est-ce que je l'ai déjà ? » ---------- */
  const SYNC_KEY = 'fazerbleu-sync-v1', SYNC_FILE = 'collection-fazerbleu.json';
  const sync = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } };
  const setSync = (o) => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(Object.assign(sync(), o))); } catch (e) { /* ignore */ } };
  const syncInfo = () => { const s = sync(); return s.last ? 'Dernière synchronisation : ' + new Date(s.last).toLocaleString('fr-FR') : 'Jamais synchronisé sur cet appareil'; };
  const plain = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function checkView() {
    const s = sync();
    return '<h2 class="page">Brocante</h2><p class="sub">' + (READONLY ? 'Tape un titre : tu sauras tout de suite si Fazerbleu l\'a déjà (pratique avant d\'offrir un jeu !).' : 'Tape un titre : je te dis si tu l\'as déjà, s\'il est dans tes wishlists ou déjà commandé.') + '</p>' +
      '<div class="checkbar"><input id="checkQ" class="bigsearch" type="search" placeholder="Titre du jeu…" autocomplete="off"></div><div id="verdict"></div>' +
      (READONLY ? '' : s.token ? '<p class="syncline"><button class="btn small" data-act="sync-pull">⟳ Récupérer la dernière version (cloud)</button><span class="muted" id="syncMsg" style="display:block;margin-top:6px">' + syncInfo() + '</span></p>'
        : '<p class="muted">Astuce : active la synchronisation dans « Paramètres » pour retrouver ta collection à jour sur ce téléphone.</p>') + '<div id="checkRes"></div>';
  }
  function paintCheck() {
    const words = plain($('#checkQ').value).split(/[^a-z0-9]+/).filter(Boolean), out = $('#checkRes');
    const vd = $('#verdict');
    if (!words.length) { out.innerHTML = ''; if (vd) vd.innerHTML = '<div class="verdict idle">Tape un titre…</div>'; return; }
    const hit = (x) => { const t = plain([x.nom, x.version, x.licence].join(' ')); return x.nom && words.every((w) => t.indexOf(w) >= 0); };
    const mine = [];
    DB.consoles.forEach((c) => c.games.forEach((g) => { if (hit(g)) mine.push({ c, g }); }));
    const wish = [];
    Object.keys(DB.wishlists).forEach((k) => DB.wishlists[k].forEach((w) => { if (hit(w)) wish.push(w); }));
    const orders = DB.commandes.filter(hit);
    const small = (x) => (x.image ? '<img class="cs" src="' + esc(x.image) + '" alt="">' : '<span class="cs ph">🎮</span>');
    let h = '';
    if (mine.length) h += '<h3 class="ck ok">✅ ' + (READONLY ? 'Fazerbleu l\'a déjà' : 'Tu l\'as déjà') + ' (' + mine.length + ')</h3>' + mine.slice(0, 40).map(({ c, g }) =>
      '<a class="ckrow' + rowClass(g) + '" href="#/game/' + c.id + '/' + g.id + '">' + small(g) + '<div><b>' + esc(g.nom) + '</b><div class="muted">' + esc(c.nom) + (g.version ? ' · ' + esc(g.version) : '') + '</div><div class="row">' + pill(statut(g)) + pill(g.qualite) + '<span class="pill">×' + (g.quantite || 1) + '</span></div></div>' + (HIDE_PRICE ? '' : '<b class="ckp">' + eur(g.prixEstime) + '</b>') + '</a>').join('');
    if (wish.length) h += '<h3 class="ck wish">⭐ ' + (READONLY ? 'Dans sa wishlist' : 'Dans tes wishlists') + ' (' + wish.length + ')</h3>' + wish.slice(0, 40).map((w) =>
      '<div class="ckrow">' + small(w) + '<div><b>' + esc(w.nom) + '</b>' + (w.priorite ? ' <span class="pill e-mauvais">priorité</span>' : '') + '<div class="muted">' + esc([w.version, w.description].filter(Boolean).join(' · ')) + '</div></div><b class="ckp">' + esc(w.prix || '') + '</b></div>').join('');
    if (orders.length) h += '<h3 class="ck">📦 Déjà commandé (' + orders.length + ')</h3>' + orders.map((o) => '<div class="ckrow">' + small(o) + '<div><b>' + esc(o.nom) + '</b><div class="muted">' + esc(o.site) + ' · ' + esc(o.statut) + '</div></div></div>').join('');
    if (vd) vd.innerHTML = mine.length ? '<div class="verdict yes">✅ ' + (READONLY ? 'Il l\'a' : 'Je l\'ai') + (mine.length > 1 || (mine[0].g.quantite || 1) > 1 ? ' ×' + mine.reduce((n, x) => n + (Number(x.g.quantite) || 1), 0) : '') + '</div>' : words.join('').length < 3 ? '<div class="verdict idle">Continue à taper…</div>' : '<div class="verdict no">❌ ' + (READONLY ? 'Il ne l\'a pas' : 'Je ne l\'ai pas') + (wish.length ? ' <small>⭐ dans la wishlist</small>' : '') + '</div>';
    out.innerHTML = h;
  }

  /* ---------- 9h. Synchronisation PC ↔ téléphone (Gist GitHub privé) ---------- */
  let gistText = null, gistMeta = null;
  const PREV_FILE = 'collection-fazerbleu.precedente.json';
  async function gh(path, opt) {
    const s = sync(); if (!s.token) throw new Error('Colle d\'abord ton jeton GitHub dans Paramètres.');
    const r = await fetch('https://api.github.com' + path, Object.assign({ headers: { Authorization: 'Bearer ' + s.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } }, opt));
    if (!r.ok) throw new Error(r.status === 401 ? 'Jeton refusé par GitHub (401) : vérifie-le.' : r.status === 404 ? 'Sauvegarde introuvable (404).' : 'Erreur GitHub (' + r.status + ').');
    return r.status === 204 ? null : r.json();
  }
  async function findGist() {
    const s = sync(); if (s.gistId) return s.gistId;
    const list = await gh('/gists?per_page=100');
    const g = list.find((x) => x.files && x.files[SYNC_FILE]);
    if (g) setSync({ gistId: g.id });
    return g ? g.id : null;
  }
  async function readGist(id, file) {
    const g = await gh('/gists/' + id), f = g.files && g.files[file || SYNC_FILE];
    gistMeta = { at: g.updated_at };
    if (!f) throw new Error('Fichier de sauvegarde introuvable dans le cloud.');
    let text = f.content;
    if (f.truncated || text == null) { const r = await fetch(f.raw_url); if (!r.ok) throw new Error('Lecture impossible (' + r.status + ').'); text = await r.text(); }
    gistText = text;
    return JSON.parse(text);
  }
  const syncMsg = (t) => { const m = $('#syncMsg'); if (m) m.textContent = t; };
  function syncSaveToken() { const i = $('#syncToken'); if (i) setSync({ token: i.value.trim() }); }
  async function cloudPush(auto) {
    try {
      syncSaveToken(); syncMsg('Envoi en cours…'); gistText = null;
      const id = await findGist(), body = { description: 'Collection Fazerbleu (sauvegarde privée)', files: {} };
      if (id) {
        const remote = await readGist(id), s = sync();
        const nG = (x) => (x.consoles || []).reduce((n, c) => n + c.games.length, 0);
        if (nG(DB) === 0 && nG(remote) > 0) { syncMsg('Envoi bloqué : cet appareil est vide alors que ton cloud contient ta collection. Utilise « Récupérer depuis le cloud ».'); return; }
        if (remote.modified && remote.modified !== s.lastRemote && (auto || !confirm('Le cloud contient des modifications faites depuis un autre appareil. Les écraser avec les données de cet appareil ?'))) { syncMsg(auto ? 'Envoi automatique suspendu : le cloud a été modifié ailleurs (envoie à la main pour choisir).' : 'Envoi annulé.'); return; }
      }
      body.files[SYNC_FILE] = { content: JSON.stringify(DB) };
      /* on garde au passage la version précédente du cloud (un seul niveau, pour ne pas alourdir l'envoi) */
      if (id && gistText && gistText !== body.files[SYNC_FILE].content) body.files[PREV_FILE] = { content: gistText };
      if (id) { const g = await gh('/gists/' + id, { method: 'PATCH', body: JSON.stringify(body) }); if (g && g.updated_at) setSync({ remoteAt: g.updated_at }); }
      else { body.public = false; const g = await gh('/gists', { method: 'POST', body: JSON.stringify(body) }); setSync({ gistId: g.id, remoteAt: g.updated_at }); }
      setSync({ last: Date.now(), lastRemote: DB.modified }); syncMsg(syncInfo()); toast(auto ? '☁️ Sauvegarde automatique envoyée' : 'Collection envoyée dans le cloud'); renderNav(); if (['dashboard', ''].indexOf(route()[0]) >= 0) router();
    } catch (e) { syncMsg(e.message); toast(e.message); }
  }
  async function cloudPull() {
    try {
      syncSaveToken(); syncMsg('Récupération en cours…');
      const id = await findGist(); if (!id) throw new Error('Aucune sauvegarde trouvée : envoie d\'abord depuis ton ordinateur.');
      const d = await readGist(id);
      if (!d.consoles || !d.wishlists) throw new Error('Sauvegarde illisible.');
      if (DB.consoles.some((c) => c.games.length) && !confirm((unsent() ? 'Attention : tu as des modifications non envoyées, elles seront perdues.\n\n' : '') + 'Remplacer les données de cet appareil par celles du cloud (' + d.consoles.reduce((n, c) => n + c.games.length, 0) + ' jeux) ?')) { syncMsg('Récupération annulée.'); return; }
      snap('Récupération depuis le cloud'); DB = migrate(d); normalize(DB); lastSer = null; save(); setSync({ last: Date.now(), lastRemote: DB.modified, remoteAt: gistMeta && gistMeta.at });
      renderNav(); router(); toast('Collection mise à jour depuis le cloud', true);
    } catch (e) { syncMsg(e.message); toast(e.message); }
  }
  async function cloudRestorePrev() {
    try {
      syncSaveToken(); syncMsg('Lecture de la version précédente…');
      const id = await findGist(); if (!id) throw new Error('Aucune sauvegarde trouvée dans le cloud.');
      const d = await readGist(id, PREV_FILE);
      if (!d.consoles || !d.wishlists) throw new Error('Version précédente illisible.');
      const n = d.consoles.reduce((x, c) => x + c.games.length, 0), when = d.modified ? new Date(d.modified).toLocaleString('fr-FR') : 'date inconnue';
      if (!confirm('Remplacer les données de cet appareil par la version précédente du cloud (' + n + ' jeux, modifiée le ' + when + ') ?')) { syncMsg('Restauration annulée.'); return; }
      snap('Restauration de la version précédente'); DB = migrate(d); normalize(DB); lastSer = null; save(); DB.modified = Date.now(); persist();
      renderNav(); router(); toast('Version précédente restaurée. Clique sur « Envoyer » pour la remettre aussi dans le cloud.', true);
    } catch (e) { const m = /introuvable/.test(e.message) ? 'Pas encore de version précédente dans le cloud : elle apparaît à ton prochain envoi.' : e.message; syncMsg(m); toast(m); }
  }
  function weightInfo() {
    let tot = 0, img = 0;
    try { tot = JSON.stringify(DB).length; } catch (e) { return ''; }
    DB.consoles.forEach((c) => c.games.forEach((g) => { img += (g.image ? g.image.length : 0) + (g.imageEdition ? g.imageEdition.length : 0) + (Array.isArray(g.imagesEdition) ? g.imagesEdition.slice(1).reduce((n, u) => n + u.length, 0) : 0) + (g.tranche ? g.tranche.length : 0); }));
    const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' Mo', big = tot > 20 * 1048576;
    return '<p class="muted" style="margin:8px 0 0">Poids de ta collection : <b>' + mb(tot) + '</b> (dont photos ' + mb(img) + '). Chaque envoi garde aussi la version précédente dans le cloud, donc compte le double.' + (big ? ' <span class="goldtxt">⚠️ Collection lourde : les envois peuvent devenir lents. « Optimiser mes photos » (carte Espace de stockage) réduit ce poids.</span>' : '') + '</p>';
  }
  function syncCard() {
    const s = sync();
    return '<div class="card"><h3>📱 Synchronisation ordinateur ↔ téléphone</h3>' +
      '<p class="muted" style="margin:0 0 10px">Envoie ta collection dans un <b>cloud privé</b> (un « Gist secret » de ton compte GitHub, visible par toi seul), puis récupère-la sur ton téléphone. Le jeton reste uniquement dans ce navigateur. À chaque envoi, la version précédente du cloud est gardée de côté (bouton « Version précédente » si tu t\'es trompé).</p>' +
      '<label class="muted" style="display:block;margin-bottom:6px">Jeton GitHub</label><input type="password" id="syncToken" class="bigsearch" style="max-width:420px" value="' + esc(s.token || '') + '" placeholder="ghp_…" autocomplete="off">' +
      '<div class="toolbar"><button class="btn primary" data-act="sync-push">⬆ Envoyer vers le cloud</button><button class="btn" data-act="sync-pull">⬇ Récupérer depuis le cloud</button><button class="btn" data-act="restore-prev" title="Revenir à la version du cloud d\'avant ton dernier envoi">↩ Version précédente</button></div>' +
      '<p class="muted" id="syncMsg" style="margin:0">' + syncInfo() + '</p>' + weightInfo() +
      '<details class="guide"><summary>Comment créer le jeton (2 minutes)</summary><ol>' +
      '<li>Connecte-toi sur <b>github.com</b> (compte gratuit).</li>' +
      '<li>Ton avatar → <b>Settings</b> → tout en bas <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Tokens (classic)</b> → <b>Generate new token (classic)</b>.</li>' +
      '<li>Nom : « Collection », expiration : « No expiration » (ou ce que tu veux). Coche <b>uniquement « gist »</b>, puis <b>Generate token</b>.</li>' +
      '<li>Copie le jeton (il commence par <code>ghp_</code>) et colle-le ci-dessus, ici puis sur ton téléphone.</li></ol>' +
      '<p class="muted">Les intitulés exacts de GitHub peuvent légèrement changer. Tu peux supprimer le jeton à tout moment depuis GitHub.</p></details>' +
      '<details class="guide"><summary>Mettre l\'application sur mon téléphone (pas à pas)</summary><ol>' +
      '<li><b>Héberger le dossier</b> (une seule fois). Le plus simple : <b>app.netlify.com/drop</b> → crée un compte gratuit → glisse le dossier entier <code>collection-jv</code> dans la page. Tu obtiens une adresse en <code>https://…</code>. (Autre option : GitHub Pages, mais le dépôt doit être public.)</li>' +
      '<li>Ouvre cette adresse sur ton téléphone, puis menu du navigateur → <b>« Ajouter à l\'écran d\'accueil »</b> : l\'application s\'ouvre comme une vraie app.</li>' +
      '<li>Sur l\'ordinateur : Paramètres → <b>Envoyer vers le cloud</b>. Sur le téléphone : Paramètres → colle le jeton → <b>Récupérer depuis le cloud</b>.</li>' +
      '<li>En brocante : ouvre l\'app → <b>🔎 Brocante</b> et tape le titre.</li>' +
      '<li>Quand tu modifies ta collection sur l\'ordinateur : <b>Envoyer</b>, puis <b>Récupérer</b> sur le téléphone. Les données de chaque appareil sont séparées : pense à toujours envoyer avant de récupérer ailleurs.</li></ol>' +
      '<p class="muted">Pour l\'hébergement, utilise le dossier « public » fourni avec l\'application : il ne contient aucune donnée personnelle (tes données restent dans ton navigateur et dans ton cloud privé).</p></details></div>';
  }


  /* ---------- 9h-bis. Rappel d'envoi, accueil, partage en lecture seule ---------- */
  const unsent = () => { if (READONLY) return false; const s = sync(); return !!(s.token && DB.consoles.length && DB.modified > (s.lastRemote || 0)); };
  const unsentBar = () => {
    if (READONLY || !sync().token || !DB.consoles.length) return '';
    const u = unsent();
    return '<div class="backupbar' + (u ? ' warn' : '') + '"><span>' + (u ? '☁️ Tu as des <b>modifications non envoyées</b> vers le cloud.' : '☁️ ' + syncInfo()) + ' <span class="muted" id="syncMsg"></span></span>' +
      '<span class="btns"><button class="btn small" data-act="sync-pull">⟳ Récupérer</button><button class="btn small' + (u ? ' primary' : '') + '" data-act="sync-push">⬆ Envoyer' + (u ? ' maintenant' : '') + '</button></span></div>';
  };
  /* Au lancement (et quand on revient sur l'appli) : le cloud a-t-il une version plus récente ? */
  let lastCloudCheck = 0;
  function showCloudBar() {
    if (document.getElementById('cloudbar')) return;
    document.body.insertAdjacentHTML('beforeend', '<div id="cloudbar" class="updbar cloudbar">☁️ Une version plus récente existe dans le cloud <button class="btn small primary" data-act="cloudbar-pull">Récupérer</button><button class="btn small" data-act="cloudbar-later">Plus tard</button></div>');
  }
  async function checkCloud() {
    if (READONLY || document.hidden || !navigator.onLine) return;
    const s = sync(); if (!s.token || !DB.consoles.length || unsent()) return;
    if (Date.now() - lastCloudCheck < 30000) return; lastCloudCheck = Date.now();
    try {
      const id = await findGist(); if (!id) return;
      const g = await gh('/gists/' + id); if (!g || !g.updated_at) return;
      if (!s.remoteAt) { const r = await readGist(id); if (r.modified && r.modified > (s.lastRemote || 0)) showCloudBar(); else setSync({ remoteAt: g.updated_at }); return; }
      if (g.updated_at !== s.remoteAt) showCloudBar();
    } catch (e) { /* silencieux : pas de réseau, jeton refusé… */ }
  }

  function welcomeView() {
    const s = sync();
    return '<h2 class="page">Bienvenue 👋</h2><p class="sub">Cet appareil ne contient pas encore ta collection.</p>' +
      '<div class="card"><h3>☁️ Récupérer ma collection depuis le cloud</h3><p class="muted" style="margin:0 0 10px">Colle ton jeton GitHub (le même que sur ton ordinateur), puis clique sur « Récupérer ». Pour le créer : Paramètres → Synchronisation → « Comment créer le jeton ».</p>' +
      '<input type="password" id="syncToken" class="bigsearch" style="max-width:420px" value="' + esc(s.token || '') + '" placeholder="ghp_…" autocomplete="off">' +
      '<div class="toolbar"><button class="btn primary" data-act="sync-pull">⬇ Récupérer depuis le cloud</button></div><p class="muted" id="syncMsg" style="margin:0"></p></div>' +
      '<div class="card"><h3>📂 Importer un fichier de sauvegarde</h3><label class="btn">⬆ Importer un JSON<input type="file" id="importFile" accept=".json" hidden></label></div>' +
      '<div class="card"><h3>✨ Commencer une collection vide</h3><div class="toolbar" style="margin-top:0"><button class="btn" data-act="new-console">Créer ma première console</button></div></div>';
  }

  const SHARE_FILE = 'partage-fazerbleu.json';
  const shareOpts = () => Object.assign({ prix: false, wish: false, notes: false }, sync().share || {});
  /* Copie « amis » : ce qui n'est pas choisi n'est PAS dans la copie (pas seulement caché) */
  function shareCopy(o) {
    const d = clone(DB);
    d.commandes = []; d.presets = []; d.lastBackup = 0; delete d.valHist; delete d.histOn; delete d.histStart; d.share = { prix: !!o.prix, wish: !!o.wish, notes: !!o.notes, at: Date.now() };
    Object.keys(d.wishlists).forEach((k) => { if (!o.wish) d.wishlists[k] = []; else d.wishlists[k].forEach((w) => { if (!o.prix) { delete w.prix; delete w.prixMin; delete w.prixMax; } }); });
    d.consoles.forEach((c) => {
      c.machines.forEach((m) => { delete m.achat; delete m.serie; delete m.valeurDate; if (!o.notes) delete m.note; if (!o.prix) delete m.valeur; });
      c.games.forEach((g) => { ['achat', 'prixAchat', 'anneeAchat', 'prixDate', 'hist'].forEach((k) => { delete g[k]; }); if (!o.notes) delete g.notes; if (!o.prix) delete g.prixEstime; });
    });
    return d;
  }
  const shareUrl = () => { const id = sync().shareId; return id ? location.origin + location.pathname + '?lecture=' + id : ''; };
  const shareMsg = (t) => { const m = $('#shareMsg'); if (m) m.textContent = t; };
  function readShareOpts() { const v = (id) => !!($(id) && $(id).checked); return { prix: v('#shPrix'), wish: v('#shWish'), notes: v('#shNotes') }; }
  async function sharePublish() {
    try {
      syncSaveToken(); setSync({ share: readShareOpts() }); shareMsg('Publication en cours…');
      if (!DB.consoles.length) throw new Error('Rien à partager : la collection est vide sur cet appareil.');
      const body = { description: 'Collection Fazerbleu (partage en lecture seule)', files: {} };
      body.files[SHARE_FILE] = { content: JSON.stringify(shareCopy(shareOpts())) };
      const id = sync().shareId;
      if (id) {
        try { await gh('/gists/' + id, { method: 'PATCH', body: JSON.stringify(body) }); }
        catch (e) { if (/404/.test(e.message)) { setSync({ shareId: null }); return sharePublish(); } throw e; }
      } else { body.public = false; const g = await gh('/gists', { method: 'POST', body: JSON.stringify(body) }); setSync({ shareId: g.id }); }
      setSync({ sharedAt: Date.now() }); router(); toast('Partage publié : copie le lien pour tes amis');
    } catch (e) { shareMsg(e.message); toast(e.message); }
  }
  async function shareStop() {
    if (!confirm('Arrêter le partage ? Le lien actuel ne fonctionnera plus pour personne.')) return;
    try { const id = sync().shareId; if (id) await gh('/gists/' + id, { method: 'DELETE' }); setSync({ shareId: null, sharedAt: null }); router(); toast('Partage arrêté'); }
    catch (e) { if (/404/.test(e.message)) { setSync({ shareId: null, sharedAt: null }); router(); toast('Partage arrêté'); } else { shareMsg(e.message); toast(e.message); } }
  }
  function shareCopyLink() {
    const u = shareUrl(); if (!u) return;
    const done = () => toast('Lien copié');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, () => { const i = $('#shareLink'); if (i) { i.select(); document.execCommand('copy'); done(); } });
    else { const i = $('#shareLink'); if (i) { i.select(); document.execCommand('copy'); done(); } }
  }
  function shareCard() {
    const s = sync(), o = shareOpts(), u = shareUrl(), web = /^https?:/.test(location.protocol);
    const ck = (id, v, t) => '<label class="muted" style="display:block;margin:4px 0"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + t + '</label>';
    return '<div class="card"><h3>👥 Partager avec mes amis (lecture seule)</h3>' +
      '<p class="muted" style="margin:0 0 10px">Crée un lien que tes amis ouvrent pour <b>voir</b> ta collection, sans pouvoir rien modifier. Ils voient une <b>copie séparée</b> : ce que tu ne coches pas n\'y est tout simplement pas (jamais les prix d\'achat, magasins, numéros de série ni les commandes). Il faut avoir enregistré ton jeton GitHub (carte ci-dessus).</p>' +
      ck('shPrix', o.prix, 'Montrer les prix estimés') + ck('shWish', o.wish, 'Montrer mes wishlists') + ck('shNotes', o.notes, 'Montrer mes notes (histoire du jeu, remarques sur le matériel)') +
      '<div class="toolbar"><button class="btn primary" data-act="share-publish">' + (u ? '⟳ Mettre à jour le partage' : '🔗 Publier le partage') + '</button>' +
      (u ? '<button class="btn" data-act="share-copy">📋 Copier le lien</button><button class="btn danger" data-act="share-stop">Arrêter le partage</button>' : '') + '</div>' +
      (u ? '<input id="shareLink" class="bigsearch" readonly value="' + esc(u) + '" onclick="this.select()">' + (web ? '' : '<p class="muted">⚠️ Ce lien ne marchera que depuis l\'adresse en ligne du site. Ouvre le site depuis son adresse https://… puis reviens ici pour obtenir le bon lien.</p>') +
        '<p class="muted" style="margin:6px 0 0">Dernière mise à jour du partage : ' + (s.sharedAt ? new Date(s.sharedAt).toLocaleString('fr-FR') : '—') + '. Après des modifications, clique sur « Mettre à jour » pour que tes amis les voient.</p>' : '') +
      '<p class="muted" id="shareMsg" style="margin:6px 0 0"></p>' +
      '<details class="guide"><summary>Comment ça marche, et qui peut voir quoi ?</summary><p class="muted">Le lien contient une adresse longue et aléatoire, impossible à deviner : seules les personnes à qui tu le donnes peuvent l\'ouvrir (comme « toute personne disposant du lien » sur Google Sheets). Elles ne peuvent rien modifier, mais elles peuvent le transmettre. Pour couper l\'accès à tout le monde : « Arrêter le partage » (puis « Publier » pour créer un nouveau lien).</p></details></div>';
  }
  async function fetchShare(id) {
    const r = await fetch('https://api.github.com/gists/' + id, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('Lien indisponible (' + r.status + ').');
    const g = await r.json(), f = g.files && g.files[SHARE_FILE];
    if (!f) throw new Error('Partage introuvable.');
    let text = f.content;
    if (f.truncated || text == null) { const rr = await fetch(f.raw_url); if (!rr.ok) throw new Error('Lecture impossible (' + rr.status + ').'); text = await rr.text(); }
    return JSON.parse(text);
  }
  async function bootShared(id) {
    READONLY = true; document.body.classList.add('ro');
    $('#app').innerHTML = '<p class="muted">Chargement de la collection…</p>';
    try {
      if (!/^[0-9a-f]{16,40}$/i.test(id)) throw new Error('bad');
      const d = await fetchShare(id);
      if (!d.consoles || !d.wishlists) throw new Error('bad');
      DB = d; normalize(DB); HIDE_PRICE = !(d.share && d.share.prix);
      if (HIDE_PRICE) document.body.classList.add('noprice');
      if (d.share && d.share.only && DB.wishlists[d.share.only]) { ONLY = d.share.only; document.body.classList.add('only'); if (!/^#\/wish\//.test(location.hash)) location.hash = '#/wish/' + ONLY; }
      $('#app').insertAdjacentHTML('beforebegin', '<div class="robar">👀 Mode lecture seule — ' + (ONLY ? 'tu consultes la wishlist « ' + esc(wishName(ONLY)) + ' » de Fazerbleu.' : 'tu consultes la collection de Fazerbleu.') + '</div>');
      lastSer = null; router();
    } catch (e) {
      $('#sidebar').innerHTML = '';
      $('#app').innerHTML = '<div class="card"><h3>Lien de partage indisponible</h3><p class="muted">Ce lien n\'est plus valide (le partage a peut-être été arrêté ou mis à jour). Demande un nouveau lien à son propriétaire.</p></div>';
    }
  }
  /* Colonnes de prix retirées du tableau en mode « prix masqués » */
  function stripPriceCols() {
    document.querySelectorAll('#app table').forEach((t) => {
      const hs = [...t.querySelectorAll('thead th')], bad = [];
      hs.forEach((h, i) => { const k = (h.querySelector('[data-k]') || h).dataset.k; if (k === 'prixEstime' || k === 'achat') bad.push(i); });
      if (!bad.length) return;
      t.querySelectorAll('tr').forEach((tr) => { if (tr.children.length !== hs.length) return; bad.slice().reverse().forEach((i) => tr.children[i].remove()); });
    });
  }
  async function boot() {
    const sid = new URLSearchParams(location.search).get('lecture');
    if (sid) { await bootShared(sid); return; }
    DB = await loadAsync(); normalize(DB);
    if (useIdb) QUOTA = 500000000;
    lastSer = null; save();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    router();
    setTimeout(normSpines, 1200);
    setTimeout(checkCloud, 900);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkCloud(); });
    if (migratedFromLS) toast('Stockage amélioré : tes données ont été copiées dans un espace bien plus grand ✔');
  }

  /* ---------- 9i. Ordre des consoles + style des logos ---------- */
  function orderCard() {
    const auto = DB.orderMode !== 'manuel';
    const btn = (act, d, t, dis) => '<button class="btn small" data-act="' + act + '" ' + d + (dis ? ' disabled' : '') + ' title="' + t + '">' + (t === 'Monter' ? '▲' : '▼') + '</button>';
    let rows = '';
    const bl = brandList();
    bl.forEach((b, bi) => {
      rows += '<div class="orow obrand"><span class="dot" style="background:' + brandColor(b) + '"></span><b>' + esc(b) + '</b><span class="spacer"></span>' + btn('move-brand', 'data-b="' + esc(b) + '" data-d="-1"', 'Monter', bi === 0) + btn('move-brand', 'data-b="' + esc(b) + '" data-d="1"', 'Descendre', bi === bl.length - 1) + '</div>';
      const cs = consolesOf(b);
      cs.forEach((c, i) => {
        rows += '<div class="orow">' + logoHtml(c) + '<span class="oname">' + esc(c.nom) + '</span><span class="muted">' + (c.type === 'portable' ? 'Portable' : 'Salon') + (c.annee ? ' · ' + c.annee : '') + '</span><span class="spacer"></span>' +
          '<button class="btn small" data-act="edit-console" data-c="' + c.id + '" title="Modifier (type, année…)">✏️</button>' +
          btn('move-console', 'data-c="' + c.id + '" data-d="-1"', 'Monter', auto || i === 0) + btn('move-console', 'data-c="' + c.id + '" data-d="1"', 'Descendre', auto || i === cs.length - 1) + '</div>';
      });
    });
    return '<div class="card"><h3>Ordre des consoles (menu de gauche)</h3>' +
      '<div class="toolbar" style="margin-top:0"><div class="seg"><button data-act="order-mode" data-m="auto" class="' + (auto ? 'on' : '') + '">Automatique</button><button data-act="order-mode" data-m="manuel" class="' + (!auto ? 'on' : '') + '">Manuel</button></div></div>' +
      '<p class="muted" style="margin:0 0 10px">' + (auto ? 'Dans chaque marque : les consoles de salon par date de sortie, puis les portables par date de sortie. Une nouvelle console se place toute seule au bon endroit (renseigne son type et son année).'
        : 'Tu déplaces toi-même chaque console avec les flèches. Une nouvelle console est ajoutée en dernier de sa marque.') + ' Les marques se déplacent dans les deux modes.</p>' +
      '<div class="olist">' + rows + '</div></div>' +
      '<div class="card"><h3>Fond des logos de consoles</h3><div class="toolbar" style="margin-top:0"><div class="seg"><button data-act="logostyle" data-m="auto" class="' + (DB.logoStyle === 'auto' ? 'on' : '') + '">Automatique</button><button data-act="logostyle" data-m="white" class="' + (DB.logoStyle === 'white' ? 'on' : '') + '">Blanc</button><button data-act="logostyle" data-m="black" class="' + (DB.logoStyle === 'black' ? 'on' : '') + '">Noir</button><button data-act="logostyle" data-m="mono" class="' + (DB.logoStyle === 'mono' ? 'on' : '') + '">Monochrome</button></div></div>' +
      '<p class="muted" style="margin:0 0 6px">« Automatique » : le fond des logos est blanc le jour et sombre la nuit, et le logo s\'inverse au besoin (un logo à fond plein garde son fond blanc). « Monochrome » : les logos passent en blanc sur fond sombre et en noir sur fond clair, sans fond. Les logos en couleur (ex. GameCube) sont convertis en silhouette ; si le résultat ne te plaît pas, choisis un fond Blanc ou Noir pour cette console. Il ne s\'applique qu\'aux logos à fond transparent ; les autres gardent un fond blanc.</p><p class="muted" style="margin:0">Le « noir » est la couleur du fond du site. Si un logo est illisible sur ce fond, choisis le fond de cette console à part (✏️ Modifier la console).</p></div>';
  }
  function moveBrand(b, d) {
    const l = brandList(), i = l.indexOf(b), j = i + d; if (j < 0 || j >= l.length) return;
    l[i] = l[j]; l[j] = b; DB.brandOrder = l; save(); renderNav(); router();
  }
  function moveConsole(id, d) {
    const c = consoleById(id), l = consolesOf(c.marque), i = l.indexOf(c), j = i + d; if (j < 0 || j >= l.length) return;
    const slots = l.map((x) => DB.consoles.indexOf(x)).sort((a, b) => a - b), n = l.slice();
    n[i] = l[j]; n[j] = c;
    n.forEach((x, k) => { DB.consoles[slots[k]] = x; });
    save(); renderNav(); router();
  }
  /* Fond lisible pour un logo importé : clair si le logo est foncé, foncé s'il est clair */
  function computeTone(src, cb) {
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48;
        const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, 48, 48);
        const p = ctx.getImageData(0, 0, 48, 48).data; let s = 0, n = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 128) { s += 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; n++; }
        cb(n && s / n > 130 ? 'black' : 'white');
      } catch (e) { cb('white'); }
    };
    img.onerror = () => cb('white'); img.src = src;
  }

  /* ---------- 9l. Tous les jeux, complétion par licence, lot ---------- */
  const ETAT_FIELDS = ['support', 'boite', 'notice', 'qualite'];
  const BULK = [['boite', 'Boîte'], ['notice', 'Notice'], ['qualite', 'Qualité globale'], ['support', 'Support (état)'], ['prixEstime', 'Prix estimé (€)'], ['licence', 'Licence / série'], ['platine', 'Terminé à 100 %'], ['special', 'Édition spéciale'], ['cid', 'Console (déplacer)']];
  const allLicences = () => [...new Set(DB.consoles.reduce((a, c) => a.concat(c.games.map((g) => g.licence).filter(Boolean)), []))].sort((x, y) => x.localeCompare(y, 'fr'));
  function selGames() {
    const out = [];
    S.sel.forEach((k) => { const [cid, gid] = k.split('|'), c = consoleById(cid), g = c && c.games.find((x) => x.id === gid); if (g) out.push({ c, g }); });
    return out;
  }
  /* Appui long sur un jeu (cartes, vitrine, lignes) = on entre en sélection ; ensuite un simple toucher ajoute / retire */
  (function () {
    let t = null, sx = 0, sy = 0, fired = false;
    const skOf = (e) => e.target.closest && e.target.closest('[data-sk]');
    const toggle = (el) => { const k = el.dataset.sk; if (S.sel.has(k)) S.sel.delete(k); else S.sel.add(k); document.querySelectorAll('[data-sk="' + k + '"]').forEach((x) => { x.classList.toggle('picked', S.sel.has(k)); const cb = x.querySelector('input[data-sel]'); if (cb) cb.checked = S.sel.has(k); }); paintBulk(); };
    document.addEventListener('touchstart', (e) => {
      if (READONLY || ONLY || e.target.closest('input,button,select')) return;
      const el = skOf(e); if (!el) return; fired = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      clearTimeout(t); t = setTimeout(() => { fired = true; toggle(el); if (navigator.vibrate) navigator.vibrate(18); }, 480);
    }, { passive: true });
    document.addEventListener('touchmove', (e) => { if (t && (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(e.touches[0].clientY - sy) > 10)) { clearTimeout(t); t = null; } }, { passive: true });
    ['touchend', 'touchcancel'].forEach((n) => document.addEventListener(n, () => { clearTimeout(t); t = null; }, { passive: true }));
    document.addEventListener('contextmenu', (e) => { if (skOf(e) && fired) e.preventDefault(); });
    document.addEventListener('click', (e) => {
      const el = skOf(e); if (!el || READONLY || e.target.closest('input,button,select')) return;
      if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); return; }
      if (S.sel.size) { e.preventDefault(); e.stopPropagation(); toggle(el); }
    }, true);
  })();
  function paintBulk() {
    const el = $('#bulkbar'); if (!el) return;
    if (READONLY || !S.sel.size) { el.innerHTML = ''; return; }
    const f = S.bulkField || 'boite';
    let val;
    if (ETAT_FIELDS.indexOf(f) >= 0) val = '<select id="bkVal">' + (f === 'notice' ? DB.options.notices : DB.options.etats).map((x) => '<option>' + esc(x) + '</option>').join('') + '</select>';
    else if (f === 'cid') val = '<select id="bkVal">' + orderedConsoles().map((x) => '<option value="' + x.id + '">' + esc(x.nom) + '</option>').join('') + '</select>';
    else if (f === 'prixEstime') val = '<input id="bkVal" type="number" step="0.01" min="0" placeholder="Prix en €">';
    else if (f === 'licence') val = '<input id="bkVal" list="bkLic" placeholder="Licence"><datalist id="bkLic">' + allLicences().map((x) => '<option value="' + esc(x) + '">').join('') + '</datalist>';
    else val = '<select id="bkVal"><option value="1">Oui</option><option value="">Non</option></select>';
    el.innerHTML = '<div class="bulkbar"><b>' + S.sel.size + ' sélectionné' + (S.sel.size > 1 ? 's' : '') + '</b><span>Changer</span><select id="bkField">' + BULK.map((x) => '<option value="' + x[0] + '"' + (x[0] === f ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select><span>en</span>' + val +
      '<button class="btn primary small" data-act="bulk-apply">Appliquer</button><button class="btn danger small" data-act="bulk-del">Supprimer</button><button class="btn small" data-act="bulk-clear">Désélectionner</button></div>';
  }
  function bulkApply() {
    const f = S.bulkField || 'boite', raw = ($('#bkVal') || {}).value || '', list = selGames(); if (!list.length) return;
    let val = raw;
    if (f === 'prixEstime') { if (raw === '' || isNaN(Number(raw))) { toast('Entre un prix'); return; } val = Number(raw); }
    else if (f === 'platine' || f === 'special') val = !!raw;
    else if (f === 'licence') { val = raw.trim(); if (!val) { toast('Entre une licence'); return; } }
    if (f === 'cid') {
      const dest = consoleById(raw); if (!dest) return;
      snap('Déplacement de ' + list.length + ' jeu' + (list.length > 1 ? 'x' : '') + ' vers ' + dest.nom);
      let mv = 0; list.forEach((x) => { if (x.c === dest) return; x.c.games.splice(x.c.games.indexOf(x.g), 1); dest.games.push(x.g); mv++; });
      S.sel = new Set(); save(); renderNav(); refresh(); toast(mv + ' jeu' + (mv > 1 ? 'x déplacés' : ' déplacé') + ' vers ' + dest.nom, true); return;
    }
    snap('Modification en lot de ' + list.length + ' jeu' + (list.length > 1 ? 'x' : ''));
    let n = 0, skip = 0;
    list.forEach((x) => {
      if (ETAT_FIELDS.indexOf(f) >= 0 && isDemat(x.g)) { skip++; return; }
      x.g[f] = val; if (f === 'prixEstime') x.g.prixDate = Date.now(); n++;
    });
    if (f === 'licence' && DB.options.licences.indexOf(val) < 0) DB.options.licences.push(val);
    S.sel = new Set(); save(); renderNav(); refresh();
    toast(n + ' jeu' + (n > 1 ? 'x modifiés' : ' modifié') + (skip ? ' (' + skip + ' dématérialisé' + (skip > 1 ? 's' : '') + ' ignoré' + (skip > 1 ? 's' : '') + ')' : ''), true);
  }
  function bulkDelete() {
    const list = selGames(); if (!list.length) return;
    if (!confirm('Supprimer ces ' + list.length + ' jeux ?')) return;
    snap('Suppression de ' + list.length + ' jeux');
    list.forEach((x) => { x.c.games.splice(x.c.games.indexOf(x.g), 1); });
    S.sel = new Set(); save(); renderNav(); refresh(); toast(list.length + ' jeux supprimés', true);
  }

  function allView() {
    const F = S.all, c = F.tab === 'lic';
    const sel = (key, list, cur, all) => '<select data-fa="' + key + '"><option value="">' + all + '</option>' + list.map((x) => '<option value="' + esc(Array.isArray(x) ? x[0] : x) + '"' + ((Array.isArray(x) ? x[0] : x) === cur ? ' selected' : '') + '>' + esc(Array.isArray(x) ? x[1] : x) + '</option>').join('') + '</select>';
    let h = '<h2 class="page">Tous les jeux</h2><p class="sub">Toute la collection sur une seule page, toutes consoles confondues.</p>' +
      '<div class="toolbar"><div class="seg"><button data-act="all-tab" data-t="jeux" class="' + (c ? '' : 'on') + '">Les jeux</button><button data-act="all-tab" data-t="lic" class="' + (c ? 'on' : '') + '">Complétion par licence</button></div>' + (c ? '' : '<div class="seg">' + [['table', 'Tableau'], ['cards', 'Cartes'], ['wall', 'Vitrine'], ['spine', 'Tranches']].map((m) => '<button data-act="all-mode" data-m="' + m[0] + '" class="' + (S.allMode === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>') + '</div>';
    if (c) return h + '<div class="toolbar"><input data-fa="lq" type="search" placeholder="Chercher une licence…" value="' + esc(F.lq) + '"></div><div id="results"></div>';
    return h + '<div class="toolbar"><input data-fa="q" type="search" placeholder="Chercher (ex. Sonic)…" value="' + esc(F.q) + '">' +
      sel('cons', orderedConsoles().map((x) => [x.id, x.nom]), F.cons, 'Toutes consoles') + sel('licence', allLicences(), F.licence, 'Toutes licences') +
      sel('statut', ['Complet', 'Loose', 'Notice manquante', 'Démat', 'Boîte seule'], F.statut, 'Tous statuts') +
      sel('flag', [['special', '⭐ Éditions spéciales'], ['platine', '🏆 Terminés à 100 %'], ['non', 'Pas encore à 100 %'], ['old', '⏳ Estimations anciennes'], ['notitle', 'Sans titre']], F.flag, 'Tous les jeux') +
      sel('sort', [['nom', 'Tri : nom'], ['console', 'Tri : console'], ['sortie', 'Tri : date de sortie ↑'], ['sortie-d', 'Tri : date de sortie ↓'], ['prix', 'Tri : prix ↓']], F.sort === 'nom' ? '' : F.sort, 'Tri : nom') + '</div><div id="bulkbar"></div><div id="results"></div>';
  }
  function allList() {
    const F = S.all, q = F.q.trim().toLowerCase(), out = [];
    orderedConsoles().forEach((c) => {
      if (F.cons && c.id !== F.cons) return;
      c.games.forEach((g) => {
        if (F.licence && !hasLic(g, F.licence)) return;
        if (F.statut && statut(g) !== F.statut) return;
        if (F.flag === 'special' && !g.special) return;
        if (F.flag === 'platine' && !g.platine) return;
        if (F.flag === 'non' && g.platine) return;
        if (F.flag === 'old' && !isStale(g)) return;
        if (F.flag === 'notitle' && g.nom) return;
        if (q && !((g.nom || '') + ' ' + (g.licence || '') + ' ' + (g.version || '') + ' ' + (g.contenu || '') + ' ' + c.nom + ' ' + (READONLY ? '' : (g.notes || ''))).toLowerCase().includes(q)) return;
        out.push({ c, g });
      });
    });
    if (F.sort === 'nom') out.sort((a, b) => String(a.g.nom || '').localeCompare(String(b.g.nom || ''), 'fr'));
    else if (F.sort === 'sortie' || F.sort === 'sortie-d') { const d = F.sort === 'sortie' ? 1 : -1; out.sort((a, b) => { const x = parseInt(a.g.anneeSortie, 10), y = parseInt(b.g.anneeSortie, 10); if (isNaN(x) && isNaN(y)) return 0; if (isNaN(x)) return 1; if (isNaN(y)) return -1; return d * (x - y); }); }
    else if (F.sort === 'prix') out.sort((a, b) => (Number(b.g.prixEstime) || 0) - (Number(a.g.prixEstime) || 0));
    return out;
  }
  function renderAll() { $('#app').innerHTML = allView(); paintAll(); }
  function licData() {
    const m = {}, low = {};
    const seen = new Set();
    /* Chaque édition (Standard, Choix des joueurs…) compte à part ; plusieurs exemplaires d'une même édition comptent une fois ; une boîte seule ne compte pas ; chaque jeu d'une cartouche multi-jeux compte */
    const own = (lic, c, key) => {
      if (!lic) return;
      const k = lic + '|' + c.id + '|' + key; if (seen.has(k)) return; seen.add(k);
      const e = m[lic] || (m[lic] = { n: lic, own: 0, cons: new Set(), wish: [] });
      e.own++; e.cons.add(c.nom); low[lic] = lic.toLowerCase();
    };
    DB.consoles.forEach((c) => c.games.forEach((g) => {
      if (g.boiteSeule) return;
      const ci = compilItems(g);
      if (ci.length) { ci.forEach((it) => own(it.l, c, 'c|' + plain(it.t))); return; }
      const ei = editionInfo(g); own(g.licence, c, ei.key + '|' + plain(ei.label));
    }));
    const names = Object.keys(m); let nw = 0;
    Object.keys(DB.wishlists).forEach((k) => DB.wishlists[k].forEach((w) => {
      nw++;
      const wl = (w.licence || '').toLowerCase(), nm = (w.nom || '').toLowerCase(); let best = null;
      names.forEach((n) => { const L = low[n]; if (wl ? wl === L : (L.length >= 3 && nm.indexOf(L) >= 0)) { if (!best || L.length > low[best].length) best = n; } });
      if (best) m[best].wish.push(w.nom || 'Jeu à identifier');
    }));
    return { list: Object.keys(m).map((k) => m[k]), nw };
  }
  function paintAll() {
    const res = $('#results'); if (!res) return;
    const F = S.all;
    if (F.tab === 'lic') {
      const d = licData(), q = F.lq.trim().toLowerCase();
      const list = d.list.filter((e) => !q || e.n.toLowerCase().indexOf(q) >= 0).sort((a, b) => (b.own + b.wish.length) - (a.own + a.wish.length) || a.n.localeCompare(b.n, 'fr'));
      if (!list.length) { res.innerHTML = '<div class="card">Aucune licence renseignée. Ajoute une « Licence / série » à tes jeux (ou par lot depuis « Les jeux »).</div>'; return; }
      res.innerHTML = '<p class="muted">Possédés / (possédés + en wishlist). Chaque édition compte séparément (Standard et Choix des joueurs = 2) ; deux exemplaires d\'une même édition comptent une fois. Une ligne de wishlist est rattachée à la licence dont le nom apparaît dans son titre.</p><div class="licgrid">' + list.map((e) => {
        const G = (DB.licGoals || {})[e.n], gt = G ? Number(G.total) || 0 : 0, tot = gt || e.own + e.wish.length, pct = tot ? Math.min(100, Math.round(e.own / tot * 100)) : 100;
        const owned = plain(DB.consoles.reduce((a, c) => a.concat(c.games.filter((g) => g.licence === e.n).map((g) => g.nom + ' ' + (g.contenu || ''))), []).join(' | '));
        const miss = G && G.missing ? G.missing.filter((t) => owned.indexOf(plain(t)) < 0) : [];
        return '<div class="licrow" data-act="all-lic" data-l="' + esc(e.n) + '" title="Voir ces jeux"><div class="licname">' + (G && G.logo ? '<img class="liclogo" src="' + esc(G.logo) + '" alt="' + esc(e.n) + '" title="' + esc(e.n) + '">' : '<b>' + esc(e.n) + '</b>') + '<small>' + esc([...e.cons].join(' · ')) + '</small></div>' +
          '<div class="licbar"><i style="width:' + pct + '%"></i></div>' + (gt ? '<div class="licnum licgoal"><b>' + e.own + ' / ' + gt + '</b> · il en manque <b>' + Math.max(0, gt - e.own) + '</b> · ' + pct + ' %</div>' : '') + '<div class="licnum"><b>' + e.own + '</b> possédé' + (e.own > 1 ? 's' : '') + (!gt && d.nw ? ' · <span class="' + (e.wish.length ? 'goldtxt' : 'muted') + '">' + e.wish.length + ' en wishlist</span> · ' + pct + ' %' : '') + '</div>' +
          (miss.length ? '<div class="licwish">Il manque : ' + esc(miss.slice(0, 8).join(', ')) + (miss.length > 8 ? ' … (+' + (miss.length - 8) + ')' : '') + '</div>' : '') + (e.wish.length ? '<div class="licwish">En wishlist : ' + esc(e.wish.slice(0, 4).join(', ')) + (e.wish.length > 4 ? '…' : '') + '</div>' : '') + (READONLY ? '' : '<button class="btn small licedit" data-act="lic-goal" data-l="' + esc(e.n) + '">🎯 ' + (gt || (G && G.logo) ? 'Objectif & logo' : 'Objectif & logo') + '</button>') + '</div>';
      }).join('') + '</div>';
      return;
    }
    const list = allList(), shown = list.slice(0, S.allLimit);
    const nb = list.filter((x) => x.g.boiteSeule), lj = list.filter((x) => !x.g.boiteSeule), q = lj.reduce((s, x) => s + (Number(x.g.quantite) || 1), 0), v = lj.reduce((s, x) => s + (Number(x.g.prixEstime) || 0) * (Number(x.g.quantite) || 1), 0);
    let h = '<p class="muted">' + list.length + ' lignes · ' + q + ' exemplaires' + (nb.length ? ' · ' + nb.length + ' boîte' + (nb.length > 1 ? 's' : '') + ' seule' + (nb.length > 1 ? 's' : '') + ' (non comptée' + (nb.length > 1 ? 's' : '') + ')' : '') + (HIDE_PRICE ? '' : ' · valeur estimée ' + eur(v)) + '</p>';
    if (!list.length) { res.innerHTML = h + '<div class="card">Aucun jeu ne correspond.</div>'; S.curKeys = []; paintBulk(); return; }
    if (S.allMode !== 'table') {
      const its = shown.map((x) => ({ c: x.c, g: x.g }));
      h += S.allMode === 'wall' ? wallHtml(its) : S.allMode === 'spine' ? shelfHtml(its) : cardsHtml(its, true);
      h += (list.length > shown.length ? '<div class="toolbar"><button class="btn" data-act="all-more">Afficher la suite (' + (list.length - shown.length) + ' restants)</button></div>' : '');
      res.innerHTML = h; S.curKeys = list.map((x) => x.c.id + '|' + x.g.id); paintBulk();
      if (S.allMode === 'spine') paintSpines();
      return;
    }
    h += '<div class="tablewrap"><table class="alltable"><thead><tr>' + (READONLY ? '' : '<th class="chk"><input type="checkbox" data-selall title="Tout sélectionner (les ' + list.length + ' jeux)"></th>') + '<th>Jeu</th><th>Console</th><th>Statut</th><th>Qualité</th><th>Qté</th>' + (HIDE_PRICE ? '' : '<th>Estimé</th>') + '<th>Licence</th></tr></thead><tbody>';
    shown.forEach((x) => {
      const g = x.g, c = x.c;
      h += '<tr class="' + rowClass(g).trim() + '" data-act="view-game" data-c="' + c.id + '" data-id="' + g.id + '" data-sk="' + c.id + '|' + g.id + '" style="cursor:pointer">' + (READONLY ? '' : '<td class="chk"><input type="checkbox" data-sel="' + c.id + '|' + g.id + '"' + (S.sel.has(c.id + '|' + g.id) ? ' checked' : '') + '></td>') +
        '<td><div class="tcell">' + cover(g, 'sm') + '<span class="title">' + gameTitle(g) + gameIcons(g) + '</span></div></td><td>' + esc(c.nom) + '</td><td>' + pill(statut(g)) + '</td><td>' + pill(g.qualite) + '</td><td class="n">' + g.quantite + '</td>' +
        (HIDE_PRICE ? '' : '<td class="n">' + eur(g.prixEstime) + '</td>') + '<td>' + esc(g.licence) + '</td></tr>';
    });
    h += '</tbody></table></div>' + (list.length > shown.length ? '<div class="toolbar"><button class="btn" data-act="all-more">Afficher la suite (' + (list.length - shown.length) + ' restants)</button></div>' : '');
    res.innerHTML = h; S.curKeys = list.map((x) => x.c.id + '|' + x.g.id); paintBulk();
  }

  /* ---------- 9m. Historique des prix ---------- */
  function histCard() {
    const n = (DB.valHist || []).length;
    return '<div class="card"><h3>📈 Historique des prix</h3><p class="muted" style="margin:0 0 10px">Garde chaque estimation avec sa date et trace la courbe de la valeur de ta collection (Statistiques). L\'historique commence à l\'activation : il ne peut pas remonter dans le passé.</p>' +
      (DB.histOn ? '<p style="margin:0 0 8px">✅ <b>Actif</b> depuis le ' + fdate(DB.histStart) + ' · ' + n + ' point' + (n > 1 ? 's' : '') + ' sur la courbe.</p><div class="toolbar" style="margin-top:0"><button class="btn" data-act="hist-off">Mettre en pause</button><button class="btn danger" data-act="hist-clear">Effacer l\'historique</button></div>'
        : '<div class="toolbar" style="margin-top:0"><button class="btn primary" data-act="hist-on">Activer l\'historique</button>' + (n ? '<button class="btn danger" data-act="hist-clear">Effacer l\'historique</button>' : '') + '</div>' + (n ? '<p class="muted" style="margin:8px 0 0">En pause : ' + n + ' points conservés.</p>' : '')) + '</div>';
  }
  function lineSvg(pts) {
    const W = 640, H = 200, L = 58, R = 14, T = 14, B = 28;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach((p) => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; });
    if (y1 === y0) { y1 += 1; y0 = Math.max(0, y0 - 1); }
    const pad = (y1 - y0) * 0.08; y0 = Math.max(0, y0 - pad); y1 += pad;
    const sx = (t) => L + (W - L - R) * ((t - x0) / ((x1 - x0) || 1)), sy = (v) => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
    const path = pts.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('');
    return '<svg class="hist" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Évolution de la valeur estimée"><line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '" stroke="var(--line)"/>' +
      '<text x="' + (L - 6) + '" y="' + (T + 4) + '" text-anchor="end">' + eur(y1) + '</text><text x="' + (L - 6) + '" y="' + (H - B) + '" text-anchor="end">' + eur(y0) + '</text>' +
      '<text x="' + L + '" y="' + (H - 8) + '">' + fdate(x0) + '</text><text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">' + fdate(x1) + '</text>' +
      '<path d="' + path + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>' + (pts.length <= 40 ? pts.map((p) => '<circle cx="' + sx(p[0]).toFixed(1) + '" cy="' + sy(p[1]).toFixed(1) + '" r="3.5" fill="var(--accent)"><title>' + fdate(p[0]) + ' : ' + eur(p[1]) + '</title></circle>').join('') : '') + '</svg>';
  }
  function histChart() {
    if (HIDE_PRICE || READONLY) return '';
    const vh = DB.valHist || [];
    if (vh.length >= 2) {
      const first = vh[0], last = vh[vh.length - 1], dlt = last[1] - first[1];
      return '<div class="card"><h3>Évolution de la valeur estimée</h3>' + lineSvg(vh) + '<p class="muted" style="margin:6px 0 0">Depuis le ' + fdate(first[0]) + ' : <b>' + (dlt >= 0 ? '+' : '') + eur(dlt) + '</b> (de ' + eur(first[1]) + ' à ' + eur(last[1]) + ').</p></div>';
    }
    return '<div class="card"><h3>Évolution de la valeur estimée</h3><p class="muted" style="margin:0">' + (DB.histOn ? 'Historique actif : la courbe apparaîtra dès que tes estimations changeront (par exemple après un import de prix).' : 'Active « l\'historique des prix » dans les Paramètres pour tracer la courbe de la valeur de ta collection.') + '</p></div>';
  }
  const histList = (g) => (HIDE_PRICE || !g.hist || g.hist.length < 2) ? '' : '<p class="muted" style="margin:8px 0 0">Historique : ' + g.hist.slice(-6).map((h) => fdate(h[0]) + ' <b>' + eur(h[1]) + '</b>').join(' → ') + '</p>';

  /* ---------- 9n. Partager une seule wishlist ---------- */
  const wishShareId = (k) => (sync().wishShares || {})[k] || null;
  const wishShareUrl = (k) => { const id = wishShareId(k); return id ? location.origin + location.pathname + '?lecture=' + id : ''; };
  function wishShareDialog(k) {
    const u = wishShareUrl(k), web = /^https?:/.test(location.protocol), n = DB.wishlists[k].length;
    showModal('Partager « ' + wishName(k) + ' »',
      '<p class="muted" style="margin-top:0">Crée un lien en lecture seule qui ne montre <b>que cette liste</b> (' + n + ' jeu' + (n > 1 ? 'x' : '') + '), sans ta collection ni tes autres listes. Idéal pour la famille à Noël.</p>' +
      '<label class="muted" style="display:block;margin:6px 0"><input type="checkbox" id="wsPrix"' + (sync().wsPrix ? ' checked' : '') + '> Montrer les prix de cette liste</label>' +
      '<div class="toolbar"><button class="btn primary" data-act="wshare-pub" data-k="' + k + '">' + (u ? '⟳ Mettre à jour le lien' : '🔗 Créer le lien') + '</button>' + (u ? '<button class="btn" data-act="wshare-copy" data-k="' + k + '">📋 Copier</button><button class="btn danger" data-act="wshare-stop" data-k="' + k + '">Arrêter ce partage</button>' : '') + '</div>' +
      (u ? '<input id="wsLink" class="bigsearch" readonly value="' + esc(u) + '" onclick="this.select()">' : '') + (web ? '' : '<p class="muted">⚠️ Utilise l\'adresse en ligne du site (https://…) pour obtenir un lien valable.</p>') +
      '<p class="muted" id="wsMsg" style="margin:6px 0 0">Après avoir modifié la liste, clique sur « Mettre à jour » pour que les autres voient les changements.</p>');
  }
  async function wishSharePublish(k) {
    const msg = (t) => { const m = $('#wsMsg'); if (m) m.textContent = t; };
    try {
      syncSaveToken(); if (!sync().token) throw new Error('Enregistre d\'abord ton jeton GitHub (Paramètres → Synchronisation).');
      const prix = !!($('#wsPrix') && $('#wsPrix').checked); setSync({ wsPrix: prix }); msg('Publication en cours…');
      const list = clone(DB.wishlists[k]); if (!prix) list.forEach((w) => { delete w.prix; delete w.prixMin; delete w.prixMax; });
      const d = { version: DB.version, rev: DB.rev, consoles: [], commandes: [], presets: [], options: clone(DB.options), wishNames: {}, wishlists: {}, share: { prix, wish: true, notes: false, only: k, at: Date.now() } };
      d.wishlists[k] = list; d.wishNames[k] = wishName(k);
      const body = { description: 'Wishlist Fazerbleu (partage en lecture seule)', files: {} }; body.files[SHARE_FILE] = { content: JSON.stringify(d) };
      const ws = Object.assign({}, sync().wishShares || {}), id = ws[k];
      if (id) { try { await gh('/gists/' + id, { method: 'PATCH', body: JSON.stringify(body) }); } catch (e) { if (/404/.test(e.message)) { delete ws[k]; setSync({ wishShares: ws }); return wishSharePublish(k); } throw e; } }
      else { body.public = false; const g = await gh('/gists', { method: 'POST', body: JSON.stringify(body) }); ws[k] = g.id; setSync({ wishShares: ws }); }
      closeModal(); wishShareDialog(k); toast('Lien prêt : copie-le pour l\'envoyer');
    } catch (e) { msg(e.message); toast(e.message); }
  }
  async function wishShareStop(k) {
    if (!confirm('Arrêter ce partage ? Le lien ne fonctionnera plus.')) return;
    const ws = Object.assign({}, sync().wishShares || {}), id = ws[k];
    try { if (id) await gh('/gists/' + id, { method: 'DELETE' }); } catch (e) { if (!/404/.test(e.message)) { toast(e.message); return; } }
    delete ws[k]; setSync({ wishShares: ws }); closeModal(); toast('Partage de la liste arrêté');
  }

  /* ---------- 9k. À propos : version, nouveautés, guide ---------- */
  function aboutView() {
    const g = (t, body) => '<details class="guide"><summary>' + t + '</summary>' + body + '</details>';
    const log = [
      ['1.6.1', 'Accueil : retour aux logos seuls · cartes de console comme avant · logo de licence · cartes de jeu sans texte coupé · plus de fondu au changement d\'affichage · statistiques moins hautes · smartphone : nouvelle wishlist depuis le + et la feuille Wishlist, champ Brocante plus visible, + centré'],
      ['1.6', 'Smartphone : bouton + flottant, barre du bas ovale en verre, filtres repliables, « Tous les jeux » en cartes / vitrine / tranches, appui long pour sélectionner plusieurs jeux · figurines hors des totaux · envoi cloud automatique · fenêtre d\'achat (prix + magasin) · objectifs par licence · prêts · statistiques enrichies · Brocante en grand · cartes de jeu de taille identique · tuiles de consoles allongées · animations d\'ouverture · boîtier Wii animé (Sonic Unleashed)'],
      ['1.5', 'Cloche d\'alertes + icônes sauvegarde et cloud dans la barre du haut · tableau de bord allégé · consoles collector épurées (détail au clic) · plusieurs photos par édition collector · Amiibo · version smartphone améliorée · « Général » · nouvelles icônes (impression, à propos, tous les jeux) · Microsoft en vert · correctif langue de la boîte'],
      ['1.4', 'Nom Pixelthèque (cliquable : retour au tableau de bord) · wishlists regroupées par console avec catégories par console, formulaire complet et bouton + · commandes en cartes / vitrine / tranches · consoles collector · jaquettes plus grandes avec retour au jeu · bouton d\'agrandissement · collector = une seule case · exemplaires boîte / loose ne sont plus des doublons'],
      ['1.3', 'Nouveau logo · champs Édition et Langue de la boîte · éditions différentes = pas de doublon, et chacune compte dans la complétion par licence · « Boîte seule » (non comptée dans tes jeux) · cartouches 2 en 1 avec la liste des jeux · choix de listes retirables (bouton −) · Notice en Oui / Non'],
      ['1.2', 'Exemplaires multiples avec états différents · fenêtre d\'ajout protégée contre les clics accidentels · tranches de taille uniforme · logos qui suivent le mode jour / nuit · Vitrine ouvre la fiche + bouton Agrandissement · statistiques réordonnables · formulaires harmonisés'],
      ['1.1', 'Tranches réelles des jeux · éditions (Choix des joueurs, Platinum…) détectées comme doublons avec fusion · jeux liés (version Switch 2 débloquée par la cartouche Switch 1) · logos Monochrome pour toutes les consoles · tri par date de sortie · colonne des cases resserrée · couleur Nintendo uniforme'],
      ['1.0', 'Annuler une suppression ou une opération groupée · vérification de la dernière version à chaque ouverture · page À propos · vue « Tous les jeux » · complétion par licence · modification en lot · historique des prix · partage d\'une seule wishlist'],
      ['0.9', 'Vue Tranches · wishlists modifiables avec Vitrine · compléter les titres · alerte doublons · frise déplaçable · bandeau « version plus récente » · version précédente dans le cloud · Brocante pour les amis · filtres en liste · Paramètres repliables'],
      ['0.8', 'Stockage IndexedDB (plus de limite de 5 Mo) · rappel d\'envoi · lien de partage en lecture seule · version publique sans données'],
      ['0.7', 'Jeux dématérialisés et onglets · Game-Key Card · ordre des consoles · logos agrandis'],
      ['0.6', 'Mode clair · fiche vitrine · Brocante · accès depuis le téléphone · jaquettes adaptatives'],
      ['0.5', 'Statistiques · impression · « Acheté ! » depuis la wishlist · filtres enregistrés · import de prix · sauvegarde automatique'],
      ['0.1 – 0.4', 'Tableau de bord, consoles, jeux, wishlists, commandes, recherche, thème sombre'],
    ];
    return '<h2 class="page"><span class="nic big">' + NAVIC.info + '</span> À propos</h2>' +
      '<div class="card aboutcard"><div class="aboutv"><b>Pixelthèque</b><span class="pill e-parfait">version ' + esc(APP_VERSION) + '</span></div>' +
      '<p class="muted" style="margin:6px 0 0">Application personnelle pour gérer une collection de jeux vidéo.</p></div>' +
      '<div class="card"><h3>Nouveautés</h3>' + log.map((x) => '<div class="chlog"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></div>').join('') + '</div>' +
      '<div class="card"><h3>Petit guide</h3>' +
      g('Ajouter un jeu', '<p class="muted">« Nouveau jeu » en haut à droite, ou « Ajouter un jeu » dans une console. Coche « Dématérialisé » pour un jeu sans support physique. Les 92 jeux sans titre se complètent vite dans « Compléter les titres » (menu de gauche).</p>') +
      g('Synchroniser ordinateur et téléphone', '<p class="muted">Paramètres → Synchronisation : colle ton jeton GitHub une fois. Après une séance de saisie sur l\'ordinateur, clique sur « Envoyer ». Sur le téléphone, ouvre l\'appli : si le cloud est plus récent, un bandeau te propose de « Récupérer ». Saisis plutôt sur un seul appareil à la fois pour éviter d\'écraser tes ajouts.</p>') +
      g('Partager avec des amis', '<p class="muted">Paramètres → « Partager avec mes amis » crée un lien en lecture seule (sans prix d\'achat, numéros de série ni commandes). Sur une page de wishlist, « Partager cette liste » crée un lien qui ne montre que cette liste. Le lien se coupe en un clic.</p>') +
      g('Sauvegarder et annuler', '<p class="muted">Fais de temps en temps « Exporter tout (JSON) » : c\'est ta sauvegarde indépendante. Après une suppression, le bouton « Annuler » reste à l\'écran quelques secondes (ou Ctrl + Z) et la vue d\'ensemble garde l\'annulation de la dernière action. Le cloud garde aussi la version précédente.</p>') +
      g('Installer sur le téléphone', '<p class="muted">Ouvre l\'adresse du site dans le navigateur, puis « Ajouter à l\'écran d\'accueil ». L\'appli fonctionne ensuite comme une application, même avec un réseau faible.</p>') +
      g('Mises à jour de l\'application', '<p class="muted">Le site vérifie sa dernière version à chaque ouverture. Quand une nouvelle version est prête, une bannière « Nouvelle version disponible » apparaît : clique sur « Actualiser ». Tes données ne sont jamais touchées par une mise à jour.</p>') +
      '</div>';
  }

  /* ---------- 9j. Frise déplaçable, Paramètres repliables, compléter les titres, doublons ---------- */
  function initMarquee() {
    const m = $('.marquee'); if (!m) return;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hover = false, touching = false, drag = null, moved = 0, acc = 0, last = performance.now(), tm = 0;
    m.scrollLeft = 1;
    m.addEventListener('dragstart', (e) => e.preventDefault()); /* sinon le navigateur « attrape » le lien au lieu de faire glisser la frise */
    const links = m.querySelectorAll('a'), n2 = links.length / 2;
    const half = () => (n2 >= 1 ? links[n2].offsetLeft - links[0].offsetLeft : 0); /* largeur exacte d'un tour */
    let ready = false;
    const tick = (t) => {
      if (!m.isConnected) return;
      if (!ready) { ready = [...m.querySelectorAll('img')].every((i) => i.complete); if (!ready) { requestAnimationFrame(tick); return; } }
      const dt = Math.min(60, t - last); last = t;
      if (!reduce && !hover && !touching && !drag) { acc += dt * 0.04; if (acc >= 1) { const n = Math.floor(acc); m.scrollLeft += n; acc -= n; } }
      const h = half(); if (h > 10) { if (m.scrollLeft >= h) m.scrollLeft -= h; else if (m.scrollLeft <= 0) m.scrollLeft += h - 1; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    m.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
    m.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hover = false; });
    m.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button !== 0) return;
        drag = { x: e.clientX, sl: m.scrollLeft }; moved = 0; m.classList.add('dragging');
        const mv = (ev) => { moved = Math.max(moved, Math.abs(ev.clientX - drag.x)); m.scrollLeft = drag.sl - (ev.clientX - drag.x); };
        const up = () => { drag = null; m.classList.remove('dragging'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      } else { touching = true; clearTimeout(tm); }
    });
    const rel = (e) => { if (e.pointerType !== 'mouse') { clearTimeout(tm); tm = setTimeout(() => { touching = false; }, 1800); } };
    m.addEventListener('pointerup', rel); m.addEventListener('pointercancel', rel);
    m.addEventListener('touchend', () => { clearTimeout(tm); tm = setTimeout(() => { touching = false; }, 1800); }, { passive: true });
    m.addEventListener('click', (e) => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
  }
  /* Paramètres : chaque carte devient un menu qui se déplie (l'état est mémorisé) */
  function foldSettings() {
    document.querySelectorAll('#app > .card').forEach((card) => {
      const h3 = card.querySelector(':scope > h3'); if (!h3) return;
      const id = h3.textContent.trim(), d = document.createElement('details'), sm = document.createElement('summary'), body = document.createElement('div');
      d.className = 'card fold'; d.dataset.fold = id; if (S.fold[id]) d.open = true;
      sm.appendChild(h3); body.className = 'foldbody';
      while (card.firstChild) body.appendChild(card.firstChild);
      d.appendChild(sm); d.appendChild(body); card.replaceWith(d);
    });
  }
  document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.dataset && d.dataset.fold) S.fold[d.dataset.fold] = d.open; }, true);

  function titlesView() {
    const groups = [];
    DB.consoles.forEach((c) => { const l = c.games.filter((g) => !g.nom); if (l.length) groups.push({ c, l }); });
    const total = groups.reduce((n, x) => n + x.l.length, 0);
    let h = '<h2 class="page">Compléter les titres</h2><p class="sub"><b id="tleft">' + total + '</b> jeux sans titre. Tape le titre puis <b>Entrée</b> : on passe au suivant. Laisse vide pour passer.</p>';
    if (!total) return h + '<div class="card">🎉 Tous tes jeux ont un titre.</div>';
    const names = [...new Set([].concat(...DB.consoles.map((c) => c.games.map((g) => g.nom))).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 500);
    h += '<datalist id="titleList">' + names.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>';
    groups.forEach(({ c, l }) => {
      h += '<h3 class="thead">' + logoHtml(c) + '<span>' + esc(c.nom) + ' <small class="muted">(' + l.length + ')</small></span></h3><div class="tlist">';
      l.forEach((g) => {
        const clue = [g.licence, g.anneeSortie, g.achat, (g.notes || '').slice(0, 60)].filter(Boolean).join(' · ');
        h += '<div class="trow" data-c="' + c.id + '" data-id="' + g.id + '">' + cover(g, 'sm') + '<div class="tinfo"><div class="row">' + (g.version ? '<span class="pill">' + esc(g.version) + '</span>' : '') + (g.qualite ? pill(g.qualite) : '') + '</div>' +
          (clue ? '<div class="muted">' + esc(clue) + '</div>' : '') + '</div><input class="tinput" type="text" list="titleList" placeholder="Titre du jeu…" autocomplete="off"><span class="tok">✓</span></div>';
      });
      h += '</div>';
    });
    return h;
  }
  /* Éditions « de rééditions » : même jeu, autre boîte (Choix des joueurs, Platinum, Essentials…) */
  const EDITIONS = [[/choix des joueurs/g, 'Choix des joueurs'], [/players? ?choice/g, 'Player\'s Choice'], [/platinum/g, 'Platinum'], [/essentials?/g, 'Essentials'], [/greatest hits/g, 'Greatest Hits'], [/nintendo selects/g, 'Nintendo Selects'], [/les incontournables/g, 'Les Incontournables'], [/game of the year|goty/g, 'Game of the Year'], [/\bedition\b/g, '']];
  function editionInfo(g) {
    let t = plain((g.nom || '') + ' ' + (g.version || '')).replace(/['’]/g, ''), lab = [];
    EDITIONS.forEach((e) => { const had = e[0].test(t); e[0].lastIndex = 0; if (had) { if (e[1]) lab.push(e[1]); t = t.replace(e[0], ' '); } });
    const sp = !!g.special || /collector/i.test(g.typeEdition || '');
    return { key: t.replace(/[^a-z0-9]+/g, ''), sp, label: g.typeEdition || lab.join(' + ') || (sp ? 'Collector' : 'Standard') };
  }
  const sameEd = (a, b) => { const x = editionInfo(a), y = editionInfo(b); return x.key === y.key && plain(x.label) === plain(y.label) && x.sp === y.sp; };
  const isBoxed = (g) => !(g.boite === 'Non') && !g.boiteSeule;
  /* Jeux contenus dans une cartouche multi-jeux : une ligne = « Titre » ou « Titre | Licence » */
  const compilItems = (g) => String(g.contenu || '').split(/\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const [t, li] = l.split('|').map((x) => x.trim()); return { t, l: li || g.licence || '' }; });
  const hasLic = (g, L) => g.licence === L || compilItems(g).some((it) => it.l === L);
  function dupGroups() {
    const out = [];
    DB.consoles.forEach((c) => {
      const m = {};
      c.games.forEach((g) => { if (!g.nom) return; if (g.boiteSeule) return; const e = editionInfo(g), k = e.key + '|' + plain(e.label) + '|' + (e.sp ? 's' : 'n') + '|' + (isDemat(g) ? 'd' : (isBoxed(g) ? 'pb' : 'pl')) + '|' + plain(g.exemplaire || ''); (m[k] = m[k] || []).push({ g, label: e.label, ex: plain(g.nom + '|' + (g.version || '')).replace(/[^a-z0-9|]+/g, '') }); });
      Object.keys(m).forEach((k) => { if (m[k].length > 1) { const l = m[k].map((x) => x.g), labels = m[k].map((x) => x.label); out.push({ c, l, labels, same: m[k].every((x) => x.ex === m[k][0].ex) }); } });
    });
    return out;
  }

  /* ---------- 11. Recherche globale ---------- */
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q) { router(); return; }
    const hit = (o) => JSON.stringify(o, (k, v) => (k === 'image' || k === 'imageEdition' || k === 'tranche' ? undefined : v)).toLowerCase().includes(q);
    let h = '<h2 class="page">Résultats pour « ' + esc(q) + ' »</h2>', n = 0;
    DB.consoles.forEach((c) => {
      const r = c.games.filter(hit);
      if (!r.length) return; n += r.length;
      h += '<div class="card"><h3>' + esc(c.nom) + ' (' + r.length + ')</h3>' + r.map((g) => '<div class="hit"><a href="#/console/' + c.id + '" data-act="view-game" data-c="' + c.id + '" data-id="' + g.id + '">' + esc(g.nom || 'Titre à renseigner') + '</a>' + gameIcons(g) + ' <span class="muted">· ' + esc(g.licence) + ' · ' + esc(g.achat) + ' · ' + esc((g.notes || '').slice(0, 60)) + '</span></div>').join('') + '</div>';
    });
    Object.keys(DB.wishlists).forEach((k) => {
      const r = DB.wishlists[k].filter(hit);
      if (!r.length) return; n += r.length;
      h += '<div class="card"><h3>Wishlist ' + esc(wishName(k)) + ' (' + r.length + ')</h3>' + r.map((w) => '<div class="hit">' + esc(w.nom || 'Jeu à identifier') + ' <span class="muted">· ' + esc(w.description) + ' · ' + esc(w.prix) + '</span></div>').join('') + '</div>';
    });
    const o = DB.commandes.filter(hit);
    if (o.length) { n += o.length; h += '<div class="card"><h3>Commandes (' + o.length + ')</h3>' + o.map((x) => '<div class="hit">' + esc(x.nom || 'Collector') + ' <span class="muted">· ' + esc(x.site) + ' · ' + esc(x.date) + '</span></div>').join('') + '</div>'; }
    if (!n) h += '<div class="card">Aucun résultat.</div>';
    $('#app').innerHTML = h;
  }

  /* ---------- 12. Import / export ---------- */
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function exportCsv(id) {
    const c = consoleById(id);
    const cols = ['nom', 'licence', 'support', 'boite', 'notice', 'qualite', 'quantite', 'prixEstime', 'achat', 'version', 'anneeSortie', 'anneeAchat', 'notes', 'special', 'editionNote', 'platine', 'gamekey', 'test', 'desc100', 'typeEdition', 'langueBoite', 'boiteSeule', 'contenu'];
    const q = (v) => '"' + String(v == null ? '' : v === true ? 'Oui' : v).replace(/"/g, '""') + '"';
    download('collection-' + c.id + '.csv', '﻿' + [cols.join(';')].concat(c.games.map((g) => cols.map((k) => q(g[k])).join(';'))).join('\n'), 'text/csv;charset=utf-8');
  }

  /* ---------- 13. Événements ---------- */
  function refresh() { const v = route()[0]; if (v === 'console') { $('#app').innerHTML = consoleView(consoleById(route()[1])); paintConsole(); } else if (v === 'all') paintAll(); else router(); }
  const delConfirm = (msg, fn) => { if (confirm(msg)) { snap(msg.replace(/\s*\?$/, '')); fn(); save(); closeModal(); renderNav(); refresh(); toast('Supprimé', true); } };

  document.addEventListener('click', (e) => {
    if (e.target.closest('.chk')) return;
    const t = e.target.closest('[data-act]'); if (!t) return;
    const d = t.dataset;
    if (READONLY && ['mode', 'sort', 'zoom', 'zoomback', 'view-game', 'vswap', 'open-vitrine', 'tab', 'wmode', 'omode', 'view-order', 'view-wish', 'preset', 'all-tab', 'all-lic', 'all-more'].indexOf(d.act) < 0) { e.preventDefault(); return; }
    if (t.tagName === 'A' && (d.act === 'view-game' || d.act === 'view-wish')) e.preventDefault();
    switch (d.act) {
      case 'mode': S.mode = d.m; refresh(); break;
      case 'sort': { const id = route()[1], s = S.sort[id]; S.sort[id] = !s || s.key !== d.k ? { key: d.k, dir: 1 } : (s.dir === 1 ? { key: d.k, dir: -1 } : null); if (!S.sort[id]) delete S.sort[id]; paintConsole(); break; }
      case 'zoom': showModal('', '<img class="zoomimg" data-act="zoomback" title="Touche l\'image pour revenir" src="' + esc(d.src) + '" alt="">', true, null, true); break;
      case 'zoomback': if (LAST_VIEW) showModal(LAST_VIEW.title, LAST_VIEW.html, LAST_VIEW.wide, LAST_VIEW.expandHref); else closeModal(); break;
      case 'add-game': editGame(d.id, null, tabOf(consoleById(d.id)) === 'demat' ? { demat: true } : null); break;
      case 'edit-game': editGame(d.c, d.id); break;
      case 'view-game': viewGame(d.c, d.id); break;
      case 'del-game': delConfirm('Supprimer ce jeu ?', () => { const c = consoleById(d.c); c.games = c.games.filter((g) => g.id !== d.id); }); break;
      case 'add-machine': editMachine(d.c, null); break;
      case 'edit-machine': editMachine(d.c, d.id); break;
      case 'view-machine': viewMachine(d.c, d.id); break;
      case 'del-machine': delConfirm('Supprimer cette console du matériel ?', () => { const c = consoleById(d.c); c.machines = c.machines.filter((m) => m.id !== d.id); }); break;
      case 'add-wish': editWish(d.k, null); break;
      case 'band-add': { const its = bandItems(d.k, d.b); editWish(d.k, null, its.length ? its[0].groupeLabel || '' : ''); break; }
      case 'band-rename': bandRename(d.k, d.b); break;
      case 'band-cats': bandCats(d.k, d.b); break;
      case 'cat-add': BANDCAT && BANDCAT.add(); break;
      case 'cat-ren': BANDCAT && BANDCAT.ren(d.c); break;
      case 'cat-del': BANDCAT && BANDCAT.del(d.c); break;
      case 'cat-close': BANDCAT && BANDCAT.close(); break;
      case 'edit-wish': editWish(d.k, d.id); break;
      case 'view-wish': { const w = DB.wishlists[d.k].find((x) => x.id === d.id); viewItem(w.nom ? esc(w.nom) : 'Jeu à identifier', [w.groupeLabel, w.cat].filter(Boolean).join(' · '), w, [['Édition collector', w.collector], ['Détail de l\'édition', w.editionNote], ['Licence', w.licence], ['Sortie', w.date], ['Version', w.version], ['Édition', w.typeEdition], ['Langue de la boîte', w.langueBoite], ['Description', w.description], ['Estimation', w.prix], ['Quantité', w.quantite]], 'edit-wish', 'del-wish', ' data-k="' + d.k + '"', 'buy-wish'); break; }
      case 'del-wish': delConfirm('Supprimer cette ligne ?', () => { DB.wishlists[d.k] = DB.wishlists[d.k].filter((w) => w.id !== d.id); }); break;
      case 'add-order': editOrder(null); break;
      case 'edit-order': editOrder(d.id); break;
      case 'view-order': { const o = DB.commandes.find((x) => x.id === d.id); viewItem(o.nom ? esc(o.nom) : 'Article à identifier', o.site + ' · ' + o.statut, o, [['Collector', o.collector], ['Sortie', o.date], ['Quantité', o.quantite], ['Prix', o.prix], ['Prélèvement', o.prelevement], ['Livraison', o.livraison]], 'edit-order', 'del-order', '', 'buy-order'); break; }
      case 'del-order': delConfirm('Supprimer cette commande ?', () => { DB.commandes = DB.commandes.filter((o) => o.id !== d.id); }); break;
      case 'export-json': DB.lastBackup = Date.now(); save(); download('collection-fazerbleu-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(DB, null, 1)); toast('Sauvegarde téléchargée'); if (['dashboard', 'settings', ''].indexOf(route()[0]) >= 0) router(); break;
      case 'export-csv': exportCsv(d.id); break;
      case 'del-legacy': try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ } router(); toast('Ancienne copie supprimée'); break;
      case 'reset': if (confirm('Effacer toutes tes modifications et revenir aux données de départ ?')) { snap('Retour aux données de départ'); try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ } DB = clone(INITIAL_DATA); normalize(DB); lastSer = null; save(); router(); toast('Données réinitialisées', true); } break;
      case 'undo': undo(); break;
      case 'stat-edit': S.statsEdit = !S.statsEdit; { const y = window.scrollY; router(); window.scrollTo(0, y); } break;
      case 'stat-reset': delete DB.statsOrder; delete DB.statsHidden; save(); { const y = window.scrollY; router(); window.scrollTo(0, y); } break;
      case 'stat-hide': { const h = (DB.statsHidden || []).slice(), i = h.indexOf(d.id); if (i >= 0) h.splice(i, 1); else h.push(d.id); DB.statsHidden = h; save(); const y = window.scrollY; router(); window.scrollTo(0, y); break; }
      case 'stat-up': case 'stat-down': {
        const ids = [...document.querySelectorAll('[data-sid]')].map((x) => x.dataset.sid), i = ids.indexOf(d.id), j = d.act === 'stat-up' ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= ids.length) break;
        [ids[i], ids[j]] = [ids[j], ids[i]]; DB.statsOrder = ids; save(); const y = window.scrollY; router(); window.scrollTo(0, y); break;
      }
      case 'merge-dup': { const c = consoleById(d.c), gs = d.ids.split(',').map((i) => c && c.games.find((x) => x.id === i)).filter(Boolean); if (gs.length < 2) break; snap('Fusion de ' + gs.length + ' lignes « ' + (gs[0].nom || '') + ' »'); gs[0].quantite = gs.reduce((a, x) => a + (Number(x.quantite) || 1), 0); gs.slice(1).forEach((x) => c.games.splice(c.games.indexOf(x), 1)); save(); renderNav(); router(); toast('Lignes fusionnées', true); break; }
      case 'all-tab': S.all.tab = d.t; renderAll(); break;
      case 'lic-goal': {
        const l = d.l, G = (DB.licGoals || {})[l] || {};
        openForm('Objectif – ' + l, [{ k: 'total', label: 'Nombre de jeux dans la série (ex. 31)', type: 'number' }, { k: 'missing', label: 'Liste des titres de la série (un par ligne, facultatif) : ceux que tu n\'as pas encore s\'affichent dans « Il manque »', type: 'textarea', wide: true }, { k: 'logo', label: 'Logo de la licence (facultatif)', type: 'image', wide: true }],
          { total: G.total || '', missing: (G.missing || []).join('\n'), logo: G.logo || '' }, (v) => {
            DB.licGoals = DB.licGoals || {};
            const t = Number(v.total) || 0, list = String(v.missing || '').split('\n').map((x) => x.trim()).filter(Boolean);
            if (!t && !list.length && !v.logo) delete DB.licGoals[l]; else DB.licGoals[l] = { total: t || (list.length || 0), missing: list, logo: v.logo || '' };
            save(); closeModal(); renderAll();
          });
        break;
      }
      case 'box-open': boxOverlay().bx.show(); break;
      case 'all-mode': S.allMode = d.m; renderAll(); break;
      case 'all-lic': S.all = Object.assign({}, S.all, { q: '', cons: '', statut: '', flag: '', licence: d.l, tab: 'jeux' }); S.allLimit = 200; renderAll(); break;
      case 'all-more': S.allLimit += 300; paintAll(); break;
      case 'bulk-clear': S.sel = new Set(); { const v = route()[0]; if (v === 'all') paintAll(); else paintConsole(); } break;
      case 'bulk-apply': bulkApply(); break;
      case 'bulk-del': bulkDelete(); break;
      case 'hist-on': DB.histOn = true; DB.histStart = Date.now(); save(); router(); toast('Historique activé : les prochains changements de prix seront gardés'); break;
      case 'hist-off': DB.histOn = false; save(); router(); toast('Historique mis en pause'); break;
      case 'hist-clear': if (confirm('Effacer tout l\'historique des prix ?')) { snap('Effacement de l\'historique des prix'); DB.consoles.forEach((c) => c.games.forEach((g) => { delete g.hist; })); DB.valHist = []; save(); router(); toast('Historique effacé', true); } break;
      case 'wshare': wishShareDialog(d.k); break;
      case 'wshare-pub': wishSharePublish(d.k); break;
      case 'wshare-copy': { const u = wishShareUrl(d.k); if (u) { const i = $('#wsLink'); const done = () => toast('Lien copié'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, () => { i.select(); document.execCommand('copy'); done(); }); else { i.select(); document.execCommand('copy'); done(); } } break; }
      case 'wshare-stop': wishShareStop(d.k); break;
      case 'buy-wish': buyItem('wish', d.k, d.id); break;
      case 'buy-order': buyItem('order', null, d.id); break;
      case 'preset': {
        const p = d.pid ? (DB.presets.find((x) => x.id === d.pid) || {}).f : BUILTIN_PRESETS[Number(d.i)];
        S.filters[route()[1]] = Object.assign({ q: '', statut: '', licence: '', flag: '' }, p || {}); refresh(); break;
      }
      case 'save-preset': {
        const F = S.filters[route()[1]];
        openForm('Enregistrer ce filtre', [{ k: 'nom', label: 'Nom du filtre (ex. Mes loose à compléter)', wide: true }], {}, (v) => {
          if (!v.nom) return;
          DB.presets.push({ id: uid(), nom: v.nom, f: { q: F.q, statut: F.statut, licence: F.licence, flag: F.flag } }); save(); refresh(); toast('Filtre enregistré');
        }); break;
      }
      case 'del-preset': DB.presets = DB.presets.filter((x) => x.id !== d.pid); save(); refresh(); break;
      case 'pwhat': S.print.what = d.m; router(); break;
      case 'pcompact': S.print.compact = d.m === '1'; router(); break;
      case 'print': window.print(); break;
      case 'optimize': optimizeImages(); break;
      case 'fresh': if (confirm('Marquer toutes les estimations comme mises à jour aujourd\'hui ?')) { DB.consoles.forEach((c) => c.games.forEach((g) => { if (g.prixEstime != null) g.prixDate = Date.now(); })); save(); router(); toast('Estimations marquées à jour'); } break;
      case 'open-vitrine': closeModal(); break;
      case 'add-copy': {
        const c = consoleById(d.c), src = c && c.games.find((x) => x.id === d.id); if (!src) break;
        const pre = {}; ['nom', 'licence', 'version', 'anneeSortie', 'prixEstime', 'support', 'boite', 'notice', 'qualite', 'special', 'editionNote', 'imageEdition', 'imagesEdition', 'image', 'tranche', 'gamekey', 'lien', 'typeEdition', 'langueBoite'].forEach((k) => { if (src[k] != null && src[k] !== '') pre[k] = src[k]; });
        const n = (c.games.filter((x) => sameEd(x, src)).length || 1) + 1;
        pre.quantite = 1; pre.exemplaire = 'Exemplaire ' + n; pre.demat = isDemat(src);
        closeModal(); editGame(d.c, null, pre, () => { if (!src.exemplaire) { src.exemplaire = 'Exemplaire 1'; save(); refresh(); } });
        break;
      }
      case 'vswap': { const m = $('#vmain'); if (m) { m.src = d.src; m.dataset.src = d.src; } document.querySelectorAll('.vthumbs button').forEach((b) => b.classList.toggle('on', b === t)); break; }
      case 'sync-push': cloudPush(); break;
      case 'auto-cloud': { const on = !sync().auto; setSync({ auto: on }); toast(on ? 'Envoi automatique activé : le cloud suit tes modifications' : 'Envoi automatique désactivé'); if (on) autoPush(); updateTop(); if (POP.open) paintPop(); break; }
      case 'share-publish': sharePublish(); break;
      case 'share-copy': shareCopyLink(); break;
      case 'share-stop': shareStop(); break;
      case 'sync-pull': cloudPull(); break;
      case 'tab': S.tab[route()[1]] = d.t; refresh(); break;
      case 'order-mode': if (d.m === 'manuel') DB.consoles = orderedConsoles(); DB.orderMode = d.m; save(); renderNav(); router(); break;
      case 'move-brand': moveBrand(d.b, Number(d.d)); break;
      case 'move-console': moveConsole(d.c, Number(d.d)); break;
      case 'logostyle': DB.logoStyle = d.m; save(); renderNav(); router(); break;
      case 'wmode': S.wishMode = d.m; refresh(); break;
      case 'omode': S.orderMode = d.m; router(); break;
      case 'new-wishlist':
        openForm('Nouvelle wishlist', [{ k: 'nom', label: 'Nom de la wishlist (ex. Mario, PS5, Cadeaux…)', wide: true }], {}, (v) => {
          const nom = (v.nom || '').trim(); if (!nom) return;
          const k = 'w' + uid(); DB.wishlists[k] = []; DB.wishNames[k] = nom; save(); renderNav(); location.hash = '#/wish/' + k; toast('Wishlist créée');
        }); break;
      case 'rename-wishlist':
        openForm('Renommer la wishlist', [{ k: 'nom', label: 'Nom', wide: true }], { nom: wishName(d.k) }, (v) => {
          const nom = (v.nom || '').trim(); if (!nom) return; DB.wishNames[d.k] = nom; save(); renderNav(); router();
        }); break;
      case 'del-wishlist': {
        const n = (DB.wishlists[d.k] || []).length;
        if (confirm('Supprimer la wishlist « ' + wishName(d.k) + ' »' + (n ? ' et ses ' + n + ' jeux' : '') + ' ?')) { snap('Suppression de la wishlist ' + wishName(d.k)); delete DB.wishlists[d.k]; delete DB.wishNames[d.k]; save(); location.hash = '#/dashboard'; renderNav(); toast('Wishlist supprimée', true); }
        break;
      }
      case 'cloudbar-pull': { const b = document.getElementById('cloudbar'); if (b) b.remove(); cloudPull(); break; }
      case 'cloudbar-later': { const b = document.getElementById('cloudbar'); if (b) b.remove(); break; }
      case 'restore-prev': cloudRestorePrev(); break;
      case 'new-console': editConsole(null); break;
      case 'edit-console': editConsole(d.c); break;
      case 'del-console': delConfirm('Supprimer cette console et tous ses jeux ?', () => { DB.consoles = DB.consoles.filter((c) => c.id !== d.c); location.hash = '#/dashboard'; }); break;
      case 'new-game': {
        if (!DB.consoles.length) { toast('Crée d\'abord une console'); break; }
        openForm('Nouveau jeu', [{ k: 'cid', label: 'Plateforme', type: 'select', opts: DB.consoles.map((c) => c.id), names: DB.consoles.map((c) => c.nom) }],
          { cid: route()[0] === 'console' ? route()[1] : DB.consoles[0].id }, (v) => editGame(v.cid, null));
        break;
      }
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'globalSearch') return search(t.value);
    if (t.dataset && t.dataset.f) { S.filters[route()[1]][t.dataset.f] = t.value; paintConsole(); }
    if (t.dataset && t.dataset.fa && t.tagName === 'INPUT') { S.all[t.dataset.fa] = t.value; S.allLimit = 200; paintAll(); }
    if (t.id === 'wishQ') paintWish();
    if (t.id === 'orderQ') paintOrders();
    if (t.id === 'checkQ') paintCheck();
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.f) { S.filters[route()[1]][t.dataset.f] = t.value; paintConsole(); }
    if (t.dataset && t.dataset.fa && t.tagName === 'SELECT') { S.all[t.dataset.fa] = t.value; S.allLimit = 200; paintAll(); }
    if (t.dataset && t.dataset.sel) { if (t.checked) S.sel.add(t.dataset.sel); else S.sel.delete(t.dataset.sel); paintBulk(); }
    if (t.dataset && t.dataset.selall !== undefined) { S.curKeys.forEach((k) => { if (t.checked) S.sel.add(k); else S.sel.delete(k); }); const v = route()[0]; if (v === 'all') paintAll(); else paintConsole(); }
    if (t.id === 'sortSel') { const id = route()[1]; if (t.value) { const [k, d] = t.value.split(':'); S.sort[id] = { key: k, dir: Number(d) }; } else delete S.sort[id]; paintConsole(); }
    if (t.id === 'bkField') { S.bulkField = t.value; paintBulk(); }
    if (t.id === 'presetSel' && t.value) {
      const v = t.value, p = v[0] === 'b' ? BUILTIN_PRESETS[Number(v.slice(1))] : (DB.presets.find((x) => x.id === v.slice(1)) || {}).f;
      S.filters[route()[1]] = Object.assign({ q: '', statut: '', licence: '', flag: '' }, p || {}); refresh();
    }
    if (t.classList && t.classList.contains('tinput')) {
      const row = t.closest('.trow'), c = row && consoleById(row.dataset.c), g = c && c.games.find((x) => x.id === row.dataset.id);
      if (g) { g.nom = t.value.trim(); save(); renderNav(); row.classList.toggle('done', !!g.nom); const el = $('#tleft'); if (el) el.textContent = document.querySelectorAll('.trow:not(.done)').length; }
    }
    if (t.id === 'wishPrio' || t.id === 'wishCol') paintWish();
    if (t.id === 'priceFile' && t.files[0]) readPriceFile(t.files[0]);
    if (t.id === 'importFile' && t.files[0] && !READONLY) {
      const r = new FileReader();
      r.onload = () => {
        try { const d = JSON.parse(r.result); if (!d.consoles || !d.wishlists) throw 0; snap('Import d\'un fichier'); DB = migrate(d); normalize(DB); save(); renderNav(); router(); toast('Import réussi', true); }
        catch (err) { toast('Fichier invalide'); }
      };
      r.readAsText(t.files[0]);
    }
  });
  $('#modalClose').onclick = () => softClose(false);
  $('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') softClose(true); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') softClose(false);
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && UNDO && !READONLY && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); undo(); }
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('tinput')) {
      e.preventDefault();
      const all = [...document.querySelectorAll('.tinput')], i = all.indexOf(e.target); e.target.blur();
      const nxt = all.slice(i + 1).find((x) => !x.closest('.trow').classList.contains('done')) || all[i + 1];
      if (nxt) { nxt.focus(); nxt.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
    if (route()[0] === 'game' && $('#modal').classList.contains('hidden') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const l = document.querySelector('.vnav a[title^="' + (e.key === 'ArrowLeft' ? 'Précédent' : 'Suivant') + '"]'); if (l) location.hash = l.getAttribute('href');
    }
  });
  /* Thème clair / sombre */
  const themeBtn = $('#themeBtn');
  const paintTheme = () => { themeBtn.textContent = document.documentElement.getAttribute('data-theme') === 'light' ? '🌙' : '☀️'; themeBtn.title = document.documentElement.getAttribute('data-theme') === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair'; };
  themeBtn.onclick = () => { const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('fazerbleu-theme', t); } catch (e) { /* ignore */ } paintTheme(); };
  paintTheme();
  new MutationObserver(() => { adaptAll(); if (HIDE_PRICE) stripPriceCols(); }).observe($('#app'), { childList: true, subtree: true });
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { /* nouvelle version du site prête */
      if (!had || document.getElementById('updbar')) return;
      document.body.insertAdjacentHTML('beforeend', '<div id="updbar" class="updbar">✨ Nouvelle version disponible <button class="btn small primary" id="updBtn">Actualiser</button></div>');
      $('#updBtn').onclick = () => location.reload();
    });
  }
  /* ---------- 9m. Cloche d'alertes, sauvegarde et cloud dans la barre du haut ---------- */
  function alertsList() {
    if (READONLY) return [];
    const out = [];
    const missing = DB.consoles.reduce((n, c) => n + c.games.filter((g) => !g.nom).length, 0);
    if (missing) out.push({ ic: '✏️', t: '<b>' + missing + ' jeu' + (missing > 1 ? 'x' : '') + '</b> sans titre', btn: '<a class="btn small primary" href="#/titles">Compléter</a>' });
    const loans = []; DB.consoles.forEach((c) => c.games.forEach((g) => { if (g.pretQui) loans.push({ c, g }); }));
    if (loans.length) out.push({ ic: '🤝', t: '<b>' + loans.length + ' jeu' + (loans.length > 1 ? 'x prêtés' : ' prêté') + '</b>', more: loans.map(({ c, g }) => '<li><a href="#/game/' + c.id + '/' + g.id + '">' + esc(g.nom || 'Sans titre') + '</a> · ' + esc(g.pretQui) + (g.pretDepuis ? ' · depuis le ' + fdate(new Date(g.pretDepuis).getTime()) + ' (' + Math.max(0, Math.floor((Date.now() - new Date(g.pretDepuis).getTime()) / 86400000)) + ' j)' : '') + '</li>').join('') });
    const dg = dupGroups();
    if (dg.length) out.push({ ic: '🔁', t: '<b>' + dg.length + ' doublon' + (dg.length > 1 ? 's' : '') + ' possible' + (dg.length > 1 ? 's' : '') + '</b>', more: dg.slice(0, 20).map(({ c, l, labels, same }) => '<li><a href="#/console/' + c.id + '">' + esc(c.nom) + '</a> · ' + esc(l[0].nom) + ' ×' + l.length + (same ? ' <button class="btn small" data-act="merge-dup" data-c="' + c.id + '" data-ids="' + l.map((x) => x.id).join(',') + '">Fusionner</button>' : ' <span class="muted">(éditions différentes)</span>') + '</li>').join('') });
    const bd = DB.lastBackup ? Math.floor((Date.now() - DB.lastBackup) / 86400000) : null;
    if (bd === null || bd > 7) out.push({ ic: '💾', t: 'Dernière sauvegarde : <b>' + ago(DB.lastBackup) + '</b>', btn: '<button class="btn small primary" data-act="export-json">Sauvegarder</button>' });
    if (unsent()) out.push({ ic: '☁️', t: '<b>Modifications non envoyées</b> vers le cloud', btn: '<button class="btn small primary" data-act="sync-push">Envoyer</button>' });
    const up = usage() / QUOTA * 100;
    if (up > 75) out.push({ ic: '🗄️', t: 'Stockage du navigateur utilisé à <b>' + Math.round(up) + ' %</b>', btn: '<a class="btn small" href="#/settings">Optimiser</a>' });
    return out;
  }
  function updateTop() {
    const bell = $('#bellBtn'); if (!bell) return;
    ['bellBtn', 'saveBtn', 'cloudBtn'].forEach((id) => { $('#' + id).style.display = READONLY || ONLY ? 'none' : ''; });
    if (READONLY || ONLY) return;
    const n = alertsList().length, bd = DB.lastBackup ? Math.floor((Date.now() - DB.lastBackup) / 86400000) : null;
    const b = $('#bellBadge'); b.textContent = n; b.classList.toggle('hidden', !n);
    $('#saveBtn').classList.toggle('warn', bd === null || bd > 7);
    $('#cloudBtn').classList.toggle('warn', unsent());
    if (POP.open === 'bell') paintPop();
  }
  const POP = { open: null };
  function paintPop() {
    const el = $('#pop'); if (!el) return;
    let h = '';
    if (POP.open === 'bell') {
      const l = alertsList();
      h = '<div class="pophead">🔔 Alertes</div>' + (l.length ? l.map((x) => '<div class="alrow"><span class="alic">' + x.ic + '</span><span class="altx">' + x.t + '</span>' + (x.btn || '') + (x.more ? '<details class="almore"><summary>Voir</summary><ul>' + x.more + '</ul></details>' : '') + '</div>').join('') : '<p class="muted" style="margin:10px 4px">Rien à signaler 🎉</p>');
    } else if (POP.open === 'cloud') {
      const sy = sync();
      h = '<div class="pophead">☁️ Cloud</div>' + (sy.token ? '<p class="muted" style="margin:6px 4px 10px">' + (unsent() ? '<b>Modifications non envoyées.</b> ' : '') + esc(syncInfo()) + ' <span id="syncMsg"></span></p><div class="popbtns"><button class="btn primary" data-act="sync-push">⬆ Envoyer vers le cloud</button><button class="btn" data-act="sync-pull">⟳ Récupérer depuis le cloud</button></div><label class="autoopt"><input type="checkbox" data-act="auto-cloud"' + (sy.auto ? ' checked' : '') + '> Envoyer automatiquement après mes modifications <small class="muted">(30 s après la dernière)</small></label>' : '<p class="muted" style="margin:6px 4px 10px">La synchronisation n\'est pas encore activée.</p><a class="btn primary" href="#/settings">Activer dans Général</a>');
    }
    el.innerHTML = h;
  }
  function togglePop(w) {
    let el = $('#pop');
    if (POP.open === w) { POP.open = null; if (el) el.remove(); return; }
    POP.open = w;
    if (!el) { el = document.createElement('div'); el.id = 'pop'; el.className = 'pop'; document.body.appendChild(el); }
    paintPop();
  }
  const closePop = () => { POP.open = null; const el = $('#pop'); if (el) el.remove(); };
  $('#bellBtn').onclick = (e) => { e.stopPropagation(); togglePop('bell'); };
  $('#cloudBtn').onclick = (e) => { e.stopPropagation(); togglePop('cloud'); };
  $('#saveBtn').onclick = () => { closePop(); document.querySelector('#saveBtn').classList.remove('warn'); DB.lastBackup = Date.now(); save(); download('collection-pixelheque-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(DB, null, 1)); toast('Sauvegarde téléchargée'); updateTop(); };
  document.addEventListener('click', (e) => { if (POP.open && !e.target.closest('#pop')) closePop(); else if (POP.open && e.target.closest('#pop [data-act],#pop a')) setTimeout(() => { if (POP.open) paintPop(); }, 400); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && POP.open) closePop(); });
  window.addEventListener('hashchange', closePop);
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  window.addEventListener('hashchange', router);

  boot();
})();
