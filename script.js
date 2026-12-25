const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
document.documentElement.classList.add('js');

// The focus ring is for the keyboard. Safari also draws it when the page moves the focus after a tap.
['pointerdown', 'keydown'].forEach((n, i) => addEventListener(n, () => document.documentElement.classList.toggle('tapped', !i), true));

// Menu (native dialog: traps focus, closes on Escape)
const menu = $('#menu');
$('.burger').onclick = () => { menu.showModal(); menu.focus(); };
menu.onclick = e => { if (e.target.closest('a,.close')) menu.close(); };

const main = $('#main'), wide = matchMedia('(min-width:1000px)');

// Every load starts at the first screen, whatever the address or the browser remembers. Only a link to a case study opens there, until it is refreshed.
history.scrollRestoration = 'manual';
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' || !document.getElementById(location.hash.slice(1))?.matches('.case')) {
  if (location.hash) location.replace('#'); // also closes an open case study
  const top = () => { history.replaceState(null, '', location.pathname + location.search); main.scrollTo({ top: 0, behavior: 'instant' }); };
  top(); addEventListener('load', top);
  ['pointerdown', 'wheel', 'keydown'].forEach(n => addEventListener(n, () => removeEventListener('load', top), true)); // slow pictures: a visitor who has moved on stays there
}

// Case studies: slides sit side by side; swipes, trackpads, arrow keys and the buttons all scroll sideways
$$('.case').forEach(c => {
  const row = $('.slides', c), slides = $$('.slide', c), prev = $('.prev', c), next = $('.next', c);
  let at = 0, rest, moving; // moving: a slide is on its way after a tap or key, not after a swipe
  const show = (i, moved) => {
    const [to, back] = i > at ? [next, prev] : [prev, next];
    at = i;
    slides.forEach((s, n) => { s.classList.toggle('on', n === i); s.inert = n !== i; });
    $$('.bars i', c).forEach((b, n) => b.classList.toggle('on', n === i));
    $('.count', c).textContent = `0${i + 1}/04`;
    prev.disabled = i === 0; next.disabled = i === slides.length - 1;
    $('.said', c).textContent = moved ? `Slide ${i + 1} of ${slides.length}: ${$('h2,.h2', slides[i]).textContent}` : '';
    // Focus left behind in the old slide or on a switched-off arrow, or never given to a tapped arrow (Safari), goes to the arrow for going on the same way.
    if (moved && (document.activeElement === document.body || document.activeElement.disabled || document.activeElement.closest('[inert]'))) (to.disabled ? back : to).focus({ preventScroll: true });
  };
  const turnTo = i => { moving = true; slides[i].scrollTop = 0; show(i, true); row.scrollTo({ left: i * row.clientWidth }); };
  c.first = () => { moving = false; show(0); slides.forEach(s => { s.scrollTop = 0; }); row.scrollTo({ left: 0, behavior: 'instant' }); };
  prev.onclick = () => turnTo(at - 1); next.onclick = () => turnTo(at + 1);
  // After a swipe comes to rest, the slide in view becomes the current one. On a busy phone a moving slide can pause halfway: that is no swipe.
  row.addEventListener('scroll', () => { clearTimeout(rest); rest = setTimeout(() => {
    const i = Math.round(row.scrollLeft / row.clientWidth);
    if (i === at) moving = false; else if (!moving && slides[i]) { slides[at].scrollTop = 0; show(i, true); }
  }, 100); }, { passive: true });
  ['touchmove', 'wheel'].forEach(n => row.addEventListener(n, () => { moving = false; }, { passive: true }));
  // Turning the device: the slides change width, so line the current one up again
  let width = 0;
  new ResizeObserver(() => { if (row.clientWidth !== width) { width = row.clientWidth; row.scrollTo({ left: at * width, behavior: 'instant' }); } }).observe(row);
  show(0);
});

const auto = $('.auto'), playing = () => auto.ariaChecked === 'true';

