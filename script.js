/* ============================================================
   RAVIK — Kinetic UI, Telemetry Map & Config Logic
   Update RAVIK_CONFIG once contact & vehicle details are ready
   ============================================================ */

const RAVIK_CONFIG = {
  brand: 'RAVIK',
  owner: 'Vicky Kumar Sah',
  phoneDisplay: '+91 88826 58843',
  whatsappNumber: '918882658843',
  email: 'kumar.vicky2000@gmail.com',
  address: 'Ghitorni, Mehrauli-Gurgaon Road, Near Gurukul Library, New Delhi, Delhi 110030'
};

const DELHI_HUB = { x: 348, y: 198 };

const NCR_GRID = {
  delhi: {
    x: 348, y: 198,
    name: 'Delhi [NCT Hub]',
    select: 'Delhi',
    corridor: 'Central Dispatch Core',
    hw: 'Ring Rd / NH-44 / NH-48',
    mode: 'Multi-Drop & Same-Day FTL',
    desc: 'City showrooms, industrial estates & airport cargo feeders. Experienced with Delhi no-entry windows and tight society unloading.',
    zones: ['Okhla', 'Mundka', 'Ghevra', 'Patparganj', 'Dwarka', 'Naraina']
  },
  gurugram: {
    x: 296, y: 256,
    name: 'Gurugram / Manesar',
    select: 'Gurugram / Manesar',
    corridor: 'NH-48 South-West Corridor',
    hw: 'NH-48 / KMP / Dwarka Expwy',
    mode: 'Contracts & Same-Day FTL',
    desc: 'Prime consumption & warehousing belt linking corporate showrooms, 3PL hubs, and IMT Manesar factory gates with daily dependable dispatch.',
    zones: ['IMT Manesar', 'Bilaspur', 'Kherki Daula', 'Garhi Harsaru', 'Udyog Vihar']
  },
  faridabad: {
    x: 392, y: 294,
    name: 'Faridabad & Palwal',
    select: 'Faridabad',
    corridor: 'NH-19 South-East Corridor',
    hw: 'NH-19 / KMP / EPE',
    mode: 'Industrial & Factory FTL',
    desc: 'Heavy manufacturing belt connecting Faridabad Sector 27C, IMT & Ballabgarh plants straight into Palwal and South Delhi warehouses.',
    zones: ['IMT Faridabad', 'Sector 27C', 'Ballabgarh', 'Palwal Zone']
  },
  noida: {
    x: 484, y: 240,
    name: 'Noida & Gr. Noida',
    select: 'Noida / Gr. Noida',
    corridor: 'East NCR & Yamuna Belt',
    hw: 'DND / EPE / Yamuna Expwy',
    mode: 'Showroom & Warehouse Runs',
    desc: 'Electronics, furniture, D2C & fulfillment belt connecting Noida industrial sectors to Greater Noida and Dadri ICD.',
    zones: ['Sec 62 / 63 / 64', 'Surajpur', 'Greater Noida', 'Dadri ICD']
  },
  ghaziabad: {
    x: 472, y: 158,
    name: 'Ghaziabad',
    select: 'Ghaziabad',
    corridor: 'NH-9 / DME East Corridor',
    hw: 'NH-9 / Delhi-Meerut Expwy',
    mode: 'Bulk Stock & Factory Runs',
    desc: 'High-volume industrial and wholesale hub serving Sahibabad, Site IV, Loni & Bulandshahr Rd factories feeding East Delhi & Noida.',
    zones: ['Sahibabad', 'Site IV Indl.', 'Loni Belt', 'NH-9 Godowns']
  },
  bhiwadi: {
    x: 268, y: 320,
    name: 'Bhiwadi & Dharuhera',
    select: 'Bhiwadi',
    corridor: 'NH-48 / Rajasthan Rim',
    hw: 'NH-48 / Bhiwadi-Alwar Rd',
    mode: 'Contract Plant Dispatch',
    desc: 'Major Haryana–Rajasthan factory cluster built for scheduled daily plant-to-warehouse movement into Gurugram, Delhi & Faridabad.',
    zones: ['RIICO Area', 'Khushkhera', 'Tapukara', 'Dharuhera', 'Alwar Bypass']
  },
  alwar: {
    x: 242, y: 388,
    name: 'Alwar Belt',
    select: 'Alwar',
    corridor: 'Extended South-West Rim',
    hw: 'NH-248A / DME Link',
    mode: 'Point-to-Point FTL',
    desc: 'Direct regional haulage connecting Alwar MIA, Tijara & Neemrana feeders back into Manesar, Gurugram & Delhi godowns.',
    zones: ['MIA Alwar', 'Tijara', 'Neemrana Link', 'Bhiwadi-Alwar Rd']
  },
  sonipat: {
    x: 342, y: 128,
    name: 'Sonipat / Kundli',
    select: 'Sonipat / Kundli',
    corridor: 'NH-44 North NCR Corridor',
    hw: 'NH-44 / KMP / UER-II',
    mode: 'Large Warehouse Transfers',
    desc: 'One of NCR’s fastest-growing Grade-A warehousing hubs connecting Kundli & Rai HSIIDC cleanly across North and West Delhi.',
    zones: ['Kundli Indl.', 'Rai HSIIDC', 'Murthal', 'Nathupur']
  },
  panipat: {
    x: 334, y: 54,
    name: 'Panipat',
    select: 'Panipat',
    corridor: 'NH-44 North Industrial Link',
    hw: 'NH-44 (GT Karnal Rd)',
    mode: 'Textile & Furniture FTL',
    desc: 'Dedicated runs for textile, furnishing & handloom units shipping directly into Delhi showrooms, Noida & Gurugram hubs.',
    zones: ['Sector 29 HUDA', 'Sanoli Rd', 'Samalkha Link', 'Textile Godowns']
  },
  rohtak: {
    x: 220, y: 146,
    name: 'Rohtak',
    select: 'Rohtak',
    corridor: 'NH-9 West Haryana Corridor',
    hw: 'NH-9 / NH-352',
    mode: 'Regional B2B Dispatch',
    desc: 'Scheduled commercial goods linking IMT Rohtak & wholesale hubs smoothly to Bahadurgarh, West Delhi & Gurugram.',
    zones: ['IMT Rohtak', 'Hisar Rd Indl.', 'Sampla Link']
  },
  jhajjar: {
    x: 216, y: 218,
    name: 'Jhajjar & Bahadurgarh',
    select: 'Jhajjar',
    corridor: 'KMP West Logistics Spine',
    hw: 'KMP Expwy / NH-9 / NH-352',
    mode: 'Mega Warehouse FTL',
    desc: 'Fast-rising mega-warehousing parks around Luhari, Badli & Bahadurgarh with KMP routing that bypasses central Delhi traffic.',
    zones: ['Luhari Parks', 'Bahadurgarh', 'Badli Indl.', 'KMP West']
  },
  rewari: {
    x: 188, y: 308,
    name: 'Rewari',
    select: 'Rewari',
    corridor: 'NH-48 / ICD Rewari Belt',
    hw: 'NH-48 / NH-352 / DMIC',
    mode: 'Factory & ICD Feeder',
    desc: 'Serving auto-component suppliers, Bawal HSIIDC plants & ICD container feeders along the Delhi–Jaipur corridor.',
    zones: ['Rewari Indl.', 'Bawal HSIIDC', 'ICD Rewari', 'Dharuhera Link']
  },
  bhiwani: {
    x: 94, y: 158,
    name: 'Bhiwani',
    select: 'Bhiwani',
    corridor: 'West Haryana Regional Link',
    hw: 'NH-148B / NH-709E',
    mode: 'Scheduled FTL Runs',
    desc: 'Direct road movement for wholesale, FMCG, textile & commercial freight connecting Bhiwani back into Rohtak, Jhajjar & Delhi NCR.',
    zones: ['Bhiwani Indl.', 'Rohtak Rd Belt', 'Dadri Link']
  }
};

