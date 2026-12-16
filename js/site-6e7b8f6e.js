// крупный шрифт системы: повторная проверка, когда стили уже применены
(() => { const k = parseFloat(getComputedStyle(document.body).fontSize) / 16; if (k > 1.28) document.documentElement.classList.add('t-big'); /* v3.2: "крупный" шрифт Chrome (20 px, 125%) не переводит сайт в режим столбика */ })();
// переход по якорю с другой страницы: после подгрузки шрифтов первый экран меняет высоту, цель уезжает.
// Поправить один раз, если человек ещё не прокручивал сам.
(() => {
  const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!t) return;
  let moved = false; const mark = () => { moved = true; };
  ['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, mark, { once: true, passive: true }));
  const fix = () => requestAnimationFrame(() => {
    const want = parseFloat(getComputedStyle(t).scrollMarginTop) || 0, top = t.getBoundingClientRect().top;
    if (!moved && Math.abs(top - want) > 4 && Math.abs(top) < innerHeight) t.scrollIntoView({ block: 'start' });
  });
  if (document.fonts) document.fonts.ready.then(fix);
  addEventListener('load', () => { fix(); setTimeout(fix, 700); }, { once: true });
})();
// v3.1: акварельные веточки у коробки первого экрана грузятся после загрузки страницы, чтобы не отнимать сеть у фото набора
addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('is-late'), 0), { once: true });
// Berry Love: меню, сборщик заказа (#zakaz), фильтры наборов, примерка надписи.
// Никаких данных на сервер: всё считается в браузере, текст заказа уходит только тем каналом, который выберет человек.
(() => {
  const BL = window.BL || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rub = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  let DATA = null;
  const dataReady = fetch(BL.base + 'data/sets.json').then((r) => r.json()).then((d) => (DATA = d)).catch(() => null);

  // ---------- меню телефона ----------
  const menuBtn = $('[data-qa="menu-btn"]');
  const nav = $('#nav');
  if (menuBtn && nav) {
    const close = () => { nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); };
    menuBtn.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open); menuBtn.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  // ---------- первый экран v3.2: витрина наборов ----------
  // листание только смотрит; в заказ набор попадает по кнопке "Выбрать этот набор"
  const track = $('#vit-track');
  if (track) {
    const slides = $$('.vslide', track), strip = $('#strip'), thumbs = strip ? $$('[data-set]', strip) : [];
    const pickA = $('#vit-pick'), nEl = $('#vit-n'), stripN = $('#strip-n');
    const plural = (n, a, b, c) => { const t = n % 100, u = n % 10; return t > 10 && t < 20 ? c : u === 1 ? a : u > 1 && u < 5 ? b : c; };
    let cur = (slides.find((x) => !x.hidden) || slides[0]).dataset.set, budget = $('#stage').dataset.budgetNow, lock = 0;
    const vis = () => slides.filter((x) => !x.hidden);
    const slideOf = (slug) => slides.find((x) => x.dataset.set === slug);
    const show = (slug) => {
      const sl = slideOf(slug); if (!sl) return;
      cur = slug;
      const v = vis(), i = v.indexOf(sl);
      $('[data-cap="title"]').textContent = sl.dataset.title;
      $('[data-cap="count"]').textContent = sl.dataset.count;
      $('[data-cap="price"]').textContent = sl.dataset.ptext;
      nEl.textContent = `${i + 1} из ${v.length}`;
      pickA.href = BL.base + '?set=' + encodeURIComponent(slug) + '#zakaz';
      slides.forEach((x) => x.classList.toggle('is-cur', x === sl));
      thumbs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.set === slug)));
      const th = thumbs.find((t) => t.dataset.set === slug);
      // миниатюру держим в зоне видимости ленты, страницу при этом не двигаем
      if (th && strip && !th.hidden && strip.clientWidth) {
        const l = th.offsetLeft, r = l + th.offsetWidth;
        if (l < strip.scrollLeft + 8 || r > strip.scrollLeft + strip.clientWidth - 8) strip.scrollTo({ left: l - strip.clientWidth / 2 + th.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
      }
      // соседние фото подгружаем заранее
      [v[i - 1], v[i + 1]].forEach((n) => { const im = n && n.querySelector('img'); if (im) im.loading = 'eager'; });
    };
    const go = (slug, smooth = true) => {
      const sl = slideOf(slug); if (!sl || sl.hidden) return;
      const im = sl.querySelector('img'); if (im) im.loading = 'eager';
      const v = vis(), far = Math.abs(v.indexOf(sl) - v.indexOf(slideOf(cur))) > 1;
      // соседний набор едет плавно, дальний прыжок (миниатюра, смена бюджета) - сразу, с коротким проявлением
      const soft = smooth && !reduce && !far;
      lock = Date.now() + (soft ? 900 : 150);
      track.scrollTo({ left: sl.offsetLeft - (track.clientWidth - sl.offsetWidth) / 2, behavior: soft ? 'smooth' : 'auto' });
      if (far && smooth && !reduce && sl.animate) sl.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
      show(slug);
    };
    const step = (d) => { const v = vis(), i = v.indexOf(slideOf(cur)); const n = v[Math.max(0, Math.min(v.length - 1, i + d))]; if (n) go(n.dataset.set); };
    // какой набор сейчас по центру витрины
    let raf = 0;
    track.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (Date.now() < lock) return;
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = null, bd = Infinity;
        vis().forEach((x) => { const d = Math.abs(x.offsetLeft + x.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = x; } });
        if (best && best.dataset.set !== cur) show(best.dataset.set);
      });
    }, { passive: true });
    track.addEventListener('scrollend', () => { lock = 0; track.dispatchEvent(new Event('scroll')); });
    $$('[data-vit]').forEach((b) => b.addEventListener('click', () => step(+b.dataset.vit)));
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
    thumbs.forEach((t) => t.addEventListener('click', () => go(t.dataset.set)));
    $$('[data-strip]').forEach((b) => b.addEventListener('click', () => strip.scrollBy({ left: +b.dataset.strip * strip.clientWidth * .8, behavior: reduce ? 'auto' : 'smooth' })));
    // бюджет фильтрует витрину и ленту; текущий набор остаётся, если подходит
    const applyBudget = (key) => {
      budget = key; $('#stage').dataset.budgetNow = key;
      const chip = $(`.chips [data-budget="${key}"]`), all = !!chip && !chip.nextElementSibling;
      [...slides, ...thumbs].forEach((x) => { x.hidden = x.dataset.price === '' ? !all : +x.dataset.price > +key; });
      const v = vis();
      if (stripN) stripN.textContent = all ? `Все ${v.length} ${plural(v.length, 'набор', 'набора', 'наборов')}` : `${v.length} ${plural(v.length, 'набор', 'набора', 'наборов')} до ${String(key).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
      const keep = slideOf(cur) && !slideOf(cur).hidden ? cur : v[0] && v[0].dataset.set;
      if (keep) go(keep, false);
    };
    document.addEventListener('bl:budget', (e) => { if (e.detail !== budget) applyBudget(e.detail); });
    // без сборщика на странице чипы работают сами
    if (!$('#zk')) $$('.chips [data-budget]').forEach((c) => c.addEventListener('click', () => { $$('.chips [data-budget]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); applyBudget(c.dataset.budget); }));
    // кнопка "Выбрать этот набор": набор уходит в сборщик без перезагрузки
    pickA.addEventListener('click', (e) => {
      if (!$('#zk')) return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('bl:pickset', { detail: cur }));
    });
    show(cur);
  }

  // ---------- сборщик ----------
  const form = $('#zk');
  if (form) {
    const P = new URLSearchParams(location.search);
    const store = (() => { try { return JSON.parse(sessionStorage.getItem('bl-order') || '{}'); } catch (e) { return {}; } })();
    const st = {
      b: P.get('b') || '3500', set: P.get('set') || '', w: P.get('w') || '', r: P.get('r') || '', d: P.get('d') || '', t: P.get('t') || '',
      addr: store.addr || '', comment: store.comment || '',
    };
    const word = $('#order-word'), addr = $('#order-addr'), date = $('#order-date'), comment = $('#order-comment'), text = $('#order-text');
    // дата и час по Туле (Europe/Moscow), а не по часам устройства: заказ из другого часового пояса не должен уйти на прошедшее время
    const tulaNow = () => {
      try {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
        return { iso: `${p.year}-${p.month}-${p.day}`, h: +p.hour };
      } catch (e) { const d = new Date(Date.now() + (180 + new Date().getTimezoneOffset()) * 60000); return { iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, h: d.getHours() }; }
    };
    let todayIso = tulaNow().iso, nowH = tulaNow().h;
    date.min = todayIso;
    if (st.d && st.d < todayIso) st.d = '';
    const slotGone = (k) => st.d === todayIso && +String(k).split('-')[0] <= nowH;
    // пересчитать "сейчас" и выкинуть прошедшие дату или интервал; true - если что-то пришлось сбросить
    const refreshNow = () => {
      const n = tulaNow(); todayIso = n.iso; nowH = n.h; date.min = todayIso;
      let gone = false;
      if (st.d && st.d < todayIso) { st.d = ''; date.value = ''; gone = true; }
      if (st.t && slotGone(st.t)) { st.t = ''; gone = true; }
      return gone;
    };
    word.value = st.w; addr.value = st.addr; date.value = st.d; comment.value = st.comment;

    const setsBtns = $$('#picks [data-set]');
    const picksBox = $('#picks'), picksMore = $('#picks-more');
    picksMore.addEventListener('click', () => { picksBox.classList.toggle('is-all'); render(); if (!picksBox.classList.contains('is-all')) $('[data-step="2"]').scrollIntoView({ block: 'start' }); });
    const setOf = (slug) => setsBtns.find((b) => b.dataset.set === slug);
    // набор из ссылки задаёт и бюджет
    if (st.set && setOf(st.set)) st.b = setOf(st.set).dataset.b;

    const humanDate = (v) => { if (!v) return ''; const [y, m, d] = v.split('-').map(Number); const M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']; return `${d} ${M[m - 1]} ${y}`; };
    const setInfo = (slug) => {
      const b = setOf(slug); if (!b) return null;
      const p = $('.pick__p', b), ask = p.hasAttribute('data-ask');
      // data-ask: цена не подтверждена владельцем, в сообщении просим её назвать
      return { title: $('.pick__t', b).textContent.trim(), count: $('.pick__c', b).textContent.trim().replace(/ /g, ' '), price: ask ? '' : p.textContent.trim().replace(/ /g, ' '), ask: ask ? p.textContent.trim() : '' };
    };
    const slotLabel = (k) => { const b = $(`[data-slot="${k}"]`); return b ? b.textContent.trim() : ''; };

    const buildText = () => {
      const lines = ['Здравствуйте! Хочу заказать в Berry Love.'];
      const s = setInfo(st.set);
      // число ягод не повторять, если оно уже есть в названии набора ("Для любимых, 20 ягод")
      const head = s ? (s.count && !s.title.includes((s.count.match(/^\d+\s\S+/) || [''])[0] || '\u0000') ? `${s.title}, ${s.count}` : s.title) : '';
      const bl = ($(`[data-pick-budget="${st.b}"]`)?.firstChild?.textContent.trim().replace(/\u00a0/g, ' ') || '');
      if (s) lines.push(`Набор: ${head}`, s.price ? `Цена: ${s.price}` : 'Цена: уточняется, подскажите, пожалуйста'); else lines.push(/^Все/.test(bl) ? 'Набор: помогите выбрать' : 'Набор: помогите выбрать, бюджет ' + bl);
      // надпись на наборе без букв в описании ВК - не обещание, а просьба
      const lettersOk = s && DATA && (DATA.sets.find((x) => x.slug === st.set) || {}).letters;
      if (st.w.trim()) lines.push(s && !lettersOk ? `Надпись, если получится на этом наборе: ${st.w.trim().toUpperCase()}` : `Надпись: ${st.w.trim().toUpperCase()}`);
      if (st.r === 'pickup') lines.push(`Получение: Самовывоз, ${BL.pickup || 'ул. Мезенцева, 44к2'}`);
      if (st.r === 'delivery') lines.push(`Получение: Доставка по Туле${st.addr.trim() ? ', адрес: ' + st.addr.trim() : ', адрес напишу'}`);
      if (st.d || st.t) lines.push(`Желаемые дата и время: ${st.d ? humanDate(st.d) : 'дату уточню'}${st.t ? ', ' + slotLabel(st.t) : ''}`);
      if (st.comment.trim()) lines.push(`Комментарий: ${st.comment.trim()}`);
      const when = !!(st.d || st.t), dlv = st.r === 'delivery';
      if (when) lines.push(dlv ? 'Подтвердите, пожалуйста, получится ли к этому времени и сколько стоит доставка.' : 'Подтвердите, пожалуйста, получится ли к этому времени.');
      else if (dlv) lines.push('Подскажите, пожалуйста, сколько стоит доставка.');
      return lines.join('\n');
    };

    const syncUrl = () => {
      const q = new URLSearchParams(location.search);
      for (const k of ['b', 'set', 'w', 'r', 'd', 't']) { if (st[k]) q.set(k, st[k]); else q.delete(k); }
      const qs = q.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      try { sessionStorage.setItem('bl-order', JSON.stringify({ addr: st.addr, comment: st.comment })); } catch (e) {}
    };

    const render = () => {
      refreshNow();
      $$('[data-pick-budget]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pickBudget === st.b)));
      $$('.chips [data-budget]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.budget === st.b)));
      const cap = +st.b; const vis = setsBtns.filter((b) => b.dataset.price !== '' && +b.dataset.price <= cap).sort((x, y) => +y.dataset.price - +x.dataset.price);
      setsBtns.forEach((b) => { b.hidden = !vis.includes(b); b.style.order = b.hidden ? '' : String(vis.indexOf(b)); b.setAttribute('aria-pressed', String(b.dataset.set === st.set)); });
      const nb = setsBtns.filter((b) => !b.hidden).length;
      const lab = $(`[data-pick-budget="${st.b}"]`)?.firstChild?.textContent.trim() || '';
      const allB = /^Все/.test(lab);
      // v3.2: сетка не растягивает страницу: выбран набор - видно только его, иначе первые 8 и кнопка "Показать все"
      const open = picksBox.classList.contains('is-all'), chosen = !!(st.set && setOf(st.set) && !setOf(st.set).hidden);
      vis.forEach((b, i) => b.classList.toggle('is-extra', !open && (chosen ? b.dataset.set !== st.set : i >= 8)));
      setsBtns.filter((b) => b.hidden).forEach((b) => b.classList.remove('is-extra'));
      picksMore.hidden = !open && !chosen && nb <= 8;
      picksMore.textContent = open ? 'Свернуть' : chosen ? 'Изменить набор' : `Показать все ${nb}`;
      $('#sets-hint').textContent = chosen && !open ? 'Выбранный набор. Можно поменять.' : `${allB ? 'Все наборы' : 'Наборы ' + lab}: ${nb}. Нажмите на набор, чтобы выбрать.`;
      $$('[data-receive]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.receive === st.r)));
      $('#addr-field').hidden = st.r !== 'delivery';
      $$('[data-slot]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.slot === st.t)); b.disabled = slotGone(b.dataset.slot); });
      $('#today-warn').hidden = st.d !== todayIso;
      const s = setInfo(st.set);
      $('.out-sum__t').textContent = s ? (s.count && !s.title.includes((s.count.match(/^\d+\s\S+/) || [''])[0] || '\u0000') ? `${s.title}, ${s.count}` : s.title) : 'Набор не выбран';
      $('.out-sum__p').textContent = s ? (s.price || s.ask) : '';
      text.value = buildText();
      const enc = encodeURIComponent(text.value);
      const tg = $('[data-channel="tg"]'); if (tg && BL.tg) tg.href = BL.tg + '?text=' + enc;
      syncUrl();
      document.dispatchEvent(new CustomEvent('bl:budget', { detail: st.b }));
    };

    const pick = (k, v, toggle) => { st[k] = toggle && st[k] === v ? '' : v; render(); };
    document.addEventListener('bl:pickset', (e) => {
      const b = setOf(e.detail); if (!b) return;
      st.set = e.detail; if (b.dataset.price !== '' && +b.dataset.price > +st.b) st.b = b.dataset.b;
      picksBox.classList.remove('is-all'); render();
      $('#zakaz').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
    $$('[data-pick-budget]').forEach((b) => b.addEventListener('click', () => { if (st.b !== b.dataset.pickBudget) { st.b = b.dataset.pickBudget; if (setOf(st.set) && +setOf(st.set).dataset.price > +st.b) st.set = ''; } render(); }));
    setsBtns.forEach((b) => b.addEventListener('click', () => { picksBox.classList.remove('is-all'); pick('set', b.dataset.set, true); }));
    $$('[data-receive]').forEach((b) => b.addEventListener('click', () => { pick('r', b.dataset.receive); if (st.r === 'delivery') addr.focus({ preventScroll: true }); }));
    $$('[data-slot]').forEach((b) => b.addEventListener('click', () => pick('t', b.dataset.slot, true)));
    word.addEventListener('input', () => { st.w = word.value; render(); });
    addr.addEventListener('input', () => { st.addr = addr.value; render(); });
    comment.addEventListener('input', () => { st.comment = comment.value; render(); });
    date.addEventListener('input', () => { st.d = date.value && date.value >= todayIso ? date.value : ''; render(); });
    date.addEventListener('change', () => { if (date.value && date.value < todayIso) { date.value = ''; st.d = ''; render(); } });

    // чипы первого экрана: бюджет выбирается сразу, коробка меняется, сборщик ниже уже с этим бюджетом
    $$('.chips [data-budget]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      if (st.b !== a.dataset.budget) { st.b = a.dataset.budget; if (setOf(st.set) && +setOf(st.set).dataset.price > +st.b) st.set = ''; }
      render();
    }));

    // копирование и отправка
    const help = $('#out-help');
    const say = (msg, ok) => { help.textContent = msg; help.classList.toggle('is-ok', !!ok); };
    const copy = async () => {
      try { await navigator.clipboard.writeText(text.value); return true; }
      catch (e) { text.removeAttribute('readonly'); text.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} text.setAttribute('readonly', ''); return ok; }
    };
    // перед отправкой ещё раз: вкладку могли оставить открытой на часы
    const stale = () => { if (!refreshNow()) return false; render(); say('Выбранные дата или время уже прошли. Выберите новые, текст заказа обновится.', false); return true; };
    $('[data-copy]').addEventListener('click', async () => { if (stale()) return; say(await copy() ? 'Текст скопирован. Вставьте его в сообщение.' : 'Не получилось скопировать сами: выделите текст в поле и скопируйте.', true); });
    $('[data-channel="vk"]').addEventListener('click', async (e) => { if (stale()) { e.preventDefault(); return; } const ok = await copy(); say(ok ? 'Текст скопирован. В открывшемся окне ВКонтакте вставьте его в сообщение и отправьте.' : 'Откроются сообщения группы. Скопируйте текст из поля выше и вставьте в сообщение.', ok); });
    const tgA = $('[data-channel="tg"]');
    if (tgA) tgA.addEventListener('click', async (e) => { if (stale()) { e.preventDefault(); return; } const ok = await copy(); say(ok ? 'Текст скопирован и подставлен в Telegram. Если его нет в поле, вставьте вручную.' : 'Если текст не подставился, скопируйте его из поля выше.', ok); });

    dataReady.then((d) => { if (d) BL.pickup = d.pickup; render(); });
    render();
    if (location.hash === '#zakaz' && (P.get('set') || P.get('w'))) setTimeout(() => $('#zakaz').scrollIntoView({ block: 'start' }), 60);
  }

  // ---------- каталог /nabory/ ----------
  const grid = $('#grid');
  if (grid) {
    const cards = $$('.set', grid);
    const P = new URLSearchParams(location.search);
    const f = { b: P.get('b') || 'all', n: P.get('n') || '', sort: P.get('sort') || 'asc' };
    const sortSel = $('#sort'); sortSel.value = f.sort;
    const apply = () => {
      let shown = 0;
      cards.forEach((c) => {
        const ok = (f.b === 'all' || (c.dataset.price !== '' && +c.dataset.price <= +f.b)) && (!f.n || (c.dataset.berries === f.n && c.dataset.kind !== 'mix'));
        c.hidden = !ok; if (ok) shown++;
      });
      // набор без подтверждённой цены (data-price пустой) всегда в конце
      const noPrice = (c) => c.dataset.price === '';
      const key = (c) => f.sort === 'berries' ? (+c.dataset.berries || 99) * 10000 + +c.dataset.price : +c.dataset.price;
      cards.slice().sort((a, b) => (noPrice(a) - noPrice(b)) || (f.sort === 'desc' ? key(b) - key(a) : key(a) - key(b))).forEach((c) => grid.appendChild(c));
      $$('[data-f-budget]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fBudget === f.b)));
      $$('.sil').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.berries === f.n)));
      $('#f-count').textContent = shown ? `Показано ${shown}` : 'Таких наборов сейчас нет, сбросьте фильтр';
      const q = new URLSearchParams(); if (f.b !== 'all') q.set('b', f.b); if (f.n) q.set('n', f.n); if (f.sort !== 'asc') q.set('sort', f.sort);
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    };
    $$('[data-f-budget]').forEach((b) => b.addEventListener('click', () => { f.b = b.dataset.fBudget; apply(); }));
    $$('.sil').forEach((b) => b.addEventListener('click', () => { f.n = f.n === b.dataset.berries ? '' : b.dataset.berries; apply(); if (f.n) $('#vse').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }));
    sortSel.addEventListener('change', () => { f.sort = sortSel.value; apply(); });
    apply();
  }

  // ---------- примерка надписи ----------
  const tryWord = $('#try-word');
  if (tryWord) {
    const tray = $('#tray'); const go = $('#try-go');
    let prev = tryWord.value.toUpperCase();
    const draw = () => {
      const w = tryWord.value.toUpperCase().replace(/\s+/g, ' ').slice(0, 12);
      const chars = [...w];
      const n = Math.max(8, Math.ceil(chars.length / 4) * 4);
      const old = $$('.cell', tray);
      while (old.length < n) { const c = document.createElement('span'); c.className = 'cell'; tray.appendChild(c); old.push(c); }
      while (old.length > n) old.pop().remove();
      old.forEach((c, i) => {
        const ch = chars[i] && chars[i] !== ' ' ? chars[i] : '';
        const b = $('b', c);
        if (!ch) { if (b) b.remove(); c.classList.remove('is-on'); return; }
        if (b && b.textContent === ch) return;
        const nb = document.createElement('b'); nb.textContent = ch;
        if (!reduce && (prev[i] !== ch)) nb.classList.add('is-new');
        if (b) b.replaceWith(nb); else c.appendChild(nb);
        c.classList.add('is-on');
      });
      prev = w;
      go.href = BL.base + (w.trim() ? '?w=' + encodeURIComponent(w.trim()) : '') + '#zakaz';
      $$('.set__go').forEach((a) => { const u = new URL(a.href); if (w.trim()) u.searchParams.set('w', w.trim()); else u.searchParams.delete('w'); a.href = u.pathname + u.search + u.hash; });
    };
    tryWord.addEventListener('input', draw);
    draw();
  }
})();