// The case study in the address (#ge) is open as a full window. Read from the address: Safari keeps :target after Back, and Chrome sets it late on a direct link.
const modal = () => $$('.case').find(c => '#' + c.id === location.hash);
let shown, came = false, leaving, talk;
const plain = how => history[how](null, '', location.pathname + location.search); // the address without a #name
const sync = e => {
  const c = modal(), was = shown, to = location.hash;
  // Only an open case study keeps its address. A leftover #about would pull the page back there on refresh or when a case study closes.
  if (e && !c && location.hash) plain('replaceState');
  if (c === was) return;
  shown = c; clearTimeout(leaving); leaving = null;
  $('cal-modal-box')?.remove(); // Back while the calendar is open
  // One step back is this page, unless the visit began at this address. The mark stays with that step in the browser's history, also when autoplay swaps the case study in place.
  if (c && (!e || playing() && !came)) history.replaceState('first', '');
  came = history.state !== 'first';
  if (!c) halt(); // leaving the case studies, by any route, ends their autoplay
  $$('.case').forEach(x => { x.classList.toggle('open', x === c); x.role = x === c ? 'dialog' : null; }); // not aria-modal: the X is in the header, outside it
  [...main.children].forEach(s => { s.inert = !!c && s !== c; });
  if (c) { c.first(); if (!playing()) $('.x').focus(); }
  else if (['', '#work'].includes(to)) {
    $('#work').scrollIntoView({ behavior: 'instant' });
    $(`#work a[href="#${was.id}"]`).focus({ preventScroll: true });
  }
  if (!c && talk) { setTimeout(a => a.click(), 0, talk); talk = null; }
};
const close = () => {
  if (leaving) return;
  const here = how => { plain(how); sync(true); };
  if (!came) return here('pushState');
  history.back(); leaving = setTimeout(here, 300, 'replaceState'); // a second tap must not go back twice; should going back not close it, this does
};
$('.x').onclick = close;
addEventListener('hashchange', sync); sync();

