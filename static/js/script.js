// ============ MOBILE NAV ============
(function(){
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if(!nav || !toggle || !links) return;
  const close = () => { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); };
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(nav.classList.toggle('is-open')));
  });
  links.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
  document.addEventListener('click', e => { if(nav.classList.contains('is-open') && !nav.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive:true });
  onScroll();
})();

// ============ ACTIVE NAV LINK ============
(function(){
  const items = Array.from(document.querySelectorAll('.nav__links a[href^="#"]:not(.nav__cta)'))
    .map(link => ({ link, section: document.getElementById(link.getAttribute('href').slice(1)) }))
    .filter(i => i.section);
  if(!items.length || !('IntersectionObserver' in window)) return;
  const setActive = link => items.forEach(i => {
    const on = i.link === link;
    i.link.classList.toggle('is-active', on);
    on ? i.link.setAttribute('aria-current', 'location') : i.link.removeAttribute('aria-current');
  });
  setActive(items[0].link);
  const io = new IntersectionObserver(entries => {
    const hit = entries.find(e => e.isIntersecting);
    if(hit) setActive(items.find(i => i.section === hit.target).link);
  }, { rootMargin:'-30% 0px -60% 0px' });
  items.forEach(i => io.observe(i.section));
})();

// ============ HERO SLIDER ============
// Cross-fades between the six services. Dots are real buttons; autoplay pauses on
// hover/focus, when the tab is hidden, or when scrolled away.
function initHeroSlider(){
  const hero  = document.getElementById('hero');
  const track = document.getElementById('heroTrack');
  if(!hero || !track) return;

  const INTERVAL = 3000;   // ms between slides
  const MOVE_MS  = 650;    // card-strip slide duration
  const EXPAND_MS = 950;   // card -> full-screen background
  const TEXT_OUT_MS = 380; // old text blurs out before new text blurs in
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const slideEls = Array.from(hero.querySelectorAll('.hero__slide'));
  const total = slideEls.length;
  if(total < 2) return;

  const data = slideEls.map((el, i) => ({
    title: el.dataset.title,
    desc:  el.dataset.desc,
    thumb: el.dataset.thumb,
  }));

  const content = hero.querySelector('.hero__content');
  const titleEl = document.getElementById('heroTitle');
  const descEl  = document.getElementById('heroDesc');
  const numEl   = document.getElementById('heroNum');
  const barEl   = document.getElementById('heroBar');
  const prevBtn = document.getElementById('heroPrev');
  const nextBtn = document.getElementById('heroNext');

  let current = 0;
  let timer = null;
  let busy = false;
  let paused = false;

  // "&amp;" etc. in data-* arrive decoded already, so plain text is safe
  function setText(el, txt){ el.textContent = txt; }
  function setTitle(el, txt){
    const words = txt.trim().split(/\s+/);
    el.replaceChildren();
    if(words.length > 1){
      el.append(document.createTextNode(words.slice(0, -1).join(' ') + ' '));
      el.append(document.createElement('br'));
      el.append(document.createTextNode(words[words.length - 1]));
    }else{
      el.textContent = txt;
    }
  }

  function makeCard(i){
    const d = data[i];
    const icons = ['i-cap','i-people','i-trophy','i-cal','i-rocket','i-music'];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hcard';
    b.dataset.i = i;
    b.setAttribute('aria-label', 'Show ' + d.title);
    const body = document.createElement('span');
    body.className = 'hcard__body';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + icons[i % icons.length]);
    icon.appendChild(use);
    const title = document.createElement('strong');
    title.className = 'hcard__title';
    const words = d.title.trim().split(/\s+/);
    if(words.length > 1){
      title.append(document.createTextNode(words.slice(0, -1).join(' ') + ' '));
      title.append(document.createElement('br'));
      title.append(document.createTextNode(words[words.length - 1]));
    }else{
      title.textContent = d.title;
    }
    body.appendChild(title);
    body.appendChild(icon);
    b.append(body);
    b.addEventListener('click', () => goTo(i));
    return b;
  }

  // cards are every service, starting with the active one (highlighted),
  // so the thumbnail of the current background is always visible too
  function railOrder(active){
    const out = [];
    for(let k = 0; k < total; k++) out.push((active + k) % total);
    return out;
  }
  function markActiveCard(card){
    Array.from(track.children).forEach(c => {
      c.classList.remove('is-active');
      c.removeAttribute('aria-current');
    });
    if(card){ card.classList.add('is-active'); card.setAttribute('aria-current', 'true'); }
  }
  function renderRail(active){
    track.replaceChildren(...railOrder(active).map(makeCard));
    markActiveCard(track.firstElementChild);
  }
  function stepSize(){
    const cards = track.children;
    if(cards.length > 1) return cards[1].offsetLeft - cards[0].offsetLeft;
    return cards[0] ? cards[0].offsetWidth + 18 : 0;
  }

  function setBg(i){
    slideEls.forEach((el, n) => el.classList.toggle('is-active', n === i));
  }
  function setInfo(i){
    current = i;
    setTitle(titleEl, data[i].title);
    setText(descEl, data[i].desc);
    if(numEl) setText(numEl, String(i + 1).padStart(2, '0'));
    if(barEl) barEl.style.width = ((i + 1) / total * 100) + '%';
    // replay the blur-in text entrance
    content.classList.remove('is-out');
    content.classList.remove('is-swapping');
    void content.offsetWidth;
    content.classList.add('is-swapping');
  }
  function showSlide(i){ setBg(i); setInfo(i); }

  // grow the first card into the full-screen background
  function expandCard(card, newActive){
    const box = hero.querySelector('.hero__slides');
    const hb = box.getBoundingClientRect();
    const cb = card.getBoundingClientRect();
    const ex = document.createElement('div');
    ex.className = 'hero__expander';
    const img = document.createElement('img');
    img.alt = '';
    img.src = slideEls[newActive].querySelector('img').src;
    ex.appendChild(img);
    ex.style.left = (cb.left - hb.left) + 'px';
    ex.style.top = (cb.top - hb.top) + 'px';
    ex.style.width = cb.width + 'px';
    ex.style.height = cb.height + 'px';
    ex.style.borderRadius = getComputedStyle(card).borderRadius;
    box.appendChild(ex);
    void ex.offsetWidth;
    ex.style.left = '0px'; ex.style.top = '0px';
    ex.style.width = hb.width + 'px'; ex.style.height = hb.height + 'px';
    ex.style.borderRadius = '0px';
    setTimeout(() => {
      hero.classList.add('is-instant');
      setBg(newActive);
      void hero.offsetWidth;
      ex.remove();
      requestAnimationFrame(() => hero.classList.remove('is-instant'));
    }, EXPAND_MS + 20);
  }

  function unlockAfter(ms){
    setTimeout(() => { busy = false; }, ms);
  }

  function next(){
    if(busy) return;
    busy = true;
    const old = current;
    const newActive = (current + 1) % total;

    // park the outgoing service at the end of the strip so it slides in from the right
    track.appendChild(makeCard(old));
    const step = stepSize();
    const target = track.children[1];      // the card for the service that becomes active
    markActiveCard(target);                // highlight moves to it right away
    track.style.transition = 'transform ' + MOVE_MS + 'ms cubic-bezier(.22,1,.36,1)';
    track.style.transform = 'translateX(' + (-step) + 'px)';

    if(reduceMotion){
      showSlide(newActive);
    } else {
      // 1) card grows to full screen, 2) old text blurs out, 3) new text blurs in
      expandCard(target, newActive);
      content.classList.remove('is-swapping');
      content.classList.add('is-out');
      setTimeout(() => setInfo(newActive), TEXT_OUT_MS);
    }

    setTimeout(() => {
      track.style.transition = 'none';
      track.style.transform = 'none';
      renderRail(newActive);
    }, MOVE_MS + 30);
    unlockAfter(reduceMotion ? MOVE_MS + 30 : EXPAND_MS + 60);
  }

  function prev(){
    if(busy) return;
    busy = true;
    const newActive = (current - 1 + total) % total;
    renderRail(newActive);                 // first card = the service we're returning to (active)
    const step = stepSize();
    track.style.transition = 'none';
    track.style.transform = 'translateX(' + (-step) + 'px)';
    void track.offsetWidth;
    track.style.transition = 'transform ' + MOVE_MS + 'ms cubic-bezier(.22,1,.36,1)';
    track.style.transform = 'none';
    showSlide(newActive);
    unlockAfter(MOVE_MS + 30);
  }

  function goTo(i){
    if(i === current) return;
    if(busy) return;
    busy = true;
    track.style.transition = 'none';
    track.style.transform = 'none';
    showSlide(i);
    renderRail(i);
    unlockAfter(300);
    restart();
  }

  // ---- autoplay ----
  function tick(){
    if(!paused && !document.hidden) next();
    schedule();
  }
  function schedule(){
    clearTimeout(timer);
    timer = setTimeout(tick, INTERVAL);
  }
  function restart(){ schedule(); }

  prevBtn && prevBtn.addEventListener('click', () => { prev(); restart(); });
  nextBtn && nextBtn.addEventListener('click', () => { next(); restart(); });

  // pause while the pointer / keyboard focus is on the cards or controls,
  // so a card can be clicked without it moving away
  const hold = [hero.querySelector('.hero__rail'), hero.querySelector('.hero__controls')];
  hold.forEach(el => {
    if(!el) return;
    el.addEventListener('mouseenter', () => { paused = true; });
    el.addEventListener('mouseleave', () => { paused = false; schedule(); });
    el.addEventListener('focusin',    () => { paused = true; });
    el.addEventListener('focusout',   () => { paused = false; schedule(); });
  });

  // don't burn cycles while the hero is scrolled out of view
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries => {
      entries.forEach(e => {
        paused = !e.isIntersecting;
        if(e.isIntersecting) schedule();
      });
    }, { threshold: 0.25 }).observe(hero);
  }

  // left / right arrow keys when the hero has focus
  hero.addEventListener('keydown', e => {
    if(e.key === 'ArrowRight'){ next(); restart(); }
    if(e.key === 'ArrowLeft'){ prev(); restart(); }
  });

  // init
  showSlide(0);
  renderRail(0);
  schedule();
}
initHeroSlider();