const FLEET_DATA = {
  ace: {
    sub: 'Class 01 / Closed-Body Mini Truck',
    title: 'Tata Ace Closed Body',
    count: '09',
    countLbl: 'Closed-Body Units',
    size: '~7ft Closed Body',
    load: 'Up to 750–900 kg*',
    use: 'Furniture & Retail',
    avail: 'Spot / Monthly',
    selectVal: 'Tata Ace (9 Units Available)'
  },
  bolero: {
    sub: 'Class 02 / Closed-Body Heavy Pickup',
    title: 'Bolero Pik-Up Closed',
    count: '01',
    countLbl: 'Closed-Body Unit',
    size: '~8ft Closed Body',
    load: 'Up to 1.2–1.7 Ton*',
    use: 'Warehouse & Highway',
    avail: 'Spot / Monthly',
    selectVal: 'Bolero Pik-Up (1 Unit)'
  },
  container: {
    sub: 'Class 03 / Closed-Body Highway FTL',
    title: '14ft & 17ft Container',
    count: 'FTL',
    countLbl: 'Weather-Safe Closed',
    size: '14ft & 17ft Closed',
    load: '3.5 – 5 Ton Class*',
    use: 'Bulk Warehouse FTL',
    avail: 'On-Demand / Contract',
    selectVal: '14ft / 17ft Closed Container'
  },
  cab: {
    sub: 'Class 04 / Executive & Site Visit',
    title: 'Maruti Suzuki Dzire',
    count: '01',
    countLbl: 'Dedicated AC Cab',
    size: '4 Pax + AC Sedan',
    load: 'Audits / Docs',
    use: 'Site & Client Visits',
    avail: 'On-Call NCR',
    selectVal: 'Maruti Suzuki Dzire Cab (1 Unit)'
  }
};