// One frame per arrow key press or wheel flick. A frame taller than the screen scrolls to its end first.
const frames = () => [...main.children].filter(s => s.offsetHeight);
let goal = 0, stepped = 0;
const where = () => Date.now() - stepped < 600 ? goal : Math.max(0, frames().findLastIndex(s => s.offsetTop <= main.scrollTop + 2));
const view = () => shown || frames()[where()];
const box = s => $('.slide.on', s) || (getComputedStyle(s).overflowY === 'auto' ? s : main); // what scrolls: a slide or an open job list by itself, otherwise the page
const below = s => box(s) !== main ? box(s).scrollHeight - box(s).scrollTop - box(s).clientHeight : s.offsetTop + s.offsetHeight - main.scrollTop - main.clientHeight;
const room = dir => {
  const s = view();
  return !shown && Date.now() - stepped < 600 ? 0 : dir > 0 ? below(s) : box(s) !== main ? box(s).scrollTop : main.scrollTop - s.offsetTop;
};
const go = i => { goal = Math.min(Math.max(i, 0), frames().length - 1); stepped = Date.now(); frames()[goal].scrollIntoView(); };
const step = dir => { const left = room(dir); if (left > 2) box(view()).scrollBy({ top: dir * Math.min(left, main.clientHeight * .8), behavior: calm.matches ? 'instant' : 'smooth' }); else if (!shown) go(where() + dir); };
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || menu.open || $('cal-modal-box')) return;
  if (shown && e.key === 'Escape') return close();
  const c = view(), side = { ArrowLeft: '.prev', ArrowRight: '.next' }[e.key];
  if (side) { if (c.matches('.case')) $(side, c).click(); else if (c.id === 'philosophy') turn(current + (side === '.next' ? 1 : -1)); return; }
  if (e.key === ' ' && e.target.closest('a,button')) return;
  const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (dir) step(dir); else if (shown) return; else if (e.key === 'Home') go(0); else if (e.key === 'End') go(frames().length - 1); else return;
  e.preventDefault();
});
// Trackpads keep sending events after the fingers lift: those belong to the same flick and are ignored.
let last = 0, size = 0, used = false;
main.addEventListener('wheel', e => {
  if (e.ctrlKey || shown || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const now = Date.now(), d = Math.abs(e.deltaY), dir = Math.sign(e.deltaY);
  const fresh = now - last > 150 || (now - stepped > 700 && d >= 40 && d >= size);
  last = now; size = d; if (fresh) used = false;
  if (!used && room(dir) > 2) return;
  e.preventDefault();
  if (fresh) { used = true; step(dir); }
}, { passive: false });

// Tables on phones: repeat each column's heading (and its tick or cross) on every card
$$('table').forEach(t => {
  const heads = $$('thead th', t);
  $$('tbody tr', t).forEach(r => $$('td', r).forEach((d, i) => {
    const h = heads[i + 1], v = document.createElement('span');
    d.dataset.label = h.textContent; v.className = 'v'; v.append(...d.childNodes); d.append(v);
    if (h.className) { d.classList.add('mark-' + h.className); v.before(document.createElement('i')); }
  }));
});

// Jobs: all open on desktop; closed on smaller screens, where a tap opens one and closes the rest
const jobs = $$('.job button');
const setJobs = () => jobs.forEach(b => { b.disabled = wide.matches; b.ariaExpanded = String(wide.matches); });
jobs.forEach(b => b.onclick = () => {
  const open = b.ariaExpanded !== 'true'; jobs.forEach(x => { x.ariaExpanded = String(open && x === b); });
  if (open) b.closest('.job').scrollIntoView({ block: 'nearest' });
});
wide.onchange = setJobs; setJobs();

// Testimonials
const tabs = $$('[role=tab]');
const pick = t => tabs.forEach(x => { const on = x === t; x.ariaSelected = String(on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
tabs.forEach((t, i) => {
  t.onclick = () => pick(t);
  t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = tabs.at((i + d) % tabs.length); pick(n); n.focus(); } };
});

// One philosophy at a time: a swipe on small screens, a list beside the shape on wide ones. p runs from 0 to 2 along with it: a second circle slides
// out of the first, and where the two cross becomes the leaf. Each philosophy has two buttons, its headline and its bar.
const track = $('.principles'), steps = $$('.principles button,.steps button'), calm = matchMedia('(prefers-reduced-motion:reduce)'), stage = $('.shape>div');
const [ring, ring2, twin, leaf] = stage.children;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), ease = t => t * t * (3 - 2 * t);
let unit = 1, span = 1, p = 0, speed = 0, tick = 0, frame = 0, current;
// Only moves and fades: the phone's graphics chip does both without redrawing anything.
const draw = () => {
  const t = ease(clamp(p)), u = ease(clamp(p - 1)), x = 132 * unit * (t - ease(clamp((u - .25) / .75))), show = clamp(u * 2.5);
  ring.style.transform = `translate3d(${-x}px,0,0)`; ring.style.opacity = 1 - .68 * t - .22 * u;
  ring2.style.transform = `translate3d(${x}px,0,0)`; ring2.style.opacity = t - .9 * u;
  leaf.style.opacity = twin.style.opacity = show; twin.style.transform = `rotate(${30 * u}deg)`;
};
const mark = i => { if (i !== current) { current = i; steps.forEach((b, k) => k % 3 === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); } };
// Swipe: glide towards the finger instead of jumping to it, so uneven scroll events never show. List: a soft spring, also when another one is picked on the way.
const glide = now => { // turning a phone: until the observer below has seen the new width, the scroll position says nothing
  const raw = wide.matches || track.clientWidth !== span ? current : clamp(track.scrollLeft / span, 0, 2), to = calm.matches ? Math.round(raw) : raw, dt = Math.min(now - tick, 50) / 1000; tick = now;
  if (wide.matches) { speed += (45 * (to - p) - 13.4 * speed) * dt; p += speed * dt; } else p += (to - p) * (1 - Math.exp(-dt / .06));
  if (calm.matches || (Math.abs(to - p) < .0005 && Math.abs(speed) < .01)) { p = to; speed = 0; }
  draw(); mark(Math.round(raw));
  frame = p === to ? 0 : requestAnimationFrame(glide);
};
const wake = () => { if (!frame) { tick = performance.now() - 16; frame = requestAnimationFrame(glide); } };
const turn = i => { i = clamp(i, 0, 2); if (wide.matches) { mark(i); wake(); } else track.scrollTo({ left: i * span }); };
track.addEventListener('scroll', wake, { passive: true });
// The mouse opens what it moves onto: not while it selects text, nor when the page moves beneath it (Safari reports that as a move too)
let mouse; const spot = e => e.clientX + ' ' + e.clientY;
steps.forEach((b, i) => { b.onclick = () => turn(i % 3); b.onpointermove = e => { if (mouse && mouse !== spot(e) && wide.matches && e.pointerType === 'mouse' && !e.buttons && !playing()) turn(i % 3); }; });
addEventListener('pointermove', e => { mouse = spot(e); });
mark(0);
new ResizeObserver(() => { span = track.clientWidth; unit = stage.clientWidth / 680; if (!wide.matches) track.scrollTo({ left: current * span, behavior: 'instant' }); draw(); wake(); }).observe(track);

// First screen: photos sit side by side behind the screen and show through scattered tiles of the background grid. Tiles pass to the
// next photo one after another, each to its nearest neighbour, joined by a thin line. Tiles under words stay faint or shut, so the text always reads.
const shots = $('.shots'), hero = $('.hero'), CW = 65.45, CH = 64;
// ratio = height / width; x, y = which part stays in view when the photo is cropped (0 to 1)
const photos = [
  { name: 'park', ratio: 0.6667, x: 0.5, y: 0.5 },
  { name: 'factory', ratio: 0.7144, x: 0.3, y: 0.3 },
  { name: 'vr', ratio: .6012, x: .62, y: 0 },
  { name: 'class', ratio: .65, x: .7, y: .5 },
];
// How open each tile is, in tenths. Repeats every 6 columns, moved down 5 rows each time so the repeat does not show.
const plan = ['080095', '200000', '000002', '300200', '000003', '020000', '000020', '700005', '062090', '300205', '002000', '000060'];
let pic = 0, moved = 0, run = 1, tiles = [], words = [];
const paint = (t, turn) => {
  const W = shots.clientWidth, H = shots.clientHeight, across = Math.max(2, Math.round(W / 390)), zw = Math.ceil(W / across / CW) * CW, zh = Math.ceil(H / 2 / CH) * CH; // one photo per zone, cut on grid lines
  const zx = Math.floor((t.x + CW / 2) / zw), zy = Math.floor((t.y + CH / 2) / zh), { name, ratio, x, y } = photos[(zx + zy * 2 + turn) % photos.length], w = Math.max(zw, zh / ratio);
  t.el.style.background = `url(img/hero-${name}.webp) ${zx * zw + (zw - w) * x - t.x}px ${zy * zh + (zh - w * ratio) * y - t.y}px/${w}px auto`;
};
const windows = () => {
  const box = hero.getBoundingClientRect();
  const lines = (s, el = hero) => $$(s, el).flatMap(e => { const g = document.createRange(); g.selectNodeContents(e); return [...(e.matches('.next-frame,.clients-track') ? e : g).getClientRects()].map(r => ({ l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top })); });
  const shut = lines('.eyebrow span,.clients p,.clients-track'), faint = lines('h1,.sub,.stats li,.next-frame'), left = [];
  words = [...shut, ...faint, ...lines('.dots', document)];
  for (let r = 0; r * CH < box.height; r++) for (let c = 0; c * CW < box.width; c++) {
    const x = c * CW + 1, y = r * CH + 1, over = t => t.l < x + CW && t.r > x && t.t < y + CH && t.b > y;
    const open = plan[(r + 5 * Math.floor(c / 6)) % 12][c % 6] / 10;
    if (open && !shut.some(over)) left.push({ x, y, o: faint.some(over) ? Math.min(open, .14) : open });
  }
  tiles = [];
  for (let at = left[0]; at; ) {
    tiles.push(at); left.splice(left.indexOf(at), 1);
    at = left.length && left.reduce((a, b) => Math.hypot(a.x - at.x, a.y - at.y) <= Math.hypot(b.x - at.x, b.y - at.y) ? a : b);
  }
  run = Math.ceil(tiles.length / Math.ceil(tiles.length / 16)); // big screens change several tiles per beat, so every photo takes about as long
  shots.replaceChildren(...tiles.map((t, k) => {
    t.el = document.createElement('i'); t.el.style.cssText = `left:${t.x}px;top:${t.y}px;--o:${t.o}`;
    paint(t, k % run < moved ? pic + 1 : pic); return t.el;
  }));
};
const join = (a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, half = CW / 2;
  for (let k = 0; k <= 1; k += .1) { const x = a.x + half + dx * k, y = a.y + half + dy * k; if (words.some(t => x > t.l - 6 && x < t.r + 6 && y > t.t - 6 && y < t.b + 6)) return; }
  const line = document.createElement('b'); line.onanimationend = e => e.animationName === 'join' && line.remove();
  line.style.cssText = `left:${a.x + half}px;top:${a.y + half}px;width:${Math.hypot(dx, dy)}px;rotate:${Math.atan2(dy, dx)}rad`; shots.append(line);
};
const beat = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--beat')) * 1000;
const pass = () => {
  setTimeout(pass, beat());
  if (calm.matches || main.scrollTop > innerHeight / 2) return;
  tiles.forEach((t, k) => {
    if (k % run !== moved) return;
    if (moved) join(tiles[k - 1], t);
    const next = pic + 1; t.el.classList.add('off'); setTimeout(() => { paint(t, next); t.el.classList.remove('off'); }, beat());
  });
  if (++moved >= run + 4) { moved = 0; pic++; } // the finished picture rests for 4 beats
};
setTimeout(pass, beat());
new ResizeObserver(windows).observe(hero); new ResizeObserver(windows).observe(hero.firstElementChild);

// Autoplay: scrolls each frame to its end, then takes the next philosophy or testimonial, then the next frame. Passes by the case studies, unless it is
// switched on inside one: then it takes the slides of that one and the next ones, and ends back at the overview. Otherwise ends at Contact.
let ride, awake, part, done, shows = [];
const dwell = () => { // long enough to skim the words on screen: 3.5 to 9 seconds
  const c = view(), unit = $('.slide.on', c) || (c.id === 'philosophy' && $$('.principles li')[current]) || $('.panel:not([hidden])', c) || c;
  const words = unit.innerText.split(/\s+/).length * Math.min(1, main.clientHeight / unit.offsetHeight);
  return Math.min(Math.max(words * 180, 3500), 9000) * getComputedStyle(document.documentElement).getPropertyValue('--pace');
};
const halt = () => { auto.ariaChecked = 'false'; clearTimeout(ride); shows.forEach(a => a.cancel()); shows = []; part = null; awake?.then(l => l?.release()); awake = null; };
const enter = i => { go(i); const c = frames()[goal]; if (c.id === 'philosophy') turn(0); if (c.id === 'love') pick(tabs[0]); };
// Countdown to the next move. Each wait fills an equal share of what is left of this section or slide, so it is full exactly when autoplay leaves it.
const count = () => {
  const c = view(), slide = $('.slide.on', c), left = below(c), time = dwell();
  if (part !== (slide || c)) { part = slide || c; done = 0; }
  const more = (left > 2 ? Math.ceil((left - 2) / (main.clientHeight * .8)) : 0) + (c.id === 'philosophy' ? 2 - current : c.id === 'love' ? tabs.length - 1 - tabs.findIndex(t => t.ariaSelected === 'true') : 0);
  const from = done, fill = (el, frames) => shows.push(el.animate(frames, { duration: time, fill: 'forwards' }));
  done += (1 - done) / (more + 1);
  const cases = $$('.case'), slides = $$('.slide', c), n = slides.indexOf(slide);
  const lap = x => slide ? (cases.indexOf(c) + (n + x) / slides.length) / cases.length : x;
  auto.classList.toggle('split', !!slide);
  fill($('.lap', auto), { strokeDashoffset: [1 - lap(from), 1 - lap(done)] });
  if (slide) fill($$('.bars i', c)[n], { backgroundSize: [`${from * 100}% 100%`, `${done * 100}% 100%`] });
  ride = setTimeout(roll, time);
};
// Starts the countdown once the page has come to rest
const rest = was => {
  const c = view(), now = [c.id, main.scrollTop, box(c).scrollTop, track.scrollLeft, $('.slides', c)?.scrollLeft].join();
  if (now === was) count(); else ride = setTimeout(rest, 150, now);
};
const roll = () => {
  if (document.hidden) { ride = setTimeout(roll, 1000); return; }
  const c = view(), cases = $$('.case'), next = $('.next', c), tab = tabs.findIndex(t => t.ariaSelected === 'true');
  const left = below(c);
  if (left <= 2 && c === frames().at(-1)) return halt();
  if (left > 2) box(c).scrollBy({ top: Math.min(left, main.clientHeight * .8), behavior: calm.matches ? 'instant' : 'smooth' });
  else if (next && !next.disabled) { next.click(); $('.said', c).textContent = ''; }
  else if (c.id === 'philosophy' && current < 2) turn(current + 1);
  else if (c.id === 'love' && tabs[tab + 1]) pick(tabs[tab + 1]);
  else if (shown) { // replace, so the Back button does not have to step through every case study
    const to = cases[cases.indexOf(shown) + 1];
    if (!to) return close();
    location.replace('#' + to.id);
  } else enter(where() + 1);
  rest();
};
auto.onclick = () => {
  if (playing()) return halt();
  auto.ariaChecked = 'true'; awake = navigator.wakeLock?.request('screen').catch(() => null); // keeps a phone from dimming (needs https)
  if (!shown && where() === frames().length - 1) enter(0);
  rest();
};
['pointerdown', 'wheel', 'keydown'].forEach(n => addEventListener(n, e => { if (playing() && e.key !== 'Tab' && !(auto.contains(e.target) && (n === 'pointerdown' || [' ', 'Enter'].includes(e.key)))) halt(); }, { capture: true, passive: true }));

// Pen marks draw themselves when they scroll into view
const pen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('drawn'); pen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('mark,.ul,.circle').forEach(m => pen.observe(m));

// Page dots follow the section in the middle of the screen
const dots = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) $$('.dots a').forEach(a => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}), { rootMargin: '-50% 0px -50% 0px' });
$$('main > section:not(.case)').forEach(s => dots.observe(s));