// ============ RECENT PROJECT HIGHLIGHTS ============
(function(){
  const track = document.getElementById('projectTrack');
  const prev = document.getElementById('workPrev');
  const next = document.getElementById('workNext');
  if(!track || !prev || !next) return;
  const scroll = direction => {
    const cards = Array.from(track.querySelectorAll('a'));
    if(!cards.length) return;
    const current = Math.round(track.scrollLeft / (cards[0].getBoundingClientRect().width + 18));
    const target = Math.max(0, Math.min(cards.length - 1, current + direction));
    track.scrollTo({left: cards[target].offsetLeft - track.offsetLeft, behavior:'smooth'});
  };
  prev.addEventListener('click', () => scroll(-1));
  next.addEventListener('click', () => scroll(1));
})();


// ============ GALLERY: ALL ALBUMS ============
(function(){
  const btn = document.getElementById('galleryAllBtn');
  const strip = document.querySelector('.gallery__strip');
  if(!btn || !strip) return;
  btn.addEventListener('click', () => {
    const open = strip.classList.toggle('is-expanded');
    btn.textContent = open ? 'Show less' : 'All albums';
  });
})();

// ============ GALLERY: LIGHTBOX ============
(function(){
  const strip = document.querySelector('.gallery__strip');
  if(!strip) return;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Photo viewer');
  box.innerHTML =
    '<button class="lightbox__close" type="button" aria-label="Close">&times;</button>' +
    '<button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Previous">&#10094;</button>' +
    '<figure class="lightbox__figure"><img class="lightbox__img" alt=""><figcaption class="lightbox__cap"></figcaption></figure>' +
    '<button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Next">&#10095;</button>';
  document.body.appendChild(box);
  const imgEl = box.querySelector('.lightbox__img');
  const capEl = box.querySelector('.lightbox__cap');
  let items = [], idx = 0, opener = null;

  const visible = () => Array.from(strip.querySelectorAll('.gimg')).filter(f => f.offsetParent !== null);
  const big = src => src.replace(/c_fill,w_\d+,h_\d+/, 'c_limit,w_1800');

  function show(i){
    idx = (i + items.length) % items.length;
    const img = items[idx].querySelector('img');
    if(!img) return;
    imgEl.classList.add('is-loading');
    imgEl.onload = () => imgEl.classList.remove('is-loading');
    imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = img.src; };
    imgEl.src = big(img.currentSrc || img.src);
    imgEl.alt = img.alt || '';
    capEl.textContent = (idx + 1) + ' / ' + items.length;
  }
  function open(fig){
    items = visible();
    const i = items.indexOf(fig);
    if(i < 0) return;
    opener = fig;
    show(i);
    box.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    if(window.__lenis) window.__lenis.stop();
    box.querySelector('.lightbox__close').focus();
  }
  function close(){
    box.classList.remove('is-open');
    document.body.style.overflow = '';
    if(window.__lenis) window.__lenis.start();
    imgEl.removeAttribute('src');
    if(opener) opener.focus();
  }

  strip.querySelectorAll('.gimg').forEach(f => { f.tabIndex = 0; f.setAttribute('role', 'button'); f.setAttribute('aria-label', 'Open photo'); });
  strip.addEventListener('click', e => { const f = e.target.closest('.gimg'); if(f) open(f); });
  strip.addEventListener('keydown', e => {
    if((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('gimg')){ e.preventDefault(); open(e.target); }
  });
  box.querySelector('.lightbox__close').addEventListener('click', close);
  box.querySelector('.lightbox__nav--prev').addEventListener('click', () => show(idx - 1));
  box.querySelector('.lightbox__nav--next').addEventListener('click', () => show(idx + 1));
  box.addEventListener('click', e => { if(e.target === box) close(); });
  document.addEventListener('keydown', e => {
    if(!box.classList.contains('is-open')) return;
    if(e.key === 'Escape') close();
    else if(e.key === 'ArrowLeft') show(idx - 1);
    else if(e.key === 'ArrowRight') show(idx + 1);
  });
  let x0 = null;
  box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive:true });
  box.addEventListener('touchend', e => {
    if(x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if(Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    x0 = null;
  });
})();