document.addEventListener('DOMContentLoaded', () => {
  applyConfig();
  initScrollUI();
  initMobileDrawer();
  initReveals();
  initCounters();
  initNcrRadar();
  initServiceRows();
  initFleetSwitcher();
  initFaq();
  initQuoteConsole();
  initReactBitsCraft();
});

function buildWaUrl(msg) {
  const num = (RAVIK_CONFIG.whatsappNumber || '').replace(/\D/g, '');
  if (!num) return '';
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
}

function applyConfig() {
  document.querySelectorAll('[data-phone-text]').forEach(el => {
    el.textContent = RAVIK_CONFIG.phoneDisplay;
  });
  const email = document.getElementById('c-email');
  if (email) email.textContent = RAVIK_CONFIG.email;
  const yard = document.getElementById('c-yard');
  if (yard) yard.textContent = RAVIK_CONFIG.address;

  const wa = buildWaUrl(`Hello ${RAVIK_CONFIG.owner}, I visited the ${RAVIK_CONFIG.brand} website and want to discuss Delhi NCR transport / warehouse contracts.`);
  if (wa) {
    document.querySelectorAll('[data-wa-link]').forEach(el => {
      el.setAttribute('href', wa);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    });
  }
}

/* Scroll Progress Rail + Sticky Nav + Hero Parallax */
function initScrollUI() {
  const bar = document.getElementById('scroll-progress');
  const nav = document.getElementById('site-nav');
  const heroBg = document.getElementById('hero-parallax');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ticking = false;

  const update = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar && max > 0) bar.style.transform = `scaleX(${Math.min(1, y / max)})`;
    nav?.classList.toggle('is-scrolled', y > 48);
    if (heroBg && !reduced && y < window.innerHeight * 1.2) {
      heroBg.style.transform = `translate3d(0, ${y * 0.16}px, 0)`;
    }
    ticking = false;
  };

  update();
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });

  // Highlight current page in top nav
  const pageName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  document.querySelectorAll('.nav-menu a').forEach(a => {
    const href = (a.getAttribute('href') || '').toLowerCase();
    a.classList.toggle('is-active', href === pageName || (pageName === '' && href === 'index.html'));
  });
}