// Clips: a tap on the still fetches the film and plays it without sound; the next tap, or leaving the slide, pauses it. A film that fails goes, and can be tried again
const away = new IntersectionObserver(es => es.forEach(e => e.isIntersecting || e.target.pause()));
$$('[data-clip]').forEach(p => {
  let film; const b = Object.assign(document.createElement('button'), { type: 'button', className: 'play', ariaLabel: 'Play clip: ' + $('img', p).alt, ariaPressed: 'false' });
  const state = () => { b.ariaPressed = String(!!film && !film.paused); };
  b.onclick = () => {
    if (!film) {
      film = Object.assign(document.createElement('video'), { src: p.dataset.clip, muted: true, loop: true, playsInline: true, onplay: state, onpause: state, onerror: () => { film.remove(); film = null; state(); } });
      b.before(film); away.observe(film);
    }
    film.paused ? film.play().catch(() => {}) : film.pause();
  };
  p.append(b);
});

// Let's Talk: the first tap fetches Cal.com's file, so nobody else loads it or gets its cookie. The tap is then repeated and Cal.com opens the calendar over the page.
// Cal.com does not stop the link itself, so that happens here. In a case study the window closes first. Without a working file (blocked, offline, 8 seconds late) the link goes to the booking page.
let file;
document.addEventListener('click', e => {
  const a = e.target.closest('[data-cal-link]'); if (!a || file === null) return;
  if (e.ctrlKey || e.metaKey || e.shiftKey) return e.stopPropagation(); // a new tab: the link alone
  e.preventDefault();
  if (shown) { e.stopPropagation(); talk = a; return close(); }
  if (file) return;
  loadCal(); file = $('script[src^="https://app.cal.com"]');
  const slow = setTimeout(() => { $('#toast').textContent = 'Opening the calendar…'; }, 400);
  const done = () => { clearTimeout(slow); clearTimeout(late); file.onload = file.onerror = null; $('#toast').textContent = ''; if (!customElements.get('cal-modal-box')) file = null; a.click(); }, late = setTimeout(done, 8000);
  file.onload = file.onerror = done;
}, true);
// Cal.com only hides a closed calendar. Left in the page, one closed while still loading opens again by itself.
document.addEventListener('close', e => { if (e.target.matches('cal-modal-box')) e.target.remove(); }, true);

// Links still waiting for their real address
let timer;
document.addEventListener('click', e => {
  const a = e.target.closest('[data-todo]'); if (!a) return;
  e.preventDefault(); $('#toast').textContent = `Not connected yet: ${a.dataset.todo}`;
  clearTimeout(timer); timer = setTimeout(() => $('#toast').textContent = '', 3000);
});
