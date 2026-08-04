(function () {
  'use strict';

  const FAV_KEY = 'diksyone_vilsen_favs_v1';
  const LEX_PAGE = 80;
  const entries = Array.isArray(window.ENTRIES) ? window.ENTRIES : [];

  // Alfabet IPN kreyòl ayisyen (menm lòd ak nan dokiman an)
  const KREYOL_ALPHABET = [
    'a', 'an', 'b', 'ch', 'd', 'e', 'è', 'en', 'f', 'g', 'h', 'i', 'j', 'k',
    'l', 'm', 'n', 'ng', 'o', 'ò', 'on', 'ou', 'oun', 'p', 'r', 's', 't', 'ui',
    'v', 'w', 'y', 'z',
  ];
  const KREYOL_GRAPHEMES = [...KREYOL_ALPHABET].sort((a, b) => b.length - a.length);

  const $ = (id) => document.getElementById(id);
  const panels = {
    daily: $('panel-daily'),
    lexicon: $('panel-lexicon'),
    search: $('panel-search'),
    favs: $('panel-favs'),
    detail: $('panel-detail'),
  };

  let currentDetail = null;
  let dailyEntry = null;
  let returnTab = 'daily';
  let lexLetter = 'a';
  let lexOffset = 0;
  let lexFiltered = [];

  function fold(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function nfcLower(s) {
    return String(s || '').normalize('NFC').toLowerCase();
  }

  /** Premye grafèm selon alfabet IPN (ch, ou, è, ò, …). */
  function firstGrapheme(lemma) {
    let s = nfcLower(lemma).replace(/^[^a-zèò]+/i, '');
    if (!s) return '#';
    // OCR: "c" san "h" → trete kòm ch
    if (s.startsWith('c') && !s.startsWith('ch')) s = 'ch' + s.slice(1);
    // OCR: "u" poukont li → ou
    if (s[0] === 'u' && !s.startsWith('ui') && !s.startsWith('ou')) {
      s = 'ou' + s.slice(1);
    }
    for (let i = 0; i < KREYOL_GRAPHEMES.length; i++) {
      const g = KREYOL_GRAPHEMES[i];
      if (s.startsWith(g)) return g;
    }
    const ch = s.charAt(0);
    return /[a-zèò]/.test(ch) ? ch : '#';
  }

  function alphabetIndex(g) {
    const i = KREYOL_ALPHABET.indexOf(g);
    return i >= 0 ? i : 999;
  }

  function haitianSortKey(lemma) {
    const s = nfcLower(lemma);
    const g = firstGrapheme(lemma);
    const rest = s.startsWith(g) ? s.slice(g.length) : fold(s);
    return `${String(alphabetIndex(g)).padStart(3, '0')}|${fold(rest)}|${fold(lemma)}`;
  }

  const entriesHaitian = entries
    .slice()
    .sort((a, b) => haitianSortKey(a.lemma).localeCompare(haitianSortKey(b.lemma)));

  function hashDate(iso) {
    let h = 2166136261;
    for (let i = 0; i < iso.length; i++) {
      h ^= iso.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function pickDaily() {
    if (!entries.length) return null;
    const idx = hashDate(todayIso()) % entries.length;
    return entries[idx];
  }

  function pickOther(excludeId) {
    if (entries.length < 2) return entries[0] || null;
    let e;
    do {
      e = entries[Math.floor(Math.random() * entries.length)];
    } while (e.id === excludeId);
    return e;
  }

  function loadFavs() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function saveFavs(ids) {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids.slice(0, 200)));
  }

  function isFav(id) {
    return loadFavs().includes(Number(id));
  }

  function toggleFav(id) {
    const n = Number(id);
    let ids = loadFavs();
    if (ids.includes(n)) ids = ids.filter((x) => x !== n);
    else ids.unshift(n);
    saveFavs(ids);
    return ids.includes(n);
  }

  function setFavButton(btn, id) {
    if (!btn) return;
    const on = isFav(id);
    btn.classList.toggle('is-on', on);
    btn.textContent = on ? '★ Nan favori' : '★ Favori';
  }

  function showTab(name) {
    Object.keys(panels).forEach((k) => {
      if (panels[k]) panels[k].classList.toggle('active', k === name);
    });
    document.querySelectorAll('.tab').forEach((btn) => {
      const on = btn.getAttribute('data-tab') === name;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (name === 'favs') renderFavs();
    if (name === 'lexicon') renderLexicon(true);
    if (name !== 'detail') {
      if (name === 'favs' || name === 'search' || name === 'daily' || name === 'lexicon') {
        returnTab = name;
      }
    }
  }

  function fillCard(lemmaEl, posEl, glossEl, entry) {
    lemmaEl.textContent = entry ? entry.lemma : '—';
    posEl.textContent = entry ? entry.pos : '';
    glossEl.textContent = entry ? entry.gloss : 'Pa gen done.';
  }

  function renderDaily(entry) {
    dailyEntry = entry;
    fillCard($('dailyLemma'), $('dailyPos'), $('dailyGloss'), entry);
    setFavButton($('btnFavDaily'), entry && entry.id);
    $('dailyHint').textContent = entry
      ? `Pawòl jodi a · ${todayIso()} · #${entry.id}`
      : 'Pa gen antre nan diksyonè a.';
  }

  function openDetail(entry) {
    currentDetail = entry;
    fillCard($('detailLemma'), $('detailPos'), $('detailGloss'), entry);
    setFavButton($('btnFavDetail'), entry && entry.id);
    showTab('detail');
  }

  function resultItem(e) {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.innerHTML = '<span class="w"></span><span class="p"></span><span class="g"></span>';
    li.querySelector('.w').textContent = e.lemma;
    li.querySelector('.p').textContent = e.pos;
    li.querySelector('.g').textContent = e.gloss;
    li.addEventListener('click', () => openDetail(e));
    return li;
  }

  function buildLetterIndex() {
    const counts = {};
    entries.forEach((e) => {
      const g = firstGrapheme(e.lemma);
      counts[g] = (counts[g] || 0) + 1;
    });
    const bar = $('letterBar');
    bar.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.textContent = 'Tout';
    allBtn.dataset.letter = '*';
    allBtn.title = `${entries.length} mo`;
    allBtn.addEventListener('click', () => setLexLetter('*'));
    bar.appendChild(allBtn);

    KREYOL_ALPHABET.forEach((g) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = g.length > 1 ? g : g.toUpperCase();
      btn.dataset.letter = g;
      btn.disabled = !counts[g];
      btn.title = counts[g] ? `${counts[g]} mo` : 'Pa gen';
      btn.classList.toggle('digraph', g.length > 1);
      btn.addEventListener('click', () => setLexLetter(g));
      bar.appendChild(btn);
    });
  }

  function setLexLetter(letter) {
    lexLetter = letter;
    lexOffset = 0;
    $('letterBar').querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.letter === letter);
    });
    renderLexicon(true);
  }

  function renderLexicon(reset) {
    if (reset) {
      if (lexLetter === '*') {
        lexFiltered = entriesHaitian.slice();
      } else {
        lexFiltered = entriesHaitian.filter((e) => firstGrapheme(e.lemma) === lexLetter);
      }
      lexOffset = 0;
      $('lexList').innerHTML = '';
    }

    const box = $('lexList');
    const slice = lexFiltered.slice(lexOffset, lexOffset + LEX_PAGE);
    slice.forEach((e) => box.appendChild(resultItem(e)));
    lexOffset += slice.length;

    const shown = Math.min(lexOffset, lexFiltered.length);
    const label = lexLetter === '*'
      ? 'Tout leksik la (alfabè kreyòl)'
      : `Lèt « ${lexLetter} »`;
    $('lexMeta').textContent = `${label}: ${shown} / ${lexFiltered.length} mo`;

    const more = $('btnLexMore');
    more.hidden = lexOffset >= lexFiltered.length;
  }

  function renderResults(query) {
    const box = $('results');
    const meta = $('searchMeta');
    box.innerHTML = '';
    const q = fold(query).trim();
    if (!q) {
      meta.textContent = `${entries.length} mo disponib — oswa louvri Lexik`;
      return;
    }
    const hits = [];
    for (let i = 0; i < entriesHaitian.length && hits.length < 80; i++) {
      const e = entriesHaitian[i];
      const lemma = fold(e.lemma);
      if (lemma.startsWith(q) || lemma.includes(q)) hits.push(e);
    }
    meta.textContent = hits.length
      ? `${hits.length} rezilta pou « ${query.trim()} »`
      : `Pa jwenn « ${query.trim()} »`;
    hits.forEach((e) => box.appendChild(resultItem(e)));
  }

  function renderFavs() {
    const ids = loadFavs();
    const box = $('favList');
    const empty = $('favEmpty');
    box.innerHTML = '';
    const items = ids
      .map((id) => entries.find((e) => e.id === id))
      .filter(Boolean);
    empty.hidden = items.length > 0;
    items.forEach((e) => box.appendChild(resultItem(e)));
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => showTab(btn.getAttribute('data-tab')));
  });

  $('btnBack').addEventListener('click', () => showTab(returnTab || 'lexicon'));

  $('btnOther').addEventListener('click', () => {
    renderDaily(pickOther(dailyEntry && dailyEntry.id));
  });

  $('btnFavDaily').addEventListener('click', () => {
    if (!dailyEntry) return;
    toggleFav(dailyEntry.id);
    setFavButton($('btnFavDaily'), dailyEntry.id);
  });

  $('btnFavDetail').addEventListener('click', () => {
    if (!currentDetail) return;
    toggleFav(currentDetail.id);
    setFavButton($('btnFavDetail'), currentDetail.id);
  });

  $('btnLexMore').addEventListener('click', () => renderLexicon(false));

  let searchTimer = null;
  $('q').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderResults($('q').value), 80);
  });

  $('footCount').textContent = entries.length
    ? `${entries.length} antre · sous: diksyone-kreyol-vilsen-ipn.txt`
    : 'Pa gen antre — kouri parse_diksyone_entries.py';

  buildLetterIndex();
  setLexLetter('a');
  renderDaily(pickDaily());
  renderResults('');
  showTab('daily');
})();