function initMobileDrawer() {
  const btn = document.getElementById('hamburger');
  const close = document.getElementById('drawer-close');
  const overlay = document.getElementById('drawer-overlay');
  if (!btn || !overlay) return;

  const setOpen = open => {
    overlay.classList.toggle('is-open', open);
    overlay.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };

  btn.addEventListener('click', () => setOpen(true));
  close?.addEventListener('click', () => setOpen(false));
  overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
}

/* Scroll Reveals + Curtain Image Reveals */
function initReveals() {
  const els = document.querySelectorAll('.rv, .js-curtain');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) {
    els.forEach(e => e.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  els.forEach(e => io.observe(e));
}

/* Hero Metric Count-Up */
function initCounters() {
  const counters = document.querySelectorAll('.counter[data-target]');
  if (!counters.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  counters.forEach(el => {
    const target = Number(el.dataset.target);
    if (reduced) { el.textContent = target; return; }
    const start = performance.now();
    const dur = 1050;
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(eased * target);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* Interactive Dark Radar NCR Map + Animated Corridor Beam */
function initNcrRadar() {
  const nodes = document.querySelectorAll('.radar-node[data-city]');
  const routeBtns = document.querySelectorAll('.route-btn[data-city]');
  const beam = document.getElementById('active-beam');
  const corridor = document.getElementById('b-corridor');
  const cityEl = document.getElementById('b-city');
  const descEl = document.getElementById('b-desc');
  const hwEl = document.getElementById('b-hw');
  const modeEl = document.getElementById('b-mode');
  const zonesEl = document.getElementById('b-zones');
  const bookBtn = document.getElementById('b-book-btn');

  if (!nodes.length || !cityEl) return;

  let current = 'gurugram';

  const select = key => {
    const data = NCR_GRID[key];
    if (!data) return;
    current = key;

    nodes.forEach(n => n.classList.toggle('is-active', n.dataset.city === key));
    routeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.city === key));

    if (beam) {
      if (key === 'delhi') {
        beam.setAttribute('d', `M${DELHI_HUB.x - 1} ${DELHI_HUB.y} L${DELHI_HUB.x + 1} ${DELHI_HUB.y}`);
      } else {
        beam.setAttribute('d', `M${DELHI_HUB.x} ${DELHI_HUB.y} L${data.x} ${data.y}`);
      }
    }

    corridor.textContent = data.corridor;
    cityEl.textContent = data.name;
    descEl.textContent = data.desc;
    hwEl.textContent = data.hw;
    modeEl.textContent = data.mode;
    zonesEl.innerHTML = data.zones.map(z => `<span class="board-zone">${z}</span>`).join('');
    bookBtn.innerHTML = `Book From ${data.select.split(' / ')[0]} <span class="arrow">↗</span>`;
  };

  nodes.forEach(n => {
    n.addEventListener('click', () => select(n.dataset.city));
    n.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(n.dataset.city);
      }
    });
  });

  routeBtns.forEach(b => b.addEventListener('click', () => select(b.dataset.city)));

  bookBtn?.addEventListener('click', () => {
    const data = NCR_GRID[current];
    if (!data) return;
    window.location.href = `contact.html?pickup=${encodeURIComponent(data.select)}`;
  });
}

/* Service Row Click → Navigate to Quote Console with pre-selected service */
function initServiceRows() {
  document.querySelectorAll('.s-row[data-jump-service]').forEach(row => {
    row.addEventListener('click', () => {
      const service = row.dataset.jumpService;
      window.location.href = `contact.html?service=${encodeURIComponent(service)}`;
    });
  });
}

