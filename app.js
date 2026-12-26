(() => {
  const progressFill = document.getElementById('scroll-progress');
  const chapterNum = document.getElementById('chapter-num');
  const chapterLabel = document.getElementById('chapter-label');
  const sections = [...document.querySelectorAll('section[data-chapter]')];
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  // ==================== Scroll Progress & Chapter Tracker ====================
  function updateScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
    progressFill.style.width = `${pct.toFixed(1)}%`;

    let active = sections[0];
    const probe = scrollTop + window.innerHeight * 0.35;
    for (const sec of sections) {
      if (sec.offsetTop <= probe) active = sec;
    }
    if (active) {
      chapterNum.textContent = active.dataset.chapter;
      chapterLabel.textContent = active.dataset.label;
    }
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  // ==================== Reveal on Scroll ====================
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  // ==================== Interactive 3D Coverflow ====================
  const stage = document.getElementById('coverflow-stage');
  const items = [...stage.querySelectorAll('.cf-item')];
  const tagEl = document.getElementById('cf-tag');
  const descEl = document.getElementById('cf-desc');
  const dotsWrap = document.getElementById('cf-dots');
  let current = 2; // Start on dramatic Now Playing (Trapped) screen
  let autoTimer = null;

  items.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'cf-dot';
    dot.setAttribute('aria-label', `Show screen ${i + 1}`);
    dot.addEventListener('click', () => {
      current = i;
      renderCoverflow();
      restartAuto();
    });
    dotsWrap.appendChild(dot);
  });
  const dots = [...dotsWrap.querySelectorAll('.cf-dot')];

  function renderCoverflow() {
    const n = items.length;
    const isNarrow = window.innerWidth < 560;
    const gap = isNarrow ? 132 : 185;

    items.forEach((item, i) => {
      let diff = i - current;
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;

      const abs = Math.abs(diff);
      const tx = diff * gap;
      const tz = -abs * (isNarrow ? 95 : 120);
      const ry = diff * (isNarrow ? -24 : -26);
      const sc = Math.max(0.72, 1 - abs * 0.12);
      const op = abs > 2 ? 0 : abs === 2 ? 0.34 : abs === 1 ? 0.72 : 1;

      item.style.transform = `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${sc})`;
      item.style.opacity = String(op);
      item.style.zIndex = String(10 - abs);
      item.style.filter = abs === 0 ? 'none' : `brightness(${Math.max(0.55, 1 - abs * 0.22)})`;
      item.style.pointerEvents = abs <= 2 ? 'auto' : 'none';
    });

    const active = items[current];
    tagEl.textContent = active.dataset.tag;
    descEl.textContent = active.dataset.desc;
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function step(dir) {
    current = (current + dir + items.length) % items.length;
    renderCoverflow();
  }

  function restartAuto() {
    clearInterval(autoTimer);
    if (document.body.classList.contains('surreal-on')) {
      autoTimer = setInterval(() => step(1), 4200);
    }
  }

  document.getElementById('cf-prev').addEventListener('click', () => { step(-1); restartAuto(); });
  document.getElementById('cf-next').addEventListener('click', () => { step(1); restartAuto(); });

  items.forEach((item, i) => {
    item.addEventListener('click', () => {
      if (i !== current) {
        current = i;
        renderCoverflow();
        restartAuto();
      }
    });
  });

  // Touch swipe support for smooth mobile carousel
  let touchStartX = null;
  stage.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    clearInterval(autoTimer);
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    touchStartX = null;
    restartAuto();
  }, { passive: true });

  window.addEventListener('resize', renderCoverflow);
  renderCoverflow();
  restartAuto();

  // ==================== Subtle 3D Tilt on Cards ====================
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      if (!document.body.classList.contains('surreal-on') || e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-2px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });

  // ==================== SURREAL Ambient Toggle ====================
  const surrealBtn = document.getElementById('surreal-toggle');
  const surrealLabel = document.getElementById('surreal-label');
  surrealBtn.addEventListener('click', () => {
    const on = document.body.classList.toggle('surreal-on');
    surrealBtn.setAttribute('aria-pressed', String(on));
    surrealLabel.textContent = on ? 'SURREAL · on' : 'SURREAL · off';
    restartAuto();
    showToast(on ? 'Surreal 3D motion ON' : 'Calm minimal mode ON');
  });

  // ==================== Share / Copy Link & Download Feedback ====================
  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'wavr — Download for Android (v2.7.0)',
          text: 'Download wavr Android APK — 320kbps full Indian & global songs, true offline downloads & synced lyrics.',
          url,
        });
        return;
      } catch {
        // User cancelled or fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Download link copied!');
    } catch {
      showToast('Link ready to share!');
    }
  }

  document.getElementById('share-nav-btn')?.addEventListener('click', handleShare);
  document.getElementById('copy-link-hero')?.addEventListener('click', handleShare);
  document.getElementById('copy-link-footer')?.addEventListener('click', handleShare);

  document.querySelectorAll('[data-download-trigger]').forEach((el) => {
    el.addEventListener('click', () => {
      showToast('Downloading wavr-v2.7.apk (501 KB)...');
    });
  });
})();