/* Contact form -> EmailJS (unchanged behaviour) */
const form = document.querySelector('.contact-form');
if(form){
  const status = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');

  /* Event date: today or later only */
  const dateInput = form.querySelector('input[name="event_date"]');
  const todayStr = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); /* local date, not UTC */
    return d.toISOString().split('T')[0];
  };
  const checkDate = () => {
    if(!dateInput) return true;
    dateInput.min = todayStr();
    if(dateInput.value && dateInput.value < dateInput.min){
      dateInput.setCustomValidity('Please choose today or a future date.');
      return false;
    }
    dateInput.setCustomValidity('');
    return true;
  };
  /* Phone: exactly 10 digits */
  const phoneInput = form.querySelector('input[name="phone"]');
  const checkPhone = () => {
    if(!phoneInput) return true;
    phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10); /* digits only */
    if(phoneInput.value.length !== 10){
      phoneInput.setCustomValidity('Contact number must be exactly 10 digits.');
      return false;
    }
    phoneInput.setCustomValidity('');
    return true;
  };
  if(phoneInput) phoneInput.addEventListener('input', checkPhone);
  if(dateInput){
    dateInput.min = todayStr();
    dateInput.addEventListener('input', checkDate);
    dateInput.addEventListener('change', checkDate);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if(form.website && form.website.value) return; /* bot */
    checkDate();
    checkPhone();
    if(!form.reportValidity()) return;

    const label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = 'Sending…';
    try{
      await emailjs.sendForm('service_5lophjf', 'template_udnu8km', form, {publicKey:'OWYN_oXM6TeZTPDf-'});
      status.className = 'form-status is-visible success';
      status.textContent = 'Thank you! Your message has been sent.';
      form.reset();
    }catch(err){
      status.className = 'form-status is-visible error';
      status.textContent = 'Could not send. Please try again.';
    }finally{
      button.disabled = false;
      button.innerHTML = label;
    }
  });
}

// ============ SERVICES: hover a row, preview the photo ============
(function(){
  const rows = Array.from(document.querySelectorAll('.sv__row'));
  const imgs = Array.from(document.querySelectorAll('.sv__preview img'));
  if(!rows.length || !imgs.length) return;
  const set = i => {
    imgs.forEach((im, n) => im.classList.toggle('is-on', n === i));
    rows.forEach((r, n) => r.classList.toggle('is-active', n === i));
  };
  rows.forEach((r, i) => { r.addEventListener('mouseenter', () => set(i)); r.addEventListener('focus', () => set(i)); });
  set(0);
})();