/* Split-Screen Fleet Switcher */
function initFleetSwitcher() {
  const tabs = document.querySelectorAll('.fp-tab[data-fleet]');
  const imgs = document.querySelectorAll('.fleet-stage__img[data-img]');
  const sub = document.getElementById('hud-sub');
  const cls = document.getElementById('hud-class');
  const cnt = document.getElementById('hud-count');
  const cntLbl = document.getElementById('hud-count-lbl');
  const spSize = document.getElementById('sp-size');
  const spLoad = document.getElementById('sp-load');
  const spUse = document.getElementById('sp-use');
  const spAvail = document.getElementById('sp-avail');
  const enquire = document.getElementById('fleet-enquire-btn');

  if (!tabs.length || !cls) return;

  let activeFleet = 'ace';

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.fleet;
      const d = FLEET_DATA[key];
      if (!d) return;
      activeFleet = key;

      tabs.forEach(t => t.classList.toggle('is-active', t === tab));
      imgs.forEach(img => img.classList.toggle('is-active', img.dataset.img === key));

      sub.textContent = d.sub;
      cls.textContent = d.title;
      cnt.textContent = d.count;
      cntLbl.textContent = d.countLbl;
      spSize.textContent = d.size;
      spLoad.textContent = d.load;
      spUse.textContent = d.use;
      spAvail.textContent = d.avail;
    });
  });

  enquire?.addEventListener('click', () => {
    const d = FLEET_DATA[activeFleet];
    if (!d) return;
    const params = new URLSearchParams({ vehicle: d.selectVal });
    if (activeFleet === 'cab') params.set('service', 'Corporate Cab Booking');
    window.location.href = `contact.html?${params.toString()}`;
  });
}

/* FAQ Accordion */
function initFaq() {
  const items = document.querySelectorAll('.faq-item');
  if (!items.length) return;
  items.forEach(item => {
    const btn = item.querySelector('.faq-q');
    const panel = item.querySelector('.faq-a');
    btn.addEventListener('click', () => {
      const open = item.classList.contains('is-open');
      items.forEach(o => {
        o.classList.remove('is-open');
        o.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
        o.querySelector('.faq-a').style.maxHeight = null;
      });
      if (!open) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        panel.style.maxHeight = panel.scrollHeight + 'px';
      }
    });
  });
}

/* Quote Dispatch Console (with URL query param pre-filling) */
function initQuoteConsole() {
  const form = document.getElementById('quote-form');
  if (!form) return;

  // Read cross-page query parameters
  const params = new URLSearchParams(window.location.search);
  const prePickup = params.get('pickup');
  const preDrop = params.get('drop');
  const preService = params.get('service');
  const preVehicle = params.get('vehicle');

  if (prePickup) document.getElementById('q-pickup').value = prePickup;
  if (preDrop) document.getElementById('q-drop').value = preDrop;
  if (preService) document.getElementById('q-service').value = preService;
  if (preVehicle) document.getElementById('q-vehicle').value = preVehicle;

  const out = document.getElementById('ticket-out');
  const pre = document.getElementById('ticket-pre');
  const tid = document.getElementById('ticket-id');
  const copy = document.getElementById('copy-ticket');
  const waLink = document.getElementById('ticket-wa-link');
  const directWa = document.getElementById('quote-wa-direct');

  let lastMsg = '';

  const check = (id, ok) => {
    document.getElementById(id)?.classList.toggle('has-error', !ok);
    return ok;
  };

  const makeTicket = () => {
    const company = document.getElementById('q-company').value.trim();
    const phone = document.getElementById('q-phone').value.trim();
    const pickup = document.getElementById('q-pickup').value;
    const drop = document.getElementById('q-drop').value;
    const service = document.getElementById('q-service').value;
    const vehicle = document.getElementById('q-vehicle').value;
    const notes = document.getElementById('q-notes').value.trim();

    const ok = check('cf-company', company.length >= 2)
      & check('cf-phone', phone.replace(/\D/g, '').length >= 10)
      & check('cf-pickup', Boolean(pickup))
      & check('cf-drop', Boolean(drop));
    if (!ok) return null;

    const code = 'RVK-' + Math.floor(1000 + Math.random() * 9000);
    const text = [
      `RAVIK DISPATCH INQUIRY [${code}]`,
      `==============================`,
      `CLIENT    : ${company}`,
      `PHONE     : ${phone}`,
      `LANE      : ${pickup} -> ${drop}`,
      `TYPE      : ${service}`,
      `VEHICLE   : ${vehicle}`,
      notes ? `CARGO     : ${notes}` : null
    ].filter(Boolean).join('\n');

    return { code, text };
  };

  const render = data => {
    lastMsg = data.text;
    tid.textContent = data.code;
    pre.textContent = data.text;
    out.classList.add('is-visible');
    const url = buildWaUrl(data.text);
    if (url) {
      waLink.setAttribute('href', url);
      waLink.setAttribute('target', '_blank');
      waLink.setAttribute('rel', 'noopener');
      waLink.textContent = 'Open WhatsApp';
    } else {
      waLink.setAttribute('href', '#quote');
      waLink.textContent = 'Set WA # in script.js';
    }
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = makeTicket();
    if (data) render(data);
  });

  directWa?.addEventListener('click', () => {
    const data = makeTicket();
    if (!data) return;
    render(data);
    const url = buildWaUrl(data.text);
    if (url) window.open(url, '_blank', 'noopener');
  });

  copy?.addEventListener('click', async () => {
    if (!lastMsg) return;
    try {
      await navigator.clipboard.writeText(lastMsg);
      const old = copy.textContent;
      copy.textContent = 'Copied ✓';
      setTimeout(() => (copy.textContent = old), 1600);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
      copy.textContent = 'Press Ctrl+C';
    }
  });

  ['q-company', 'q-phone', 'q-pickup', 'q-drop'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => el.closest('.cf-field')?.classList.remove('has-error'));
    el?.addEventListener('change', () => el.closest('.cf-field')?.classList.remove('has-error'));
  });
}

