/* KTM motion layer: Lenis smooth scroll + GSAP ScrollTrigger.
   If the libraries fail to load or the visitor prefers reduced motion, nothing here runs
   and the page simply stays fully visible. */
(function(){
  if(!window.gsap || !window.ScrollTrigger || !window.Lenis) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const root = document.documentElement;
  const $ = (s, c) => Array.from((c || document).querySelectorAll(s));
  gsap.registerPlugin(ScrollTrigger);
  root.classList.add('has-motion');

  /* ---------- Lenis ---------- */
  const lenis = new Lenis({ duration:1.15, easing:t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  const navH = () => parseFloat(getComputedStyle(root).getPropertyValue('--nav-h')) || 70;
  $('a[href^="#"]').forEach(a => {
    const id = a.getAttribute('href');
    if(id.length < 2) return;
    a.addEventListener('click', e => {
      const el = document.querySelector(id);
      if(!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: id === '#hero' ? 0 : -navH() + 2, duration:1.5 });
    });
  });

  /* ---------- nav hides on scroll down, returns on scroll up ---------- */
  const nav = document.getElementById('nav');
  lenis.on('scroll', ({ direction, scroll }) => {
    if(nav) nav.classList.toggle('is-hidden', direction === 1 && scroll > 400 && !nav.classList.contains('is-open'));
  });

  /* ---------- progress bar ---------- */
  gsap.to('.progress', { scaleX:1, ease:'none', scrollTrigger:{ start:0, end:'max', scrub:.2 } });

  /* ---------- word-mask headline reveal ---------- */
  function split(el){
    const t = el.textContent.trim();
    el.setAttribute('aria-label', t);
    el.innerHTML = t.split(/\s+/).map(w => '<span class="w" aria-hidden="true"><span>' + w + '</span></span>').join(' ');
    return $('.w>span', el);
  }

  /* ---------- hero intro ---------- */
  const hero = document.getElementById('hero');
  if(hero){
    const words = split(hero.querySelector('h1'));
    gsap.set(words, { yPercent:115 });
    gsap.timeline({ delay:.2, defaults:{ ease:'power4.out' } })
      .from('.hero .eyebrow', { autoAlpha:0, x:-24, duration:.9 }, 0)
      .to(words, { yPercent:0, duration:1.2, stagger:.09 }, .1)
      .from('.hero__sub', { autoAlpha:0, y:26, duration:1 }, .6)
      .from('.hero__actions .btn', { autoAlpha:0, y:26, duration:.9, stagger:.1 }, .75)
      .from('.hero__foot', { autoAlpha:0, duration:1 }, 1.1);
    gsap.to('.hero__slides', { y:() => hero.offsetHeight * .09, ease:'none',
      scrollTrigger:{ trigger:hero, start:'top top', end:'bottom top', scrub:true } });
    gsap.to('.hero__inner', { yPercent:-14, opacity:.05, ease:'none',
      scrollTrigger:{ trigger:hero, start:'top top', end:'70% top', scrub:true } });
  }

  /* ---------- headings ---------- */
  $('.services h2, .about h2, #expertise h3, .gallery h2, .cta h2, .contact h2').forEach(h => {
    const words = split(h);
    gsap.set(words, { yPercent:115 });
    ScrollTrigger.create({ trigger:h, start:'top 88%', once:true,
      onEnter:() => gsap.to(words, { yPercent:0, duration:1.1, ease:'power4.out', stagger:.07 }) });
  });
  const introHeading = document.querySelector('.intro h2');
  if(introHeading){
    const words = split(introHeading);
    gsap.set(words, { yPercent:115 });
    ScrollTrigger.create({ trigger:introHeading, start:'top 72%', once:true,
      onEnter:() => gsap.to(words, { yPercent:0, duration:1.1, ease:'power4.out', stagger:.07 }) });
  }

  /* ---------- fade-ups ---------- */
  const rise = (sel, opts) => {
    const els = $(sel);
    if(!els.length) return;
    gsap.set(els, { autoAlpha:0, y:(opts && opts.y) || 34 });
    ScrollTrigger.batch(els, { start:(opts && opts.start) || 'top 90%', once:true,
      onEnter:b => gsap.to(b, { autoAlpha:1, y:0, duration:1, ease:'power3.out', stagger:(opts && opts.stagger) || .1,
        onComplete:() => gsap.set(b, { clearProps:'all' }) }) });
  };
  rise('.eyebrow:not(.hero .eyebrow), .intro__body, .about__text p:not(.eyebrow), .about__text .btn, .cta p, .cta .btn, .contact__lead, .gallery__head .btn');
  rise('.intro__lead', { start:'top 78%' });
  rise('.sv__row', { y:40, stagger:.08 });
  rise('.exp li', { y:50, stagger:.08 });
  rise('.proj a', { y:50, stagger:.14 });
  rise('.gimg:not(.gimg--extra)', { y:40, stagger:.05 });
  rise('.contact__info li, .contact__form > *', { y:28, stagger:.06 });

  /* ---------- parallax inside frames ---------- */
  const para = (img, trigger, amt) => gsap.fromTo(img, { yPercent:-amt, scale:1.2 }, { yPercent:amt, scale:1.2, ease:'none',
    scrollTrigger:{ trigger, start:'top bottom', end:'bottom top', scrub:true } });
  $('.proj a').forEach(c => para(c.querySelector('img'), c, 7));
  const photo = document.querySelector('.about__photo');
  if(photo){
    para(photo.querySelector('img'), photo, 6);
    gsap.from(photo, { clipPath:'inset(0 100% 0 0)', duration:1.5, ease:'power4.out', scrollTrigger:{ trigger:photo, start:'top 85%', once:true } });
  }
  const ctaImg = document.querySelector('.cta > img');
  if(ctaImg) para(ctaImg, '.cta', 10);

  /* ---------- magnetic buttons (mouse only) ---------- */
  if(fine){
    $('.btn--red, .btn--ghost').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        gsap.to(b, { x:(e.clientX - r.left - r.width / 2) * .25, y:(e.clientY - r.top - r.height / 2) * .35, duration:.4, ease:'power3.out' });
      });
      b.addEventListener('mouseleave', () => gsap.to(b, { x:0, y:0, duration:.7, ease:'elastic.out(1,.4)' }));
    });
  }

  /* ---------- layout changes ---------- */
  window.addEventListener('load', () => ScrollTrigger.refresh());
  const all = document.getElementById('galleryAllBtn');
  if(all) all.addEventListener('click', () => setTimeout(() => ScrollTrigger.refresh(), 60));
})();