/* React Bits-inspired motion craft: SpotlightCard, SplitFlap board settle, subtle Magnetic CTA */
function initReactBitsCraft() {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  // 1. SpotlightCard pointer-tracked radial glow
  if (canHover) {
    document.querySelectorAll('.portal-card, .fstrip-card, .step-cell').forEach(card => {
      card.addEventListener('pointermove', e => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }, { passive: true });
    });

    // 2. Subtle magnetic pull on primary CTA buttons (max ±4px, keeps layout stable)
    document.querySelectorAll('.btn-sharp--vermilion, .btn-sharp--white').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const rect = btn.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width - 0.5) * 7;
        const y = ((e.clientY - rect.top) / rect.height - 0.5) * 5;
        btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }, { passive: true });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // 3. SplitFlap-style crisp departure board settle when NCR city changes
  ['b-city', 'b-hw', 'b-mode'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const mo = new MutationObserver(() => {
      el.classList.remove('board-flap');
      void el.offsetWidth;
      el.classList.add('board-flap');
    });
    mo.observe(el, { childList: true });
  });

  // 4. Scroll-linked word-by-word opacity reveal on key manifesto copy
  const targets = document.querySelectorAll('.ws-lead, .owner-bio');
  if (!targets.length) return;

  targets.forEach(el => {
    if (el.dataset.msSplit === '1') return;
    el.dataset.msSplit = '1';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.textContent.trim()) textNodes.push(node);
    }
    textNodes.forEach(tn => {
      const frag = document.createDocumentFragment();
      const parts = tn.textContent.split(/(\s+)/);
      parts.forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement('span');
          span.className = 'ms-word';
          span.textContent = part;
          frag.appendChild(span);
        }
      });
      tn.parentNode.replaceChild(frag, tn);
    });
  });

  const updateWords = () => {
    const vh = window.innerHeight || 800;
    targets.forEach(el => {
      const rect = el.getBoundingClientRect();
      const words = el.querySelectorAll('.ms-word');
      if (!words.length) return;
      const start = vh * 0.9;
      const end = vh * 0.35;
      const progress = Math.max(0, Math.min(1, (start - rect.top) / (start - end)));
      const litCount = Math.round(progress * words.length);
      words.forEach((w, idx) => {
        w.classList.toggle('is-lit', idx < litCount);
      });
    });
  };

  let wordTick = false;
  updateWords();
  window.addEventListener('scroll', () => {
    if (!wordTick) {
      wordTick = true;
      requestAnimationFrame(() => {
        updateWords();
        wordTick = false;
      });
    }
  }, { passive: true });
}
