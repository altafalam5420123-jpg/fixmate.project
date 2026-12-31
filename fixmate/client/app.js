const BRAND = 'FixMate', CITY = 'Dhanbad';

// Initial default categories and services (extended dynamically from Neon PostgreSQL)
let CATS = [
  'Electrician', 'Plumber', 'AC Repair', 'TV Repair', 'Washing Machine', 'Refrigerator',
  'RO & Water Purifier', 'Microwave', 'Carpenter', 'Home Cleaning', 'Pest Control',
  'Painting', 'Appliance Installation', 'General Home Maintenance', 'Mechanic', 'Home Tutor'
];

let SV = [
  { id: 1, c: 'Electrician', e: 'zap', n: 'Switch aur socket repair', p: 149, r: 4.8, k: '12.4k' },
  { id: 2, c: 'Electrician', e: 'zap', n: 'Fan install ya repair', p: 199, r: 4.8, k: '9.1k' },
  { id: 3, c: 'Electrician', e: 'plug', n: 'Inverter aur wiring check', p: 249, r: 4.7, k: '5.6k' },
  { id: 4, c: 'Plumber', e: 'droplet', n: 'Tap aur leakage repair', p: 149, r: 4.8, k: '10.2k' },
  { id: 5, c: 'Plumber', e: 'droplet', n: 'Bathroom fitting', p: 299, r: 4.7, k: '4.3k' },
  { id: 6, c: 'Plumber', e: 'droplet', n: 'Water tank cleaning', p: 499, r: 4.8, k: '3.9k' },
  { id: 7, c: 'AC Repair', e: 'snow', n: 'Split AC service', p: 499, r: 4.9, k: '14.8k' },
  { id: 8, c: 'AC Repair', e: 'snow', n: 'AC gas refill', p: 1499, r: 4.7, k: '6.2k' },
  { id: 9, c: 'TV Repair', e: 'tv', n: 'TV diagnosis', p: 199, r: 4.7, k: '4.8k' },
  { id: 10, c: 'TV Repair', e: 'tv', n: 'TV wall mount', p: 349, r: 4.8, k: '3.1k' },
  { id: 11, c: 'Mechanic', e: 'bike', n: 'Bike service (pickup aur drop)', p: 399, r: 4.8, k: '7.5k' },
  { id: 12, c: 'Mechanic', e: 'car', n: 'Car check-up', p: 599, r: 4.6, k: '2.7k' },
  { id: 13, c: 'Home Tutor', e: 'book', n: 'Class 6 se 10 Maths aur Science', p: 1500, r: 4.9, k: '5.2k' },
  { id: 14, c: 'Home Tutor', e: 'grad', n: 'English aur coding basics', p: 1200, r: 4.8, k: '2.4k' }
];

function getCatIcon(cat) {
  const map = {
    'Electrician': 'zap', 'Plumber': 'droplet', 'AC Repair': 'snow', 'TV Repair': 'tv',
    'Washing Machine': 'disc', 'Refrigerator': 'box', 'RO & Water Purifier': 'filter',
    'Microwave': 'tv', 'Carpenter': 'tool', 'Home Cleaning': 'sparkles',
    'Pest Control': 'shield', 'Painting': 'brush', 'Appliance Installation': 'plug',
    'General Home Maintenance': 'home', 'Mechanic': 'bike', 'Home Tutor': 'grad'
  };
  return map[cat] || 'tool';
}

function art(i) {
  const item = SV[i] || SV[0];
  if (window.FixMateIcons && typeof window.FixMateIcons.fmServiceArt === 'function') {
    return window.FixMateIcons.fmServiceArt(item.c, item.n, 42);
  }
  return '';
}

function emptyBox(iconName, title, desc, actionHtml = '') {
  if (window.FixMateIcons && typeof window.FixMateIcons.fmEmptyState === 'function') {
    return window.FixMateIcons.fmEmptyState({ icon: iconName, title, desc, actionHtml });
  }
  return `<div class="card mut" style="text-align:center;padding:24px">${esc(title)}</div>`;
}

const SL = ['Abhi (60 min mein)', 'Aaj 6 se 8 PM', 'Kal 10 se 12 AM', 'Kal 4 se 6 PM'];
const TS = ['Free demo: Kal 5 PM', 'Free demo: Parso 5 PM'];
const ST = ['Booking confirm', 'Worker assign hua', 'Worker raste mein hai', 'Quote taiyaar', 'Kaam chal raha hai', 'Kaam poora'];

let S = {
  scr: 'splash',
  obStep: 0,
  cat: 'Sab',
  q: '',
  sv: 0,
  slot: 0,
  pay: 'wallet',
  w: 0,
  tx: [],
  B: [],
  token: null,
  n: 0,
  ad: '',
  addresses: [],
  activeAddrId: null,
  coupons: [],
  appliedCoupon: null,
  emergency: false,
  bookingIssue: '',
  bookingPhoto: '',
  modal: null,
  rescheduleBookingId: null,
  rescheduleSlot: '',
  reviewBookingId: null,
  reviewRating: 5,
  reviewComment: '',
  admTab: 'overview',
  admBookingFilter: 'all',
  admBookingQ: '',
  admBookingDate: '',
  admBookingSort: 'newest',
  admBookingPage: 1,
  admBookingsMeta: { page: 1, pages: 1, total: 0 },
  admProvFilter: 'all',
  admProvQ: '',
  admProvSort: 'newest',
  admProvPage: 1,
  admProviders: [],
  admProvidersMeta: { page: 1, pages: 1, total: 0 },
  admCustFilter: 'all',
  admCustQ: '',
  admCustSort: 'newest',
  admCustPage: 1,
  admCustomers: [],
  admCustomersMeta: { page: 1, pages: 1, total: 0 },
  admCategories: [],
  admCatalogTab: 'services',
  admPayments: [],
  admPaymentsSummary: {},
  admPaymentsMeta: { page: 1, pages: 1, total: 0 },
  admPayTab: 'ledger',
  admPayMode: 'all',
  admPayPaid: '',
  admPayPage: 1,
  admRefunds: [],
  admReviews: [],
  admSuppTab: 'complaints',
  admNotifs: [],
  admAuditLogs: [],
  admAuditMeta: { page: 1, pages: 1, total: 0 },
  admAuditTab: 'logs',
  admAuditFilter: 'all',
  admAuditPage: 1,
  wkTab: 'home',
  wkJobsTab: 'upcoming',
  wkEarnTab: 'overview',
  wkProfileTab: 'profile',
  wkAvail: [],
  wkPayments: null,
  wkPendingDocData: null,
  wkStats: { pending_requests: 0, upcoming_jobs: 0, in_progress_jobs: 0, completed_jobs: 0, active_jobs: 0, cancelled_jobs: 0, total_earnings: 0, avg_rating: 0, review_count: 0 },
  wkReviews: [],
  wkStartPhotos: {},
  wkCompletePhotos: {},
  notifications: [],
  unreadNotifications: 0,
  customerLat: null,
  customerLng: null,
  activeTracking: null,
  trackingBookingId: null,
  trackingPollTimer: null,
  wkSharingBookingId: null,
  wkWatchId: null,
  amcPlans: [],
  myAmcSubs: [],
  selectedAmcSubId: null,
  familyMembers: [],
  selectedFamilyMember: '',
  reminders: [],
  warrantyHistory: [],
  emergencyAvail: null,
  pincodeCheckResult: null,
  svcsTab: 'services',
  svcSort: 'recommended',
  providers: [],
  provCat: 'Sab',
  provQ: '',
  provOnlineOnly: false,
  provMinRating: 0,
  provSort: 'rating',
  selectedServiceDetail: null,
  selectedServiceReviews: [],
  selectedProvider: null,
  selectedProviderReviews: [],
  selectedProviderServices: [],
  preferredWorker: null,
  bkDate: '',
  bkSlots: [],
  bkSelectedTime: '',
  bkInstructions: '',
  bkMapConfirmed: false,
  lastCreatedBooking: null,
  bkTab: 'active',
  paymentsHistory: [],
  walletTxHistory: [],
  pfTab: 'account',
  user: null,
  lg: { step: 0, ph: '', otp: '', tries: 0, exp: 0, rs: 0, intendedRole: 'customer' }
};

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeImgSrc = (url) => {
  const s = String(url == null ? '' : url).trim();
  if (!s) return '';
  if (s.startsWith('data:image/') || s.startsWith('https://') || s.startsWith('http://') || s.startsWith('/')) {
    return esc(s);
  }
  return '';
};
const inr = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const $ = (i) => document.getElementById(i);

function toast(m) {
  const t = $('toast');
  if (!t) return;
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2400);
}

function isDarkTheme() {
  const r = document.documentElement;
  return r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
}

function applySavedTheme() {
  try {
    const saved = localStorage.getItem('fm_theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.dataset.theme = saved;
    }
  } catch (e) {}
}

function theme() {
  const next = isDarkTheme() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('fm_theme', next); } catch (e) {}
  render();
  toast(next === 'dark' ? 'Dark mode enabled' : 'Light mode enabled');
}

function go(s) {
  S.scr = s;
  S.modal = null;
  render();
  scrollTo(0, 0);
}

/* ========================================================
   SCREEN 1: SPLASH SCREEN
   ======================================================== */
function splash() {
  return `<div class="splash-screen">
    <div class="splash-logo-container">
      <div class="splash-logo-glow"></div>
      <div class="splash-logo-badge">${fmLogo({ size: 54, onDark: true, showWordmark: false })}</div>
    </div>
    <h1 class="splash-title">Fix<span style="color:#7CE8FA">Mate</span></h1>
    <div class="splash-tagline">Trusted home services, verified professionals, and transparent pricing.</div>
    <div class="splash-loader"><div class="splash-loader-bar"></div></div>
  </div>`;
}

/* ========================================================
   SCREEN 2: ONBOARDING SCREENS
   ======================================================== */
const OBS = [
  {
    icon: 'zap',
    pillIcon: 'clock',
    pill: '60-Minute Fast Service',
    title: 'Verified Service Experts',
    desc: 'Electrician, Plumber, AC Repair aur bohot kuch bas ek tap par. Sabhi technicians police-verified hain.'
  },
  {
    icon: 'shieldCheck',
    pillIcon: 'lock',
    pill: '100% Safe & Transparent',
    title: 'Transparent Fixed Quotes',
    desc: 'Worker ke aane par 4-digit safety code se kaam shuru. Bina aapki manzoori ke koi extra charge nahi.'
  },
  {
    icon: 'award',
    pillIcon: 'checkCircle',
    pill: '30-Day Free Warranty',
    title: 'Complete Peace of Mind',
    desc: 'Har service par 30 din ki free warranty aur instant 5% cashback aapke FixMate wallet mein.'
  }
];

function onboarding() {
  const cur = OBS[S.obStep] || OBS[0];
  const isLast = S.obStep === OBS.length - 1;
  return `<div class="onboarding-wrap">
    <div class="onboarding-top">
      ${fmLogo({ size: 34 })}
      <button class="onboarding-skip-btn" onclick="finishOnboarding()">Skip</button>
    </div>
    <div class="onboarding-card">
      <div class="onboarding-art-badge">${ic(cur.icon, 52)}</div>
      <div class="onboarding-pill">${ic(cur.pillIcon, 14)} ${cur.pill}</div>
      <h2 class="onboarding-title">${cur.title}</h2>
      <p class="onboarding-desc">${cur.desc}</p>
    </div>
    <div class="onboarding-footer">
      <div class="onboarding-dots">
        ${OBS.map((_, i) => `<span class="onboarding-dot ${S.obStep === i ? 'active' : ''}"></span>`).join('')}
      </div>
      <button class="btn acc" style="width:100%;max-width:360px" onclick="nextOnboarding()">
        ${isLast ? `Shuru Karein (Get Started) ${ic('arrowRight', 18)}` : `Aage Badhein ${ic('arrowRight', 18)}`}
      </button>
    </div>
  </div>`;
}

function nextOnboarding() {
  if (S.obStep < OBS.length - 1) {
    S.obStep++;
    render();
  } else {
    finishOnboarding();
  }
}

function finishOnboarding() {
  try { localStorage.setItem('fm_onboarded', '1'); } catch (e) {}
  S.scr = 'login';
  render();
}

/* ========================================================
   SCREEN 3: LOGIN / SIGNUP SCREEN
   ======================================================== */
const mk = (p) => p.slice(0, 2) + 'XXXXXX' + p.slice(-2);

function setLoginRole(role) {
  S.lg.intendedRole = role === 'worker' ? 'worker' : 'customer';
  render();
}

function login() {
  const L = S.lg;
  const roleChoice = L.intendedRole === 'worker' ? 'worker' : 'customer';
  if (L.step === 0) {
    return `<div class="hd hero">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        ${langSelectorHtml({ compact: true, onDark: true })}
        <button class="ic" onclick="theme()" title="Switch Light/Dark theme" aria-label="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 18)}</button>
      </div>
      <div style="display:flex;justify-content:center">${fmLogo({ size: 52, onDark: true })}</div>
      <div class="brand-badge">${ic('shieldCheck', 14)} ${t('auth.badge')}</div>
      <div style="margin-top:6px;font-size:14px;opacity:0.92;max-width:380px;margin-left:auto;margin-right:auto">${t('auth.tagline')}</div>
    </div>
    <div class="auth-card">
      <div style="font-size:12px;font-weight:800;color:var(--mut);text-transform:uppercase;letter-spacing:0.6px;margin-bottom:8px">${t('auth.select_panel')}</div>
      <div class="auth-role-grid" role="radiogroup" aria-label="${t('auth.select_panel')}">
        <button type="button" class="auth-role-card ${roleChoice === 'customer' ? 'on' : ''}" onclick="setLoginRole('customer')">
          <span class="auth-role-ico">${typeof ic3d === 'function' ? ic3d('home', 38) : ic('home', 22)}</span>
          <b>${t('auth.panel_customer_title')}</b>
          <span>${t('auth.panel_customer_desc')}</span>
        </button>
        <button type="button" class="auth-role-card ${roleChoice === 'worker' ? 'on' : ''}" onclick="setLoginRole('worker')">
          <span class="auth-role-ico">${typeof ic3d === 'function' ? ic3d('technician', 38) : ic('tool', 22)}</span>
          <b>${t('auth.panel_worker_title')}</b>
          <span>${t('auth.panel_worker_desc')}</span>
        </button>
      </div>

      <h2 style="margin-top:16px">${roleChoice === 'worker' ? t('auth.login_worker') : t('auth.login_customer')}</h2>
      <div class="row">
        <span class="badge" style="padding:13px 14px;font-size:14px">+91</span>
        <input id="ph" type="tel" inputmode="numeric" maxlength="10" placeholder="${t('auth.phone_placeholder')}" value="${esc(L.ph)}" oninput="S.lg.ph=this.value.replace(/\\D/g,'')" onkeydown="if(event.key==='Enter')sendOtp()" style="margin:0">
      </div>
      <div class="mut" style="margin:10px 0 16px;display:flex;align-items:center;gap:6px">${ic('lock', 14)} ${t('auth.otp_note')}</div>
      <button class="btn acc" onclick="sendOtp()">${ic('send', 16)} ${roleChoice === 'worker' ? t('auth.send_otp_worker') : t('auth.send_otp_customer')}</button>
      <div style="text-align:center;margin-top:16px">
        <button class="btn sm ghost" style="display:inline-flex;width:auto;padding:6px 14px;font-size:12px" onclick="setCustomServerUrl()" title="Configure API server endpoint">${ic('settings', 14)} Server: ${esc(getServerStatusLabel())}</button>
      </div>
    </div>`;
  }

  if (L.step === 1) {
    const cd = (L.cooldown || 0) > 0;
    return `<div class="row" style="margin-bottom:8px">
      <button class="back" style="margin:0" onclick="S.lg.step=0;render()">${ic('arrowLeft', 16)} ${t('auth.change_number')}</button>
      ${langSelectorHtml({ compact: true })}
    </div>
    <div class="auth-card">
      <div class="badge" style="margin-bottom:8px">${ic(roleChoice === 'worker' ? 'tool' : 'user', 13)} ${roleChoice === 'worker' ? t('auth.login_worker') : t('auth.login_customer')}</div>
      <h2 style="font-size:22px;margin-top:0">${t('auth.otp_title')}</h2>
      <div class="mut">${t('auth.otp_sent_to', { phone: mk(L.ph) })}</div>
      <div class="fm-alert info" style="margin-top:14px">${ic('key', 16)} <div>${L.dev ? `${t('auth.demo_otp')}: <b style="color:var(--pri);font-size:17px">${esc(L.dev)}</b>` : t('auth.sms_otp')}</div></div>
      <input id="otp" type="tel" inputmode="numeric" maxlength="6" placeholder="------" value="${esc(L.v || '')}" oninput="S.lg.v=this.value.replace(/\\D/g,'')" onkeydown="if(event.key==='Enter')verOtp()" style="margin:8px 0 14px;text-align:center;font-size:28px;letter-spacing:10px;font-weight:800">
      <button class="btn acc" onclick="verOtp()">${ic('checkCircle', 16)} ${t('auth.verify')}</button>
      <button id="resend-btn" class="btn ghost" style="margin-top:10px;${cd ? 'opacity:0.6;cursor:not-allowed' : ''}" ${cd ? 'disabled' : ''} onclick="sendOtp(1)">${ic('refresh', 15)} ${cd ? t('auth.resend_wait', { sec: L.cooldown }) : t('auth.resend')}</button>
    </div>`;
  }

  return `<div class="auth-card" style="margin-top:20px">
  <div style="margin-bottom:12px">${langSelectorHtml({ compact: true })}</div>
  <div class="badge ok" style="margin-bottom:10px">${ic('checkCircle', 14)} ${t('auth.verified_badge')}</div>
  <h2 style="font-size:22px;margin-top:0">${roleChoice === 'worker' ? t('auth.signup_worker_title') : t('auth.signup_customer_title')}</h2>
  <div class="mut" style="margin-bottom:14px">${t('auth.signup_sub')}</div>
  <label for="nm" style="font-weight:700;font-size:13.5px">${t('auth.full_name')}</label>
  <input id="nm" placeholder="${t('auth.full_name_ph')}" value="${esc(L.nm || '')}" oninput="S.lg.nm=this.value" onkeydown="if(event.key==='Enter')fin2('${roleChoice}')" style="margin-top:6px;margin-bottom:12px">
  ${roleChoice === 'worker' ? `
    <label for="sk" style="font-weight:700;font-size:13.5px">${t('auth.primary_skill')}</label>
    <select id="sk" style="margin-top:6px;margin-bottom:14px">${CATS.map((c) => `<option>${c}</option>`).join('')}</select>
    <button class="btn acc" onclick="fin2('worker')">${ic('tool', 16)} ${t('auth.start_worker')}</button>
    <button class="btn ghost" style="margin-top:10px" onclick="setLoginRole('customer')">${ic('user', 16)} ${t('auth.switch_to_customer')}</button>
    <div class="mut" style="margin-top:12px;display:flex;align-items:center;gap:6px;font-size:12px">${ic('shield', 14)} ${t('auth.provider_kyc_note')}</div>
  ` : `
    <button class="btn acc" onclick="fin2('customer')">${ic('user', 16)} ${t('auth.start_customer')}</button>
    <button class="btn ghost" style="margin-top:10px" onclick="setLoginRole('worker')">${ic('tool', 16)} ${t('auth.switch_to_worker')}</button>
  `}
  </div>`;
}

function startOtpCooldown() {
  const L = S.lg;
  L.cooldown = 20;
  if (L.timer) clearInterval(L.timer);
  L.timer = setInterval(() => {
    if (L.cooldown > 0) {
      L.cooldown--;
      const btn = $('resend-btn');
      if (btn) {
        if (L.cooldown > 0) {
          btn.textContent = `OTP dobara bhejo (${L.cooldown}s)`;
          btn.disabled = true;
          btn.style.opacity = '0.6';
          btn.style.cursor = 'not-allowed';
        } else {
          btn.textContent = 'OTP dobara bhejo';
          btn.disabled = false;
          btn.style.opacity = '1';
          btn.style.cursor = 'pointer';
          clearInterval(L.timer);
        }
      }
    } else {
      clearInterval(L.timer);
    }
  }, 1000);
}

function sendOtp(re) {
  const L = S.lg;
  let ph = L.ph;
  if (!re) {
    ph = $('ph').value.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(ph)) {
      toast(t('val.phone'));
      return;
    }
  }
  act(async () => {
    const d = await api('POST', '/auth/otp/send', { phone: ph });
    L.ph = ph;
    L.dev = d.devOtp || '';
    L.step = 1;
    render();
    startOtpCooldown();
    if (re) toast(d.message || t('auth.otp_sent_to', { phone: ph }));
  });
}

function verOtp() {
  const L = S.lg, v = $('otp').value.trim();
  L.v = v;
  if (!/^\d{6}$/.test(v)) {
    toast(t('val.otp'));
    return;
  }
  const intendedRole = L.intendedRole === 'worker' ? 'worker' : 'customer';
  act(async () => {
    try {
      await signedIn(await api('POST', '/auth/otp/verify', { phone: L.ph, otp: v, intendedRole }));
    } catch (e) {
      if (e.data && e.data.needsProfile) {
        L.step = 2;
        render();
      } else {
        throw e;
      }
    }
  });
}

window.switchMyPanel = function (nextRole) {
  act(async () => {
    const res = await api('POST', '/me/switch-panel', { role: nextRole });
    if (res && res.user) {
      S.user = res.user;
      try {
        const stored = JSON.parse(localStorage.getItem('fm_auth') || '{}');
        stored.u = res.user;
        localStorage.setItem('fm_auth', JSON.stringify(stored));
      } catch (e) {}
      S.scr = res.user.role === 'worker' ? 'wk' : 'home';
      await refresh();
      render();
      toast(res.user.role === 'worker' ? 'Switched to Service Provider Panel' : 'Switched to Customer Panel');
    }
  });
};

function fin2(role) {
  const n = $('nm').value.trim();
  if (n.length < 2) {
    toast(t('val.name'));
    return;
  }
  act(async () => signedIn(await api('POST', '/auth/otp/verify', {
    phone: S.lg.ph,
    otp: S.lg.v,
    name: n,
    role,
    skill: role === 'worker' ? $('sk').value : undefined,
    language: getLang()
  })));
}

async function signedIn(d) {
  const chosenRole = S.lg?.intendedRole;
  S.token = d.token;
  S.user = d.user;
  if (d.user?.language && typeof setLang === 'function') {
    await setLang(d.user.language, false);
  }
  try {
    localStorage.setItem('fm_auth', JSON.stringify({ t: d.token, u: d.user }));
    localStorage.setItem('fm_onboarded', '1');
  } catch (e) {}
  S.scr = d.user.role === 'worker' ? 'wk' : (d.user.role === 'admin' ? 'adm' : 'home');
  await refresh();
  render();
  scrollTo(0, 0);
  if (d.user.role === 'admin') {
    toast('Admin account (' + mk(d.user.phone) + ') se login hua. Customer/Provider dekhne ke liye Console mein Switch Panel ya alag number use karein.');
  } else if (chosenRole && chosenRole !== d.user.role) {
    toast(`Welcome ${d.user.name}! Aapka account ${d.user.role === 'worker' ? 'Service Provider' : 'Customer'} se registered hai.`);
  } else {
    toast('Welcome, ' + d.user.name);
  }
}

window.switchAdminPreview = async function (targetScr) {
  if (!S.user || S.user.role !== 'admin') return;
  if (targetScr === 'home') {
    try {
      const provRes = await api('GET', '/providers').catch(() => null);
      if (provRes && Array.isArray(provRes.providers)) S.providers = provRes.providers;
    } catch (e) {}
    go('home');
    return;
  }
  if (targetScr === 'wk') {
    S.wkTab = S.wkTab || 'home';
    go('wk');
    return;
  }
  go('adm');
};

function out() {
  if (S.lg.timer) clearInterval(S.lg.timer);
  S.user = null;
  S.token = null;
  S.B = [];
  S.lg = { step: 0, ph: '', cooldown: 0, intendedRole: 'customer' };
  try { localStorage.removeItem('fm_auth'); } catch (e) {}
  S.scr = 'login';
  render();
  toast('Logout ho gaya');
}

/* ========================================================
   SCREEN 4: HOME SCREEN (Customer Experience)
   ======================================================== */
function fl() {
  return SV.map((x, i) => [x, i]).filter(([x]) => {
    const matchCat = S.cat === 'Sab' || x.c === S.cat;
    const matchQ = !S.q || x.n.toLowerCase().includes(S.q.toLowerCase()) || x.c.toLowerCase().includes(S.q.toLowerCase());
    if (S.emergency) {
      const emergencyCats = ['Electrician', 'Plumber', 'AC Repair'];
      return emergencyCats.includes(x.c) && matchQ;
    }
    return matchCat && matchQ;
  });
}

function grid(L) {
  if (!L.length) {
    return `<div style="grid-column: 1 / -1">${emptyBox('search', 'Service nahi mili', 'Ye service abhi nahi mili. Dusra naam try karo ya category chun lo.')}</div>`;
  }
  return L.map(([x, i]) => `
    <button class="sc" onclick="pick(${i})">
      <div class="im">
        ${art(i)}
        <span class="rt">${ic('star', 11, true)} ${x.r || 4.8} (${x.k || '5k+'})</span>
      </div>
      <b>${esc(x.n)}</b>
      <span class="mut" style="font-size:12px">${esc(x.c)}</span>
      <span class="pr">${x.c === 'Home Tutor' ? 'Free demo class' : inr(x.p) + ' se <s>' + inr(Math.round(x.p * 1.3 / 10) * 10) + '</s>'}</span>
    </button>
  `).join('');
}

function sr() {
  const gr = $('gr');
  if (gr) gr.innerHTML = grid(fl());
}

function renderDesktopBar() {
  if (!S.user || (S.user.role === 'admin' && S.scr === 'adm')) return '';
  const isWk = S.scr === 'wk' || (S.user.role === 'worker' && S.scr !== 'home');
  const links = isWk ? [
    { id: 'home', label: t('nav.home'), icon: 'home', active: (S.wkTab || 'home') === 'home', click: "setWkTab('home')" },
    { id: 'requests', label: t('nav.requests'), icon: 'bell', active: S.wkTab === 'requests', click: "setWkTab('requests')", badge: S.B.filter((b) => b.status === 'requested').length },
    { id: 'jobs', label: t('nav.jobs'), icon: 'tool', active: S.wkTab === 'jobs', click: "setWkTab('jobs')" },
    { id: 'earnings', label: t('nav.earnings'), icon: 'wallet', active: S.wkTab === 'earnings', click: "setWkTab('earnings')" },
    { id: 'profile', label: t('nav.profile'), icon: 'user', active: S.wkTab === 'profile', click: "setWkTab('profile')" }
  ] : [
    { id: 'home', label: t('nav.home'), icon: 'home', active: S.scr === 'home', click: "go('home')" },
    { id: 'svcs', label: t('nav.services'), icon: 'grid', active: ['svcs', 'svcDetail', 'provider', 'book', 'bkConfirm'].includes(S.scr), click: "go('svcs')" },
    { id: 'bk', label: t('nav.bookings'), icon: 'list', active: S.scr === 'bk', click: "go('bk')" },
    { id: 'notif', label: t('nav.notifications'), icon: 'bell', active: S.scr === 'notif', click: "go('notif')", badge: S.unreadNotifications },
    { id: 'pf', label: t('nav.profile'), icon: 'user', active: S.scr === 'pf' || S.scr === 'mo', click: "go('pf')" }
  ];
  return `<header class="fm-desktop-bar">
    <div>${fmLogo({ size: 34, subtitle: isWk ? t('auth.panel_worker_title') : t('auth.panel_customer_title') })}</div>
    <nav class="fm-desktop-links" aria-label="Desktop navigation">
      ${links.map((l) => `<button class="fm-desktop-link ${l.active ? 'on' : ''}" onclick="${l.click}">${typeof ic3d === 'function' ? ic3d(l.icon, 20) : ic(l.icon, 16)} ${l.label}${l.badge ? ` <span class="badge bad" style="padding:1px 6px;font-size:10px">${l.badge > 9 ? '9+' : l.badge}</span>` : ''}</button>`).join('')}
    </nav>
    <div class="fm-desktop-actions">
      ${S.user.role === 'admin' ? `<button class="btn sm acc" onclick="switchAdminPreview('adm')">${ic('shield', 14)} Admin Console</button>` : ''}
      ${!isWk ? `<button class="fm-icon-btn" onclick="go('mo')" title="FixMate Wallet (${inr(S.w)})" aria-label="Wallet">${ic('wallet', 18)}</button>` : ''}
      <button class="fm-icon-btn" onclick="theme()" title="Toggle Light/Dark theme" aria-label="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 18)}</button>
      <button class="btn sm ghost" onclick="out()" title="${t('common.logout')}">${ic('logOut', 15)} ${t('common.logout')}</button>
    </div>
  </header>`;
}

function home() {
  const activeBooking = S.B.find((b) => !b.paid && b.status !== 'cancelled');

  return `<div class="hd">
    <div class="row">
      ${fmLogo({ size: 34, onDark: true })}
      <div class="ics">
        <button class="ic" onclick="openNotificationsModal()" title="Notifications" aria-label="Notifications">
          ${ic('bell', 18)}
          ${S.unreadNotifications > 0 ? `<span class="notif-dot">${S.unreadNotifications > 9 ? '9+' : S.unreadNotifications}</span>` : ''}
        </button>
        <button class="ic" onclick="go('pf')" title="Profile & Settings" aria-label="Profile">${ic('user', 18)}</button>
        <button class="ic" onclick="theme()" title="Toggle Light/Dark theme" aria-label="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 18)}</button>
      </div>
    </div>
    <button class="loc" onclick="openAddressModal()" title="Change service address">
      ${ic('pin', 14)} <span>${esc(S.ad || CITY + ', Jharkhand')}</span> ${ic('chevronDown', 14)}
    </button>
    <div class="search-input-wrap">
      <span class="ico-search">${ic('search', 18)}</span>
      <input id="q" placeholder="Kaunsi service chahiye? (e.g. AC, Tap, Fan)" value="${esc(S.q)}" oninput="S.q=this.value;sr()">
    </div>
  </div>

  ${activeBooking ? `
    <div class="active-booking-banner" onclick="go('bk')">
      <div>
        <div style="font-size:11px;font-weight:800;color:var(--pri);text-transform:uppercase;letter-spacing:0.5px">Active Booking</div>
        <b style="font-size:14.5px;color:var(--ink)">${esc(activeBooking.service)}</b>
        <div class="mut" style="font-size:12px">${esc(activeBooking.label)} • Code: <b style="color:var(--pri)">${esc(activeBooking.start_code)}</b></div>
      </div>
      <button class="btn sm" style="width:auto;padding:7px 14px;font-size:12px">Track ${ic('arrowRight', 14)}</button>
    </div>
  ` : ''}

  <!-- Emergency 60-min Booking Mode -->
  <div class="emergency-strip" onclick="toggleEmergency()">
    <div>
      <b>${ic('alertTriangle', 16)} ${S.emergency ? 'Emergency Mode Active' : '60-Min Emergency Service'}</b>
      <span>${S.emergency ? 'Tap karein normal view par lautne ke liye' : 'Bijli, paani ya AC breakdown? Urgent worker dispatch'}</span>
    </div>
    <span class="badge" style="background:#FFFFFF;color:#DC2626;font-weight:800">${S.emergency ? 'Normal Mode' : 'Priority'}</span>
  </div>

  <!-- Coupons & Offers Carousel -->
  ${S.coupons.length ? `
    <div class="coupons-strip">
      ${S.coupons.map((c) => `
        <div class="coupon-pill" onclick="copyCoupon('${esc(c.code)}')" title="Click to copy coupon">
          ${ic('tag', 15)}
          <div>
            <b>${esc(c.code)}</b>
            <span style="font-size:11px;color:var(--ink);opacity:0.85;margin-left:4px">${esc(c.title)}</span>
          </div>
        </div>
      `).join('')}
    </div>
  ` : ''}

  <div class="trust">${ic('shieldCheck', 18)} <span>Verified technician, OTP safety start code, upfront quote, 30-day warranty</span></div>

  <!-- AI Voice & Chat Assistant Banner -->
  <div class="ai-home-banner" onclick="window.FixMateAI&&window.FixMateAI.open('voice')">
    <div class="ai-banner-left">
      <div class="ai-banner-badge">${ic('sparkles', 13)} AI Voice & Chat Assistant</div>
      <div class="ai-banner-title">Talk to FixMate AI</div>
      <div class="ai-banner-sub">Bol kar ya likh kar koi bhi service book karein</div>
    </div>
    <div class="ai-banner-mic-btn">
      ${ic('mic', 22)}
    </div>
  </div>

  <!-- Smart Service Finder (Text + Voice) -->
  <div class="card">
    <b style="display:flex;align-items:center;gap:6px">${ic('sparkles', 16)} Smart Service Finder — Problem batao</b>
    <div class="mut" style="margin-top:2px">Apni dikkat bolein ya likhein (e.g. "AC thandi hawa nahi de raha", "Fan kaam nahi kar raha")</div>
    <div class="row" style="margin-top:10px;gap:6px">
      <input id="pb" placeholder="Jaise: AC thanda nahi kar raha, tap leak..." style="margin:0;flex:1" onkeydown="if(event.key==='Enter') diag()">
      <button id="mic-diag-btn" class="mic-finder-btn" onclick="voiceDiag()" title="Voice search" aria-label="Voice search problem">
        ${ic('mic', 18)}
      </button>
      <button class="btn sm" onclick="diag()">${ic('search', 15)} Dhundo</button>
    </div>
    <div id="dg"></div>
  </div>

  <!-- All 16 Dynamic Categories -->
  <div class="chips">
    ${['Sab', ...CATS].map((c) => `
      <button class="chip ${S.cat === c ? 'on' : ''}" onclick="S.cat='${c}';render()">${c}</button>
    `).join('')}
  </div>

  <!-- Services Grid -->
  <div id="gr" class="grid">${S.catalogLoading ? window.FixMateIcons?.fmSkeleton('cards', 4) || '' : grid(fl())}</div>`;
}

async function checkEmergencyForService(cat) {
  try {
    const res = await api('GET', `/services/emergency-availability?cat=${encodeURIComponent(cat)}`);
    S.emergencyAvail = res;
    if (S.scr === 'book') render();
  } catch (e) {
    S.emergencyAvail = null;
  }
}

function toggleEmergency() {
  S.emergency = !S.emergency;
  if (S.emergency) S.cat = 'Sab';
  S.emergencyAvail = null;
  if (S.emergency && S.scr === 'book') {
    const x = SV[S.sv] || SV[0];
    checkEmergencyForService(x.c);
  }
  render();
  toast(S.emergency ? 'Emergency mode on: Live availability & ₹99 express fee active' : 'Normal mode active');
}

function copyCoupon(code) {
  try { navigator.clipboard.writeText(code); } catch (e) {}
  toast('Coupon code ' + code + ' copy ho gaya!');
}

/* ========================================================
   SCREEN 5: BOOKING FLOW (Enhanced Customer Booking)
   ======================================================== */
function pick(i) {
  S.sv = i;
  S.slot = 0;
  S.bookingIssue = '';
  S.bookingPhoto = '';
  S.appliedCoupon = null;
  S.selectedAmcSubId = null;
  S.selectedFamilyMember = '';
  S.emergencyAvail = null;
  S.scr = 'book';
  if (S.emergency && SV[i]) checkEmergencyForService(SV[i].c);
  render();
  scrollTo(0, 0);
}

function onPhotoSelected(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast('Photo 2MB se chhoti honi chahiye');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    S.bookingPhoto = e.target.result;
    render();
    toast('Photo jodi gayi!');
  };
  reader.readAsDataURL(file);
}

function removePhoto() {
  S.bookingPhoto = '';
  render();
}

async function applyCouponCode() {
  const code = ($('cpn-input')?.value || '').trim();
  if (!code) {
    toast('Coupon code daalein');
    return;
  }
  const x = SV[S.sv] || SV[0];
  try {
    const res = await api('POST', '/coupons/apply', { code, amount: x.p });
    S.appliedCoupon = res;
    render();
    toast(`Coupon applied! ${inr(res.discount_amount)} discount mila.`);
  } catch (e) {
    toast(e.message);
  }
}

function removeAppliedCoupon() {
  S.appliedCoupon = null;
  render();
  toast('Coupon hata diya gaya');
}

function book() {
  const x = SV[S.sv] || SV[0];
  const isTutor = x.c === 'Home Tutor';
  const sl = isTutor ? TS : SL;
  const matchingAmc = (S.myAmcSubs || []).find((s) => s.status === 'active' && s.category === x.c && Number(s.visits_remaining) > 0);
  const useAmc = Boolean(S.selectedAmcSubId && matchingAmc && S.selectedAmcSubId === matchingAmc.id);
  const emergencyFee = S.emergency ? 99 : 0;
  const discount = useAmc ? x.p : (S.appliedCoupon ? S.appliedCoupon.discount_amount : 0);
  const estimatedTotal = Math.max(0, x.p + emergencyFee - discount);
  const avail = S.emergencyAvail;

  return `<button class="back" onclick="go('home')">${ic('arrowLeft', 16)} Wapas Home Pe</button>

  <div class="card row" style="justify-content:flex-start;margin-top:10px">
    <div class="im sm" style="width:70px;height:70px;flex-shrink:0">${art(S.sv)}</div>
    <div>
      <b style="font-size:16px">${esc(x.n)}</b>
      <div class="mut" style="display:flex;align-items:center;gap:6px">${esc(x.c)} • ${ic('star', 13, true)} ${x.r || 4.8}</div>
      <div style="font-weight:800;color:var(--pri);margin-top:2px">${isTutor ? 'Free Demo Class' : inr(x.p)}</div>
    </div>
  </div>

  ${S.emergency ? `
    <div class="fm-alert ${avail && !avail.available ? 'warning' : 'error'}" style="margin:12px 0">
      ${ic('alertTriangle', 18)}
      <div>
      ${avail
        ? (avail.available
            ? `<b>Emergency Confirmed Available:</b> ${avail.online_technicians} verified technician(s) abhi online hain! Express fee: <b>₹99</b>.`
            : `<b>No Emergency Tech Online:</b> Abhi ${esc(x.c)} mein koi technician online nahi hai. Kripya normal slot chunein ya Emergency off karein.`)
        : '<b>Emergency Priority Mode:</b> Live technician availability check ki ja rahi hai (₹99 express fee).'}
      </div>
    </div>
  ` : ''}

  ${matchingAmc ? `
    <div class="card row" style="border-color:var(--pri);background:var(--pri-soft);margin:10px 0;cursor:pointer" onclick="S.selectedAmcSubId=${useAmc ? 'null' : matchingAmc.id};render()">
      <div>
        <b style="color:var(--pri);display:flex;align-items:center;gap:6px">${ic('shieldCheck', 16)} Active AMC Plan: ${esc(matchingAmc.plan_name)}</b>
        <div class="mut" style="font-size:12px">${matchingAmc.visits_remaining} free visit(s) remaining</div>
      </div>
      <input type="checkbox" ${useAmc ? 'checked' : ''} style="width:auto;margin:0;pointer-events:none">
    </div>
  ` : ''}

  <h2>Problem ka vivaran (Optional)</h2>
  <textarea id="bk-desc" placeholder="Apni dikkat likhein (jaise: switch se aag nikal rahi hai, awaaz aa rahi hai)" rows="2" style="width:100%;padding:12px 14px;border-radius:14px;border:1.5px solid var(--bd);background:var(--card);color:var(--ink);font:inherit;margin-bottom:12px" oninput="S.bookingIssue=this.value">${esc(S.bookingIssue)}</textarea>

  <!-- Photo / Video Attachment -->
  <div class="photo-upload-wrap">
    ${S.bookingPhoto ? `
      <img src="${safeImgSrc(S.bookingPhoto)}" class="photo-preview-thumb" alt="Issue photo">
      <button class="btn sm ghost" style="width:auto;padding:5px 12px;font-size:12px;color:var(--bad)" onclick="removePhoto()">${ic('trash', 14)} Photo Hatayein</button>
    ` : `
      <label for="bk-file" style="cursor:pointer;display:block">
        <div style="margin-bottom:6px;color:var(--pri)">${ic('camera', 26)}</div>
        <b>Dikkat ki photo jodein (Optional)</b>
        <div class="mut" style="font-size:12px">Technician ko pehle samajhne mein asani hogi</div>
      </label>
      <input type="file" id="bk-file" accept="image/*" style="display:none" onchange="onPhotoSelected(event)">
    `}
  </div>

  <h2 style="display:flex;align-items:center;gap:7px">${ic('calendar', 18)} Date & Time Slot</h2>
  <div class="chips">
    ${sl.map((s, i) => `
      <button class="chip ${S.slot === i ? 'on' : ''}" onclick="S.slot=${i};render()">${ic('clock', 13)} ${s}</button>
    `).join('')}
  </div>

  ${S.familyMembers && S.familyMembers.length ? `
    <h2>Kis ke liye book kar rahe hain?</h2>
    <div class="chips" style="margin-bottom:8px">
      <button class="chip ${!S.selectedFamilyMember ? 'on' : ''}" onclick="S.selectedFamilyMember='';render()">${ic('user', 13)} Myself</button>
      ${S.familyMembers.map((m) => `
        <button class="chip ${S.selectedFamilyMember === m.member_name ? 'on' : ''}" onclick="S.selectedFamilyMember='${esc(m.member_name)}';render()">
          ${ic('users', 13)} ${esc(m.member_name)} (${esc(m.relation)})
        </button>
      `).join('')}
    </div>
  ` : ''}

  <h2 style="display:flex;align-items:center;gap:7px">${ic('pin', 18)} Address</h2>
  ${S.addresses.length ? `
    <div class="chips" style="margin-bottom:8px">
      ${S.addresses.map((a) => {
        const full = a.address_line + (a.landmark ? ', ' + a.landmark : '') + ', ' + a.city;
        const isSel = S.ad === full;
        const addrIcon = a.label === 'Home' ? 'home' : (a.label === 'Work' ? 'building' : 'pin');
        return `<button class="chip ${isSel ? 'on' : ''}" onclick="S.ad='${esc(full)}';render()">
          ${ic(addrIcon, 13)} ${esc(a.label)}
        </button>`;
      }).join('')}
      <button class="chip" onclick="openAddAddressModal()">${ic('plus', 13)} Naya Address</button>
    </div>
  ` : ''}
  <input id="ad" placeholder="Ghar / Flat no, gali, landmark, Dhanbad" value="${esc(S.ad)}" oninput="S.ad=this.value">
  <button class="btn sm ghost" style="margin-bottom:14px;font-size:12px" onclick="captureCustomerGps()">
    ${S.customerLat ? `${ic('checkCircle', 14)} GPS Pin Set (${S.customerLat.toFixed(4)}, ${S.customerLng.toFixed(4)})` : `${ic('locate', 14)} Set Exact Map Pin (Optional — Live ETA ke liye)`}
  </button>

  <!-- Offers & Coupons -->
  <h2 style="display:flex;align-items:center;gap:7px">${ic('tag', 18)} Offers & Coupons</h2>
  ${S.appliedCoupon ? `
    <div class="card row" style="border-color:var(--ok);background:var(--ok-soft)">
      <div>
        <b style="color:var(--ok);display:flex;align-items:center;gap:6px">${ic('checkCircle', 15)} ${esc(S.appliedCoupon.code)} Applied!</b>
        <div class="mut" style="font-size:12px">${esc(S.appliedCoupon.title)} (-${inr(S.appliedCoupon.discount_amount)})</div>
      </div>
      <button class="btn sm ghost" style="width:auto;padding:4px 10px;font-size:12px" onclick="removeAppliedCoupon()">Hatao</button>
    </div>
  ` : `
    <div class="row" style="margin-bottom:14px">
      <input id="cpn-input" placeholder="Coupon Code (e.g. WELCOME50)" style="margin:0;text-transform:uppercase">
      <button class="btn sm" style="width:auto;padding:12px 18px" onclick="applyCouponCode()">Apply</button>
    </div>
  `}

  <!-- Transparent Pricing Breakdown -->
  <h2>Transparent Price Estimate</h2>
  <div class="price-breakdown">
    <div class="price-line">
      <span>Inspection / Visiting Fee</span>
      <span>₹99 <small class="mut">(Bill mein adjust)</small></span>
    </div>
    <div class="price-line">
      <span>Service Base Labor</span>
      <span>${isTutor ? 'Free Demo' : inr(x.p)}</span>
    </div>
    ${emergencyFee > 0 ? `
      <div class="price-line" style="color:var(--bad)">
        <span>Priority Emergency Dispatch Fee</span>
        <span>+${inr(emergencyFee)}</span>
      </div>
    ` : ''}
    ${discount > 0 ? `
      <div class="price-line" style="color:var(--ok);font-weight:700">
        <span>${useAmc ? `AMC Benefit (${esc(matchingAmc.plan_name)})` : `Coupon Discount (${esc(S.appliedCoupon.code)})`}</span>
        <span>-${inr(discount)}</span>
      </div>
    ` : ''}
    <div class="price-line total">
      <span>Estimated Total (Pay after service)</span>
      <span>${isTutor ? 'Free Demo' : inr(estimatedTotal)}</span>
    </div>
  </div>

  <div class="fm-alert info" style="margin-bottom:14px">
    ${ic('shieldCheck', 18)}
    <div>
      <b>FixMate Safety & Pricing Guarantee:</b><br>
      Visit fee ₹99 kaam banne par final quote mein jud jati hai. Worker aane ke baad exact quote dega. Bina aapki manzoori ke koi kaam nahi hoga. 30 din ki free warranty.
    </div>
  </div>

  <h2>Payment (Kaam poora hone ke baad)</h2>
  <div class="chips">
    <button class="chip ${S.pay === 'wallet' ? 'on' : ''}" onclick="S.pay='wallet';render()">${ic('wallet', 14)} FixMate Wallet (${inr(S.w)})</button>
    <button class="chip ${S.pay === 'cash' ? 'on' : ''}" onclick="S.pay='cash';render()">${ic('checkCircle', 14)} Cash on Completion</button>
    <button class="chip ${S.pay === 'razorpay' ? 'on' : ''}" onclick="S.pay='razorpay';render()">${ic('creditCard', 14)} Online UPI / Card</button>
  </div>

  <button class="btn acc" style="margin-top:16px" onclick="doBook()">
    ${ic('checkCircle', 17)} ${isTutor ? 'Free Demo Book Karein' : `Book Confirm Karein (${inr(estimatedTotal)})`}
  </button>`;
}

function doBook() {
  if (!S.ad.trim()) {
    toast('Address likhna zaruri hai');
    return;
  }
  const x = SV[S.sv] || SV[0];
  const slotText = (x.c === 'Home Tutor' ? TS : SL)[S.slot];
  const issueDesc = ($('bk-desc')?.value || S.bookingIssue || '').trim();
  const couponCode = S.appliedCoupon ? S.appliedCoupon.code : null;
  const discountAmount = S.appliedCoupon ? S.appliedCoupon.discount_amount : 0;

  act(async () => {
    const res = await api('POST', '/bookings', {
      serviceId: x.id || S.sv + 1,
      slot: slotText,
      address: S.ad.trim(),
      pay: S.pay,
      issue_desc: issueDesc,
      photo_url: S.bookingPhoto || null,
      coupon_code: couponCode,
      discount_amount: discountAmount,
      is_emergency: S.emergency ? 1 : 0,
      customer_lat: S.customerLat,
      customer_lng: S.customerLng,
      family_member_name: S.selectedFamilyMember || null,
      amc_subscription_id: S.selectedAmcSubId || null
    });
    S.selectedAmcSubId = null;
    S.selectedFamilyMember = '';
    await refresh();
    S.scr = 'bk';
    render();
    toast(`Booking confirm! 4-digit code: ${res.booking.start_code}`);
  });
}

/* ========================================================
   SCREEN 6: BOOKINGS TAB & LIVE STATUS TRACKING
   ======================================================== */
const ORD = ['requested', 'assigned', 'on_the_way', 'inspecting', 'quoted', 'in_progress', 'completed'];
const SL2 = ['Booking confirm', 'Worker assign hua', 'Worker raste mein hai', 'Worker jaanch kar raha hai', 'Quote taiyaar', 'Kaam chal raha hai', 'Kaam poora'];

function bkc(b) {
  const i = b.status === 'closed' || b.status === 'cancelled' ? 6 : ORD.indexOf(b.status);
  const x = SV.find((s) => s.id === b.service_id) || SV[0];
  const cx = b.status === 'closed';
  const fin = i === 6;
  const isCan = b.status === 'cancelled';

  return `<div class="card" style="margin-bottom:14px">
    <div class="row">
      <b style="display:flex;align-items:center;gap:7px">${ic(x.e || 'tool', 18)} ${esc(b.service)}</b>
      ${isCan ? `<span class="badge bad">${ic('xCircle', 12)} Cancel hui</span>` : b.paid ? `<span class="badge ok">${ic('checkCircle', 12)} Paid & Closed</span>` : `<span class="badge">${esc(b.label)}</span>`}
    </div>
    <div class="mut" style="font-size:13px;margin-top:4px">${esc(b.slot)} • ${esc(b.address)}</div>

    ${b.issue_desc ? `<div class="card" style="background:var(--soft);border:none;padding:8px 12px;margin:8px 0;font-size:12.5px"><b>Dikkat:</b> ${esc(b.issue_desc)}</div>` : ''}

    ${b.is_emergency ? `<div class="badge bad" style="margin-top:6px">${ic('alertTriangle', 12)} Emergency Priority Booking</div>` : ''}

    ${isCan ? `
      <div class="mut" style="margin-top:8px">Ye booking cancel ho chuki hai. Aap chahein to dobara book kar sakte hain.</div>
    ` : `
      <div class="tl">${SL2.map((t, k) => `<div class="${k <= i ? 'd' : ''}"><span>${ic(k <= i ? 'checkCircle' : 'dot', 14)}</span>${t}</div>`).join('')}</div>
    `}

    ${i >= 1 && !isCan ? `
      <div class="row" style="justify-content:flex-start;margin-top:10px">
        <span class="av">${ic('user', 22)}</span>
        <div>
          <b>${esc(b.worker_name || 'Verified Technician')}</b>
          <div class="mut" style="font-size:12px">ID & Police Verified Expert</div>
        </div>
      </div>
    ` : ''}

    ${b.contact_phone && !isCan ? `
      <div class="row" style="margin-top:10px;gap:8px">
        <a href="tel:${esc(b.contact_phone)}" class="btn sm sec" style="flex:1;text-decoration:none">
          ${ic('phone', 16)} Call Tech
        </a>
        ${['assigned', 'on_the_way', 'inspecting', 'quoted', 'in_progress'].includes(b.status) ? `
          <button class="btn sm acc" style="flex:1.2" onclick="openTrackingModal(${b.id})">
            ${ic('map', 15)} Live Map${b.tracking_active && b.eta_minutes ? ` (${b.eta_minutes}m)` : ' & ETA'}
          </button>
        ` : ''}
      </div>
    ` : ''}

    <!-- Prominent Safety Code for Worker Arrival -->
    ${i >= 0 && i <= 2 && !isCan ? `
      <div class="card" style="background:var(--pri-soft);border-color:var(--pri);margin-top:10px;text-align:center">
        <div class="mut" style="font-size:12px">Worker aane par ye 4-digit safety code batayein:</div>
        <div class="otp" style="font-size:32px;font-weight:800;letter-spacing:8px;color:var(--pri);margin:6px 0">${esc(b.start_code)}</div>
        <div class="mut" style="font-size:11px">Code verify hone ke baad hi worker ka kaam shuru hoga.</div>
      </div>
    ` : ''}

    <!-- Reschedule / Cancel actions for pending bookings -->
    ${['requested', 'assigned'].includes(b.status) ? `
      <div class="row" style="margin-top:10px">
        <button class="btn sm ghost" onclick="openRescheduleModal(${b.id})">${ic('clock', 14)} Reschedule Slot</button>
        <button class="btn sm ghost" style="color:var(--bad);border-color:rgba(220,38,38,0.3)" onclick="cancelBook(${b.id})">${ic('x', 14)} Cancel</button>
      </div>
    ` : ''}

    <!-- Quote details -->
    ${b.status === 'quoted' ? `
      <div class="card" style="border-color:var(--pri);background:var(--pri-soft);margin:10px 0 0">
        <div style="font-weight:800;font-size:14px;color:var(--pri);display:flex;align-items:center;gap:6px">${ic('fileText', 16)} Inspection Quote & Parts Breakdown</div>
        <div class="row mut" style="margin-top:6px"><span>Service Base Labor</span><span>${inr(b.price)}</span></div>
        <div class="row mut"><span>Inspection / Visiting Fee</span><span>₹99 <small style="color:var(--ok)">(Waived on approval)</small></span></div>
        ${b.parts ? `<div class="row mut"><span>Genuine spare parts: <b>${esc(b.parts_desc || 'Replacement parts')}</b></span><span>${inr(b.parts)}</span></div>` : ''}
        ${b.discount_amount ? `<div class="row" style="color:var(--ok)"><span>Promo Discount</span><span>-${inr(b.discount_amount)}</span></div>` : ''}
        <div class="row" style="border-top:1px dashed var(--bd);padding-top:6px;margin-top:6px">
          <b>Total Payable Estimate</b><b style="color:var(--pri);font-size:16px">${inr(b.total)}</b>
        </div>
        <div class="mut" style="font-size:11.5px;margin:8px 0 10px;line-height:1.4;display:flex;gap:6px;align-items:flex-start">
          ${ic('shieldCheck', 15)} <span><b>Transparent Price Guarantee:</b> Bina aapki manzoori ke technician kaam shuru nahi karega. Manzoor karne par 30 din ki warranty lagu hogi. Reject karne par sirf ₹99 visiting fee lagegi.</span>
        </div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm" onclick="post(${b.id},'approve',null,'Quote manzoor kiya! Kaam shuru ho raha hai.')">${ic('check', 14)} Manzoor hai (Approve)</button>
          <button class="btn sm ghost" onclick="post(${b.id},'reject',null,'Sirf visit fee lagegi')">${ic('x', 14)} Reject Quote (₹99 Visit Fee)</button>
        </div>
      </div>
    ` : ''}

    <!-- Payment action -->
    ${fin && !b.paid && !isCan ? (
      b.pay === 'razorpay'
        ? `<button class="btn acc" style="margin-top:10px" onclick="onlinePay(${b.id})">${ic('creditCard', 16)} ${inr(b.total)} Online Pay Karo</button>`
        : `<button class="btn acc" style="margin-top:10px" onclick="post(${b.id},'pay',null,'Payment ho gaya')">${ic('wallet', 16)} ${inr(b.total)} Pay Karo (${b.pay === 'wallet' ? 'Wallet' : 'Cash'})</button>`
    ) : ''}

    <!-- Review & Rating for completed service -->
    ${fin && b.paid && !isCan ? `
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--bd)">
        ${b.customer_rating ? `
          <div class="card" style="background:var(--soft);border:none;padding:10px 12px">
            <div class="row">
              <b style="display:flex;align-items:center;gap:5px">${ic('star', 14, true)} Aapka Review: ${b.customer_rating}/5</b>
              <span class="badge ok">Reviewed</span>
            </div>
            ${b.customer_comment ? `<div class="mut" style="font-size:12px;margin-top:4px">"${esc(b.customer_comment)}"</div>` : ''}
          </div>
        ` : `
          <button class="btn sm acc" style="width:100%" onclick="openReviewModal(${b.id})">
            ${ic('star', 15)} Rating & Review Dein
          </button>
        `}
        <div class="mut" style="margin-top:6px;font-size:12px;display:flex;align-items:center;gap:5px">
          ${cx ? 'Sirf visit fee li gayi.' : `${ic('shieldCheck', 14)} 30 din ki warranty active hai.`}
        </div>
      </div>
    ` : ''}

    <!-- Digital Invoice & Receipt + 1-Click Repeat Booking -->
    ${(b.status === 'completed' || b.status === 'closed' || isCan) ? `
      <div class="row" style="margin-top:10px;gap:8px">
        ${(b.status === 'completed' || b.status === 'closed') ? `
          <button class="btn sm ghost" style="flex:1.4;font-weight:700;color:var(--pri);border-color:var(--pri)" onclick="openInvoiceModal(${b.id})">
            ${ic('fileText', 15)} Digital Invoice
          </button>
        ` : ''}
        <button class="btn sm acc" style="flex:1" onclick="repeatBooking(${b.id})">
          ${ic('repeat', 15)} Book Again
        </button>
      </div>
    ` : ''}

    <!-- Customer Complaint / Issue Support -->
    ${!isCan ? `
      <button class="btn sm ghost" style="margin-top:8px;width:100%;font-size:12px;color:var(--mut)" onclick="openComplaintModal(${b.id})">
        ${ic('alert', 14)} Shikayat ya Problem Darj Karein
      </button>
    ` : ''}

    ${(S.myComplaints || []).filter((c) => c.booking_id === b.id).map((c) => `
      <div class="card" style="background:var(--warn-soft);border-color:var(--warn);margin-top:8px;padding:8px 12px">
        <div class="row">
          <b style="font-size:12px">Ticket #${c.id}: ${esc(c.category)}</b>
          <span class="adm-badge ${c.status}">${c.status}</span>
        </div>
        <div class="mut" style="font-size:11.5px;margin-top:3px">${esc(c.description)}</div>
        ${c.resolution_notes ? `<div style="font-size:11.5px;color:var(--pri);margin-top:4px"><b>FixMate Resolution:</b> ${esc(c.resolution_notes)}</div>` : ''}
        ${c.refund_amount ? `<div style="font-size:11.5px;color:var(--ok);font-weight:700">₹${c.refund_amount} refund aapke wallet mein jud gaya</div>` : ''}
      </div>
    `).join('')}
  </div>`;
}

function bk() {
  return `<h2 style="font-size:22px;margin-top:20px">My Bookings</h2>
  ${S.B.length ? S.B.map(bkc).join('') : emptyBox('list', 'Abhi koi booking nahi hai', 'Apne ghar ke liye trusted technician book karein.', `<button class="btn acc" style="max-width:220px" onclick="go('home')">Service Chuno</button>`)}`;
}

/* ========================================================
   SCREEN 7: MONEY & WALLET SCREEN
   ======================================================== */
function mo() {
  return `<h2 style="font-size:22px;margin-top:20px">FixMate Money</h2>
  <div class="hd" style="border-radius:22px;margin:0 0 14px">
    <div>Wallet balance</div>
    <b style="font-size:34px">${inr(S.w)}</b>
    <div style="font-size:12px;opacity:0.9;margin-top:4px">Har booking par 5% instant cashback</div>
  </div>
  <div class="row" style="margin-bottom:8px">
    <button class="btn ghost" onclick="topup(100)">+ ₹100</button>
    <button class="btn ghost" onclick="topup(500)">+ ₹500</button>
  </div>
  <div class="mut" style="margin-bottom:12px">Demo topup. Asli payment Razorpay se integrated hai.</div>
  ${S.tx.map((t) => `
    <div class="card row">
      <span>${esc(t[0])}</span>
      <b style="color:${t[1] < 0 ? 'var(--bad)' : 'var(--ok)'}">${t[1] < 0 ? '-' : '+'}${inr(Math.abs(t[1]))}</b>
    </div>
  `).join('')}`;
}

/* ========================================================
   SCREEN 8: CUSTOMER PROFILE & ADDRESS MANAGEMENT
   ======================================================== */
function pf() {
  const u = S.user || { name: 'Customer', phone: '9876543210', id: 1 };
  return `<button class="back" onclick="go('home')">${ic('arrowLeft', 16)} Wapas Home</button>
  <h2 style="font-size:22px">Aapka Profile</h2>

  <div class="card row" style="justify-content:space-between">
    <div class="row" style="justify-content:flex-start">
      <div class="av">${esc(u.name[0].toUpperCase())}</div>
      <div>
        <b>${esc(u.name)}</b>
        <div class="mut">+91 ${esc(u.phone)} • ${esc(u.role)}</div>
      </div>
    </div>
    <button class="btn sm ghost" onclick="theme()" title="Switch theme">${ic(isDarkTheme() ? 'sun' : 'moon', 15)} ${isDarkTheme() ? 'Light' : 'Dark'}</button>
  </div>

  <!-- Phase 8 Services & Account Hub -->
  <h2 style="margin-top:18px">Protection, Plans & Family</h2>
  <div class="hub-grid">
    <button class="hub-tile" onclick="openAmcModal()">
      <span class="hub-tile-ico">${ic('shieldCheck', 18)}</span>
      <b>AMC Annual Plans</b>
      <span class="mut">${(S.myAmcSubs || []).filter((x) => x.status === 'active').length} Active Plan(s)</span>
    </button>
    <button class="hub-tile" onclick="openWarrantyModal()">
      <span class="hub-tile-ico">${ic('award', 18)}</span>
      <b>Service Warranty</b>
      <span class="mut">History & Coverage</span>
    </button>
    <button class="hub-tile" onclick="openFamilyModal()">
      <span class="hub-tile-ico">${ic('users', 18)}</span>
      <b>Family Accounts</b>
      <span class="mut">${(S.familyMembers || []).length} Member(s)</span>
    </button>
    <button class="hub-tile" onclick="openRemindersModal()">
      <span class="hub-tile-ico">${ic('clock', 18)}</span>
      <b>Service Reminders</b>
      <span class="mut">${(S.reminders || []).filter((r) => r.enabled).length} Scheduled</span>
    </button>
  </div>
  <button class="btn sm ghost" style="margin-top:10px" onclick="openPincodeModal()">
    ${ic('pin', 15)} Check Serviceable Pincode Area (Dhanbad)
  </button>

  <div class="row" style="margin-top:20px">
    <h2 style="margin:0">Saved Addresses</h2>
    <button class="btn sm" style="width:auto;padding:7px 14px;font-size:12px" onclick="openAddAddressModal()">${ic('plus', 14)} Add New</button>
  </div>

  ${S.addresses.length ? S.addresses.map((a, idx) => {
    const full = a.address_line + (a.landmark ? ', ' + a.landmark : '') + ', ' + a.city;
    const addrIcon = a.label === 'Home' ? 'home' : (a.label === 'Work' ? 'building' : 'pin');
    return `<div class="addr-item ${S.ad === full ? 'selected' : ''}">
      <div>
        <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px">${ic(addrIcon, 15)} ${esc(a.label)} ${a.is_default ? '<span class="badge ok" style="font-size:10px">Default</span>' : ''}</div>
        <div class="mut" style="font-size:13px;margin-top:2px">${esc(a.address_line)}</div>
        <div class="mut" style="font-size:11px">${esc(a.landmark || '')} ${esc(a.city)} - ${esc(a.pincode)}</div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn sm ghost" style="width:auto;padding:4px 10px;font-size:11px" onclick="selectAddressByIdx(${idx})">Use</button>
        <button class="btn sm ghost" style="width:auto;padding:4px 8px;font-size:11px;color:var(--bad)" onclick="deleteAddress(${Number(a.id) || 0})" title="Delete address">${ic('trash', 14)}</button>
      </div>
    </div>`;
  }).join('') : emptyBox('pin', 'Koi saved address nahi hai', '"+ Add New" par tap karke apna address save karein.')}

  <!-- Available Offers & Coupons -->
  <h2 style="margin-top:20px">Available Offers</h2>
  ${S.coupons.length ? S.coupons.map((c) => `
    <div class="card row" style="margin-bottom:8px">
      <div>
        <b style="color:var(--pri)">${esc(c.code)}</b>
        <div class="mut" style="font-size:12px">${esc(c.title)}</div>
        <div class="mut" style="font-size:11px">Min order: ${inr(c.min_order_amount)} ${c.max_discount ? `• Max discount: ${inr(c.max_discount)}` : ''}</div>
      </div>
      <button class="btn sm ghost" style="width:auto;padding:6px 12px;font-size:12px" onclick="copyCoupon('${esc(c.code)}')">${ic('copy', 13)} Copy</button>
    </div>
  `).join('') : '<div class="card mut">Abhi koi offer available nahi hai.</div>'}

  <h2>Refer & Earn</h2>
  <div class="card row">
    <div>
      <div>Aapka Referral Code:</div>
      <b style="font-size:18px;color:var(--pri)">FIX${String(u.id || 1).padStart(4, '0')}</b>
      <div class="mut" style="font-size:12px">Dost ko pehli booking par ₹50 cashback, aur aapko bhi ₹50.</div>
    </div>
    <button class="btn sm" style="width:auto;padding:8px 14px" onclick="copyCoupon('FIX${String(u.id || 1).padStart(4, '0')}')">${ic('share', 14)} Share</button>
  </div>

  <button class="btn acc" style="margin-top:20px" onclick="out()">${ic('logOut', 16)} Logout & Switch Account</button>`;
}

/* ========================================================
   SCREEN 9: TECHNICIAN APPLICATION (SEPARATE INTERFACE)
   ======================================================== */
function setWkTab(t) {
  S.wkTab = t;
  render();
  scrollTo(0, 0);
}

function setOnline(online) {
  act(async () => {
    const d = await api('POST', '/me/online', { online });
    S.user.online = d.online;
    render();
    toast(d.online ? 'Aap Online hain (Jobs aayengi)' : 'Aap Offline ho gaye');
  });
}

function wk() {
  const tab = S.wkTab || 'jobs';
  if (tab === 'earnings') return wk_earnings();
  if (tab === 'reviews') return wk_reviews();
  if (tab === 'profile') return wk_profile();
  return wk_jobs();
}

function wk_jobs() {
  const u = S.user, on = u.online !== false;
  const open = S.B.filter((b) => b.status === 'requested');
  const mine = S.B.filter((b) => b.status !== 'requested' && b.status !== 'cancelled');

  return `<div class="hd" style="margin-bottom:14px">
    <div class="row">
      <div>
        <div style="margin-bottom:4px">${fmLogo({ size: 28, onDark: true })}</div>
        <b style="font-size:19px">${esc(u.name)}</b>
        <div style="font-size:12.5px;opacity:0.9;display:flex;align-items:center;gap:6px">${esc(u.skill)} Expert • ${ic('star', 13, true)} ${S.wkStats.avg_rating || 4.8}</div>
      </div>
      <div class="ics">
        <button class="ic" onclick="theme()" title="Toggle theme" aria-label="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 18)}</button>
        <button class="ic" onclick="out()" title="Logout" aria-label="Logout">${ic('logOut', 18)}</button>
      </div>
    </div>
  </div>

  <!-- Availability Card -->
  <div class="wk-online-card">
    <div>
      <b style="font-size:15px;display:flex;align-items:center;gap:7px">
        <span style="width:9px;height:9px;border-radius:50%;background:${on ? 'var(--ok)' : 'var(--mut)'}"></span>
        ${on ? 'Online (Jobs Active)' : 'Offline (Duty Off)'}
      </b>
      <div class="mut" style="font-size:12px">${on ? 'Naye customer booking requests mil rahe hain' : 'Toggle karein job requests paane ke liye'}</div>
    </div>
    <button class="tg ${on ? 'on' : ''}" onclick="setOnline(${!on})" aria-label="Online toggle"></button>
  </div>

  <!-- KPI Row -->
  <div class="wk-kpi-row">
    <div class="wk-kpi-card">
      <div class="wk-kpi-val">${mine.length}</div>
      <div class="wk-kpi-lbl">Active Jobs</div>
    </div>
    <div class="wk-kpi-card">
      <div class="wk-kpi-val">${S.wkStats.completed_jobs || 0}</div>
      <div class="wk-kpi-lbl">Completed</div>
    </div>
    <div class="wk-kpi-card" onclick="setWkTab('earnings')" style="cursor:pointer">
      <div class="wk-kpi-val">${inr(S.w)}</div>
      <div class="wk-kpi-lbl">Wallet Kamai</div>
    </div>
  </div>

  <!-- Section: Incoming Job Requests -->
  <h2 style="font-size:18px;margin:16px 0 8px">Naye Requests (${open.length})</h2>
  ${on ? (
    open.length ? open.map(wreqCard).join('') : emptyBox('tool', 'Koi naya request nahi', 'Jaise hi koi customer book karega, yahan dikhai dega.')
  ) : `<div class="fm-alert warning">${ic('alertTriangle', 16)} Aap Offline hain. Naye jobs dekhne ke liye Online switch on karein.</div>`}

  <!-- Section: Assigned Active Jobs -->
  <h2 style="font-size:18px;margin:20px 0 8px">Mere Active Jobs (${mine.length})</h2>
  ${mine.length ? mine.map(wcard).join('') : emptyBox('checkCircle', 'Koi assigned job nahi', 'Naye request accept karein ya Admin assignment ka intezaar karein.')}`;
}

function wreqCard(b) {
  return `<div class="job-req-card">
    <div class="row">
      <b style="font-size:15px">${esc(b.service)}</b>
      <span class="badge warn">Naya Request</span>
    </div>
    <div class="job-meta-row">
      <span>${ic('pin', 14)} ${esc(b.address)}</span>
      <span>${ic('clock', 14)} ${esc(b.slot)}</span>
    </div>
    ${b.is_emergency ? `<div class="badge bad" style="margin-bottom:8px">${ic('alertTriangle', 12)} Urgent Emergency Booking</div>` : ''}
    ${b.issue_desc ? `<div class="card" style="background:var(--soft);border:none;padding:8px 10px;margin-bottom:8px;font-size:12.5px"><b>Dikkat:</b> ${esc(b.issue_desc)}</div>` : ''}
    ${b.photo_url ? `<img src="${safeImgSrc(b.photo_url)}" class="photo-preview-thumb" style="max-height:100px;margin-bottom:8px" alt="Customer issue photo">` : ''}
    <div class="row" style="margin-top:8px">
      <button class="btn sm acc" style="flex:2" onclick="post(${b.id},'accept',null,'Job accept kiya!')">${ic('checkCircle', 15)} Accept Job</button>
      <button class="btn sm ghost" style="flex:1" onclick="toast('Job pass kar diya')">Pass</button>
    </div>
  </div>`;
}

function wcard(b) {
  const a = b.status;
  const mapQuery = encodeURIComponent(b.address + ', Dhanbad, Jharkhand');

  return `<div class="job-assigned-card">
    <div class="row">
      <b style="font-size:15px">${esc(b.service)}</b>
      <span class="badge ${b.paid ? 'ok' : ''}">${esc(b.label)}</span>
    </div>
    <div class="job-meta-row">
      <span>${ic('pin', 14)} ${esc(b.address)}</span>
      <span>${ic('clock', 14)} ${esc(b.slot)}</span>
    </div>

    ${b.issue_desc ? `<div class="card" style="background:var(--soft);border:none;padding:8px 10px;margin-bottom:8px;font-size:12.5px"><b>Customer Note:</b> ${esc(b.issue_desc)}</div>` : ''}

    <!-- Quick Navigation & Call Buttons -->
    <div class="row" style="margin-bottom:10px">
      <a href="${b.customer_lat && b.customer_lng ? `https://www.openstreetmap.org/?mlat=${b.customer_lat}&mlon=${b.customer_lng}#map=16/${b.customer_lat}/${b.customer_lng}` : `https://www.google.com/maps/search/?api=1&query=${mapQuery}`}" target="_blank" rel="noopener" class="btn sm ghost" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px">
        ${ic('nav', 14)} Navigate
      </a>
      ${b.contact_phone ? `
        <a href="tel:${esc(b.contact_phone)}" class="btn sm sec" style="text-decoration:none">
          ${ic('phone', 14)} Call Customer
        </a>
      ` : ''}
    </div>

    ${['assigned', 'on_the_way', 'inspecting', 'quoted', 'in_progress'].includes(a) ? `
      <div class="card" style="background:${S.wkSharingBookingId === b.id || b.tracking_active ? 'var(--ok-soft)' : 'var(--soft)'};border-color:${S.wkSharingBookingId === b.id || b.tracking_active ? 'var(--ok)' : 'var(--bd)'};padding:10px 12px;margin-bottom:10px">
        <div class="row">
          <div style="font-size:12px">
            <b style="display:flex;align-items:center;gap:6px">${ic('radio', 15)} ${S.wkSharingBookingId === b.id || b.tracking_active ? 'Live Location Sharing Active' : 'Share Live Location'}</b>
            <div class="mut" style="font-size:11px">Sirf is active job ke dauran customer ko live map & ETA dikhega.</div>
          </div>
          <button class="btn sm ${S.wkSharingBookingId === b.id ? 'ghost' : 'acc'}" style="width:auto;padding:6px 12px;font-size:11.5px" onclick="toggleWorkerLocationSharing(${b.id})">
            ${S.wkSharingBookingId === b.id ? `${ic('stopCircle', 14)} Stop GPS` : `${ic('locate', 14)} Share GPS`}
          </button>
        </div>
      </div>
    ` : ''}

    <!-- Lifecycle Actions -->
    ${a === 'assigned' ? `
      <button class="btn acc" onclick="post(${b.id},'on-the-way',null,'Customer ko notify kiya: Aap raste mein hain')">
        ${ic('nav', 16)} Main Nikal Gaya (On The Way)
      </button>
    ` : ''}

    ${a === 'on_the_way' ? `
      <div class="job-step-box">
        <div style="font-weight:700;font-size:13px;margin-bottom:4px">Customer ke ghar pahunch kar 4-digit code daalein:</div>
        <input id="c${b.id}" type="tel" inputmode="numeric" maxlength="4" placeholder="----" style="font-size:24px;letter-spacing:8px;text-align:center;font-weight:800;margin:6px 0">
        
        <label class="btn sm ghost" style="display:flex;margin:6px 0;cursor:pointer">
          <input type="file" accept="image/*" style="display:none" onchange="onWorkerStartPhoto(event, ${b.id})">
          ${ic('camera', 15)} ${S.wkStartPhotos[b.id] ? 'Start Photo Proof Attached' : 'Start Photo Proof (Optional)'}
        </label>
        
        <button class="btn acc" onclick="workerStartJob(${b.id})">${ic('checkCircle', 16)} Code Verify & Kaam Shuru</button>
      </div>
    ` : ''}

    ${a === 'inspecting' ? `
      <div class="job-step-box">
        <div style="font-weight:700;font-size:13px">Inspection Poora: Quote Bhejein</div>
        <div class="mut" style="font-size:12px;margin:4px 0 8px">Service visiting/base fee ${inr(b.price)} jud chuka hai. Spare parts ka kharcha daalein:</div>
        <input id="q${b.id}" type="number" min="0" placeholder="Spare parts ka kharcha (₹), 0 agar koi part nahi" style="margin-bottom:8px">
        <input id="qd${b.id}" type="text" placeholder="Spare parts details (e.g. Capacitor, copper pipe)" style="margin-bottom:8px">
        <button class="btn acc" onclick="post(${b.id},'quote',{parts:+$('q${b.id}').value||0,parts_desc:($('qd${b.id}')?.value||'').trim()||null},'Quote bhej diya! Customer approval ka intezaar karein.')">
          ${ic('send', 15)} Quote Bhejo (Customer Approval)
        </button>
      </div>
    ` : ''}

    ${a === 'quoted' ? `
      <div class="fm-alert warning" style="margin-top:10px">
        ${ic('clock', 16)}
        <div>
          <b>Customer Approval Pending</b>
          <div style="font-size:12px;margin-top:2px">Quote Total: <b>${inr(b.total)}</b> (Service: ${inr(b.price)} + Parts: ${inr(b.parts)})</div>
        </div>
      </div>
    ` : ''}

    ${a === 'in_progress' ? `
      <div class="job-step-box">
        <div style="font-weight:700;font-size:13px;color:var(--pri);display:flex;align-items:center;gap:6px">${ic('tool', 15)} Kaam Chal Raha Hai</div>
        <div class="mut" style="font-size:12px;margin:4px 0 8px">Kaam khatam hone par final photo attach karein aur complete mark karein:</div>
        
        <label class="btn sm ghost" style="display:flex;margin:6px 0;cursor:pointer">
          <input type="file" accept="image/*" style="display:none" onchange="onWorkerCompletePhoto(event, ${b.id})">
          ${ic('camera', 15)} ${S.wkCompletePhotos[b.id] ? 'Completion Photo Proof Attached' : 'Completion Photo Proof (Optional)'}
        </label>
        
        <button class="btn acc" onclick="workerCompleteJob(${b.id})">${ic('checkCircle', 16)} Kaam Poora Hua (Mark Complete)</button>
      </div>
    ` : ''}

    ${a === 'completed' || a === 'closed' ? `
      <div class="card" style="background:var(--soft);border:none;margin-top:10px;padding:10px 12px">
        <b style="display:flex;align-items:center;gap:6px">${ic(b.paid ? 'checkCircle' : 'clock', 15)} ${b.paid ? 'Payment Received!' : 'Payment Pending'}</b>
        <div class="mut" style="font-size:12px;margin-top:2px">
          ${b.paid ? `Aapka hissa ${inr(Math.round(b.total * 0.85))} FixMate wallet mein jud chuka hai.` : `Customer dwara ${inr(b.total)} ka payment pending hai.`}
        </div>
        <button class="btn sm ghost" style="margin-top:8px;width:100%" onclick="openInvoiceModal(${b.id})">
          ${ic('fileText', 15)} View Job Invoice & Breakdown
        </button>
      </div>
    ` : ''}
  </div>`;
}

function onWorkerStartPhoto(ev, id) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    S.wkStartPhotos[id] = e.target.result;
    render();
    toast('Start photo attach ho gayi!');
  };
  reader.readAsDataURL(file);
}

function onWorkerCompletePhoto(ev, id) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    S.wkCompletePhotos[id] = e.target.result;
    render();
    toast('Completion photo attach ho gayi!');
  };
  reader.readAsDataURL(file);
}

function workerStartJob(id) {
  const code = ($('c' + id)?.value || '').trim();
  if (!code || code.length !== 4) {
    toast('Customer ka 4-digit code daalein');
    return;
  }
  const photo = S.wkStartPhotos[id] || null;
  act(async () => {
    await api('POST', `/bookings/${id}/start`, { code, start_photo_url: photo });
    await refresh();
    render();
    toast('Start code verify ho gaya! Kaam shuru.');
  });
}

function workerCompleteJob(id) {
  stopWorkerGpsWatch();
  const photo = S.wkCompletePhotos[id] || null;
  act(async () => {
    await api('POST', `/bookings/${id}/complete`, { complete_photo_url: photo });
    await refresh();
    render();
    toast('Kaam poora mark ho gaya! Live tracking band aur bill generate hua.');
  });
}

function wk_earnings() {
  return `<div class="hd" style="margin-bottom:14px">
    <div>Kamai & Wallet</div>
    <b style="font-size:34px">${inr(S.w)}</b>
    <div style="font-size:13px;opacity:0.9;margin-top:4px">Total Lifetime Kamai: ${inr(S.wkStats.total_earnings || S.w)}</div>
  </div>

  <div class="card" style="border-left:4px solid var(--pri)">
    <div style="font-weight:800;font-size:15px;color:var(--pri);display:flex;align-items:center;gap:6px">${ic('wallet', 16)} FixMate Partner Payout Model</div>
    <div class="row" style="margin-top:8px">
      <span>Technician Share (Aapka Hissa)</span>
      <b style="color:var(--ok)">85%</b>
    </div>
    <div class="row" style="margin-top:4px">
      <span>Platform Fee (Support + Guarantee)</span>
      <b class="mut">15%</b>
    </div>
    <div class="mut" style="font-size:11.5px;margin-top:8px">Har payment poora hone par aapka 85% hissa turant wallet mein credit hota hai.</div>
  </div>

  <h2 style="font-size:18px;margin:18px 0 10px">Earnings & Transaction History</h2>
  ${S.tx.length ? S.tx.map((t) => `
    <div class="card row" style="margin-bottom:8px">
      <div>
        <div style="font-weight:700;font-size:13.5px">${esc(t[0])}</div>
        <div class="mut" style="font-size:11px">Verified Payout</div>
      </div>
      <b style="font-size:15px;color:${t[1] < 0 ? 'var(--bad)' : 'var(--ok)'}">
        ${t[1] < 0 ? '-' : '+'}${inr(Math.abs(t[1]))}
      </b>
    </div>
  `).join('') : emptyBox('wallet', 'Abhi koi transaction nahi hai', 'Completed jobs ke payouts yahan dikhenge.')}`;
}

function wk_reviews() {
  const rating = S.wkStats.avg_rating || 4.8;
  const count = S.wkStats.review_count || S.wkReviews.length;

  return `<h2 style="font-size:22px;margin-top:20px">Ratings & Customer Reviews</h2>
  
  <div class="card" style="text-align:center;padding:24px 16px;margin-bottom:16px">
    <div style="font-size:42px;font-weight:800;color:var(--pri);line-height:1">${rating}</div>
    <div class="star-rating-row" style="margin:8px 0">
      ${[1, 2, 3, 4, 5].map((s) => `<span style="color:${s <= Math.round(rating) ? '#F59E0B' : '#CBD5E1'}">${ic('star', 20, s <= Math.round(rating))}</span>`).join('')}
    </div>
    <div class="mut" style="font-size:13px">${count} Verified Customer Reviews</div>
    <div class="badge ok" style="margin-top:10px">${ic('award', 13)} Top Rated Technician</div>
  </div>

  <h2 style="font-size:18px;margin-bottom:10px">Customer Feedback</h2>
  ${S.wkReviews.length ? S.wkReviews.map((r) => `
    <div class="card" style="margin-bottom:10px">
      <div class="row">
        <b>${esc(r.customer_name || 'Customer')}</b>
        <span class="badge warn">${ic('star', 12, true)} ${r.rating}/5</span>
      </div>
      <div class="mut" style="font-size:11.5px;margin:2px 0 6px">${esc(r.service_name || 'Service')}</div>
      ${r.comment ? `<div style="font-size:13px;line-height:1.4">"${esc(r.comment)}"</div>` : '<div class="mut" style="font-size:12px">Rating di gayi</div>'}
    </div>
  `).join('') : emptyBox('star', 'Abhi koi review nahi mila', 'Completed jobs ke baad customer feedback yahan aayega.')}`;
}

function wk_profile() {
  const u = S.user || {};
  return `<h2 style="font-size:22px;margin-top:20px">Technician Profile & Verification</h2>

  <div class="card row" style="justify-content:flex-start;margin-bottom:14px">
    <div class="av">${esc((u.name || 'W')[0].toUpperCase())}</div>
    <div>
      <b style="font-size:16px">${esc(u.name)}</b>
      <div class="mut">+91 ${esc(u.phone)}</div>
      <div style="margin-top:4px">
        ${u.id_verified ? `<span class="badge ok">${ic('shieldCheck', 12)} FixMate Verified Pro</span>` : `<span class="badge warn">${ic('alertTriangle', 12)} Verification In Review</span>`}
      </div>
    </div>
  </div>

  <div class="card">
    <h3 style="margin:0 0 12px;font-size:16px">Profile Information</h3>
    
    <label style="font-size:13px;font-weight:700">Kaam ka prakar (Skill / Category)</label>
    <select id="wk-skill" style="margin:6px 0 12px">
      ${CATS.map((c) => `<option value="${c}" ${u.skill === c ? 'selected' : ''}>${c}</option>`).join('')}
    </select>

    <label style="font-size:13px;font-weight:700">Experience (Kitne saal ka tajurba hai?)</label>
    <input id="wk-exp" type="number" min="0" max="40" value="${esc(u.experience_years != null ? u.experience_years : 3)}" style="margin:6px 0 12px">

    <label style="font-size:13px;font-weight:700">Service Areas in Dhanbad</label>
    <input id="wk-areas" placeholder="e.g. Saraidhela, Bank More, Hirapur, Katras" value="${esc(u.service_areas || 'All Dhanbad')}" style="margin:6px 0 14px">

    <button class="btn acc" onclick="saveWorkerProfile()">${ic('checkCircle', 16)} Save Profile Changes</button>
  </div>

  <button class="btn ghost" style="margin-top:16px;color:var(--bad);width:100%" onclick="out()">
    ${ic('logOut', 16)} Logout & Switch Account
  </button>`;
}

function saveWorkerProfile() {
  const skill = $('wk-skill')?.value;
  const exp = +$('wk-exp')?.value || 0;
  const areas = $('wk-areas')?.value;

  act(async () => {
    const res = await api('PUT', '/worker/profile', {
      skill,
      experience_years: exp,
      service_areas: areas
    });
    S.user = res.user;
    try {
      const stored = JSON.parse(localStorage.getItem('fm_auth') || '{}');
      stored.u = res.user;
      localStorage.setItem('fm_auth', JSON.stringify(stored));
    } catch (e) {}
    render();
    toast('Technician profile update ho gaya!');
  });
}

/* ========================================================
   MODALS: ADDRESSES, RESCHEDULE, AND REVIEWS
   ======================================================== */
function openAddressModal() {
  S.modal = 'addresses';
  render();
}

function openAddAddressModal() {
  S.modal = 'addAddress';
  render();
}

function openRescheduleModal(id) {
  S.rescheduleBookingId = id;
  S.rescheduleSlot = SL[0];
  S.modal = 'reschedule';
  render();
}

function openReviewModal(id) {
  S.reviewBookingId = id;
  S.reviewRating = 5;
  S.reviewComment = '';
  S.modal = 'review';
  render();
}

function closeModal() {
  if (S.trackingPollTimer) {
    clearInterval(S.trackingPollTimer);
    S.trackingPollTimer = null;
  }
  if (S.leafletMap) {
    try { S.leafletMap.remove(); } catch (e) {}
    S.leafletMap = null;
  }
  S.modal = null;
  render();
}

function selectAddressByIdx(idx) {
  const addr = (S.addresses || [])[idx];
  if (addr) selectAddress(addr);
}

function selectAddress(addr) {
  const full = addr.address_line + (addr.landmark ? ', ' + addr.landmark : '') + ', ' + addr.city;
  S.ad = full;
  S.activeAddrId = addr.id;
  if (addr.lat && addr.lng) {
    S.customerLat = Number(addr.lat);
    S.customerLng = Number(addr.lng);
  }
  S.modal = null;
  render();
  toast('Address set: ' + addr.label);
}

function saveNewAddress() {
  const lbl = ($('new-addr-label')?.value || 'Home').trim();
  const line = ($('new-addr-line')?.value || '').trim();
  const lmark = ($('new-addr-lmark')?.value || '').trim();
  const cty = ($('new-addr-city')?.value || 'Dhanbad').trim();
  const pin = ($('new-addr-pin')?.value || '826001').trim();
  const isDef = $('new-addr-def')?.checked ? 1 : 0;

  if (!line) {
    toast('Address line likhna zaruri hai');
    return;
  }

  act(async () => {
    const res = await api('POST', '/addresses', {
      label: lbl,
      address_line: line,
      landmark: lmark,
      city: cty,
      pincode: pin,
      is_default: isDef
    });
    await refresh();
    selectAddress(res.address);
    toast('Address save ho gaya');
  });
}

function deleteAddress(id) {
  if (!confirm('Kya aap is address ko delete karna chahte hain?')) return;
  act(async () => {
    await api('DELETE', `/addresses/${id}`);
    await refresh();
    render();
    toast('Address delete kar diya');
  });
}

function submitReschedule() {
  const id = S.rescheduleBookingId;
  const slot = S.rescheduleSlot || SL[0];
  act(async () => {
    await api('POST', `/bookings/${id}/reschedule`, { slot });
    await refresh();
    closeModal();
    toast('Time slot reschedule ho gaya');
  });
}

function setReviewRating(r) {
  S.reviewRating = r;
  render();
}

function submitReview() {
  const id = S.reviewBookingId;
  const rating = S.reviewRating || 5;
  const comment = ($('review-comment')?.value || '').trim();

  act(async () => {
    await api('POST', '/reviews', {
      booking_id: id,
      rating,
      comment
    });
    await refresh();
    closeModal();
    toast('Shukriya! Review submit ho gaya ⭐');
  });
}

function renderModal() {
  if (!S.modal) return '';

  if (S.modal === 'addresses') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('pin', 18)} Service Address Chunein</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        ${S.addresses.length ? S.addresses.map((a, idx) => {
          const full = a.address_line + (a.landmark ? ', ' + a.landmark : '') + ', ' + a.city;
          const isSel = S.ad === full;
          const addrIcon = a.label === 'Home' ? 'home' : (a.label === 'Work' ? 'building' : 'pin');
          return `<div class="addr-item ${isSel ? 'selected' : ''}" onclick="selectAddressByIdx(${idx})">
            <div>
              <b style="font-size:14px;display:flex;align-items:center;gap:6px">${ic(addrIcon, 14)} ${esc(a.label)}</b>
              <div class="mut" style="font-size:13px">${esc(a.address_line)}</div>
              <div class="mut" style="font-size:11px">${esc(a.landmark || '')} ${esc(a.city)}</div>
            </div>
            ${isSel ? '<span class="badge ok">Selected</span>' : '<button class="btn sm ghost" style="width:auto;padding:4px 10px;font-size:11px">Chuno</button>'}
          </div>`;
        }).join('') : '<div class="card mut">Abhi koi address save nahi hai.</div>'}
        <button class="btn acc" style="margin-top:14px" onclick="openAddAddressModal()">${ic('plus', 16)} Naya Address Jodein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'addAddress') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('pin', 18)} Naya Address Jodein</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <label style="font-size:13px;font-weight:700">Type</label>
        <select id="new-addr-label" style="margin:6px 0 12px">
          <option value="Home">Home</option>
          <option value="Work">Office / Work</option>
          <option value="Other">Other</option>
        </select>
        <label style="font-size:13px;font-weight:700">Pata (House No, Building, Gali)</label>
        <input id="new-addr-line" placeholder="e.g. Flat 302, Green Valley Apartments" style="margin:6px 0 12px">
        <label style="font-size:13px;font-weight:700">Landmark</label>
        <input id="new-addr-lmark" placeholder="e.g. Near City Center Chowk" style="margin:6px 0 12px">
        <div class="row">
          <div style="flex:1">
            <label style="font-size:13px;font-weight:700">Shahar</label>
            <input id="new-addr-city" value="Dhanbad" style="margin:6px 0 12px">
          </div>
          <div style="flex:1">
            <label style="font-size:13px;font-weight:700">Pincode</label>
            <input id="new-addr-pin" value="826001" style="margin:6px 0 12px">
          </div>
        </div>
        <label class="row" style="justify-content:flex-start;gap:8px;margin-bottom:16px;cursor:pointer">
          <input type="checkbox" id="new-addr-def" checked style="width:auto;margin:0">
          <span style="font-size:13px">Default address banayein</span>
        </label>
        <button class="btn acc" onclick="saveNewAddress()">${ic('checkCircle', 16)} Save Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'reschedule') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('clock', 18)} Time Slot Badlein (Reschedule)</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="mut" style="font-size:13px;margin-bottom:14px">Apni suvidha ke anusaar naya time slot chunein:</div>
        <div class="chips" style="flex-direction:column;gap:8px;overflow:visible">
          ${SL.map((s) => `
            <button class="chip ${S.rescheduleSlot === s ? 'on' : ''}" style="width:100%;justify-content:flex-start;padding:12px 16px" onclick="S.rescheduleSlot='${esc(s)}';render()">
              ${ic('clock', 14)} ${esc(s)}
            </button>
          `).join('')}
        </div>
        <button class="btn acc" style="margin-top:16px" onclick="submitReschedule()">${ic('checkCircle', 16)} Reschedule Confirm Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'review') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('star', 18)} Service Rating & Feedback</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="mut" style="text-align:center;font-size:13px">Kaam kaisa laga? Star rating chunein:</div>
        <div class="star-rating-row">
          ${[1, 2, 3, 4, 5].map((r) => `
            <button class="star-btn ${S.reviewRating >= r ? 'active' : ''}" onclick="setReviewRating(${r})" aria-label="${r} stars">${ic('star', 28, S.reviewRating >= r)}</button>
          `).join('')}
        </div>
        <div style="text-align:center;font-weight:800;color:var(--pri);margin-bottom:12px">${S.reviewRating}/5 Stars</div>
        <label style="font-size:13px;font-weight:700">Aapka Anubhav / Review</label>
        <textarea id="review-comment" placeholder="Worker ka kaam, time aur vyavhaar kaisa tha?" rows="3" style="margin:6px 0 16px"></textarea>
        <button class="btn acc" onclick="submitReview()">${ic('send', 16)} Review Submit Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'complaint') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('alertTriangle', 18)} Shikayat / Report Issue</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <label style="font-size:13px;font-weight:700">Issue Category</label>
        <select id="comp-cat" style="margin:6px 0 12px">
          <option value="Quality of Work">Quality of Work (Kaam sahi se nahi hua)</option>
          <option value="Delay in Service">Delay in Service (Worker late aaya)</option>
          <option value="Technician Behavior">Technician Behavior (Vyavhaar sahi nahi tha)</option>
          <option value="Pricing Dispute">Pricing Dispute (Quote ya charges galat hain)</option>
          <option value="Parts Issue">Parts Issue (Duplicate ya kharab spare parts)</option>
          <option value="Other">Other / Any other issue</option>
        </select>
        <label style="font-size:13px;font-weight:700">Dikkat ka vistaar se vivaran (Description)</label>
        <textarea id="comp-desc" placeholder="Apni dikkat vistaar se batayein taaki admin team iska jaldi samadhan kar sake..." rows="4" style="margin:6px 0 12px"></textarea>
        <label class="row" style="justify-content:flex-start;gap:8px;margin-bottom:16px;cursor:pointer">
          <input type="checkbox" id="comp-refund" checked style="width:auto;margin:0">
          <span style="font-size:13px">Mujhe is booking ka refund chahiye</span>
        </label>
        <button class="btn acc" onclick="submitComplaint()">${ic('send', 16)} Ticket Darj Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'adminAssign') {
    const b = (S.admBookings || []).find((x) => x.id === S.assignBookingId);
    const techList = (S.admWorkers || []).filter((w) =>
      (w.verification_status || (w.id_verified ? 'approved' : 'pending')) === 'approved' && w.account_status !== 'suspended'
    );
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('userCheck', 18)} Assign Approved Provider</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="mut" style="font-size:13px;margin-bottom:10px">Booking #${b?.id || ''}: <b>${esc(b?.service_name || '')}</b> (${esc(b?.customer_name || '')})</div>
        ${techList.length ? `
          <label style="font-size:13px;font-weight:700">Approved Provider Chunein:</label>
          <select id="adm-assign-worker" style="margin:6px 0 16px">
            ${techList.map((w) => `<option value="${w.id}">${esc(w.name)} (${esc(w.skill || 'General')}) - ${w.online ? 'Online' : 'Offline'}</option>`).join('')}
          </select>
          <button class="btn acc" onclick="submitAdminAssign()">${ic('checkCircle', 16)} Provider Assign Karein</button>
        ` : `<div class="fm-alert warning">${ic('alertTriangle', 15)} Koi approved provider available nahi hai. Pehle Providers tab se KYC approve karein.</div>`}
      </div>
    </div>`;
  }

  if (S.modal === 'adminResolve') {
    const c = (S.admComplaints || []).find((x) => x.id === S.resolveComplaintId);
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('checkCircle', 18)} Resolve Ticket #${c?.id || ''}</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="card" style="background:var(--soft);border:none;margin-bottom:12px;font-size:12px">
          <b>Customer:</b> ${esc(c?.customer_name || '')} (${esc(c?.customer_phone || '')})<br>
          <b>Category:</b> ${esc(c?.category || '')}<br>
          <b>Issue:</b> "${esc(c?.description || '')}"
        </div>
        <label style="font-size:13px;font-weight:700">Status</label>
        <select id="adm-res-status" style="margin:6px 0 12px">
          <option value="resolved">Resolved (Samasya hal ho gayi)</option>
          <option value="in_investigation">In Investigation (Jaanch chal rahi hai)</option>
          <option value="closed">Closed (Ticket band)</option>
        </select>
        <label style="font-size:13px;font-weight:700">Resolution Notes (Customer ke liye sandesh)</label>
        <textarea id="adm-res-notes" rows="3" style="margin:6px 0 12px" placeholder="e.g. Apology accepted and refund credited to wallet."></textarea>
        <label style="font-size:13px;font-weight:700">Wallet Refund Amount (₹)</label>
        <input id="adm-res-refund" type="number" min="0" max="5000" placeholder="0 agar refund nahi dena" style="margin:6px 0 16px">
        <button class="btn acc" onclick="submitAdminResolve()">${ic('checkCircle', 16)} Submit Resolution & Refund</button>
      </div>
    </div>`;
  }

  if (S.modal === 'adminAddService') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('plus', 18)} Nayi Service Catalog Mein Jodein</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <label style="font-size:13px;font-weight:700">Category</label>
        <select id="new-svc-cat" style="margin:6px 0 12px">
          ${CATS.map((c) => `<option value="${c}">${c}</option>`).join('')}
        </select>
        <label style="font-size:13px;font-weight:700">Service ka Naam</label>
        <input id="new-svc-name" placeholder="e.g. Inverter battery acid top-up" style="margin:6px 0 12px">
        <label style="font-size:13px;font-weight:700">Base Price (₹)</label>
        <input id="new-svc-price" type="number" min="1" max="100000" placeholder="e.g. 299" style="margin:6px 0 16px">
        <button class="btn acc" onclick="submitAdminAddService()">${ic('plus', 16)} Service Add Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'adminEditPrice') {
    const svc = S.editSvc;
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('edit', 18)} Service Price Update</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="mut" style="font-size:13px;margin-bottom:12px"><b>${esc(svc?.name || '')}</b> (${esc(svc?.cat || '')})</div>
        <label style="font-size:13px;font-weight:700">Naya Price (₹)</label>
        <input id="edit-svc-price" type="number" min="1" max="100000" value="${svc?.price || ''}" style="margin:6px 0 16px">
        <button class="btn acc" onclick="submitAdminEditPrice()">${ic('checkCircle', 16)} Price Save Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'adminAddCoupon') {
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('tag', 18)} Naya Promo Coupon Create Karein</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <label style="font-size:13px;font-weight:700">Coupon Code</label>
        <input id="new-cpn-code" placeholder="e.g. FESTIVE100" style="margin:6px 0 12px;text-transform:uppercase">
        <label style="font-size:13px;font-weight:700">Title / Display Tag</label>
        <input id="new-cpn-title" placeholder="e.g. Festival Special Flat ₹100 Off" style="margin:6px 0 12px">
        <div class="row">
          <div style="flex:1">
            <label style="font-size:13px;font-weight:700">Discount Type</label>
            <select id="new-cpn-type" style="margin:6px 0 12px">
              <option value="flat">Flat (₹)</option>
              <option value="percentage">Percentage (%)</option>
            </select>
          </div>
          <div style="flex:1">
            <label style="font-size:13px;font-weight:700">Discount Value</label>
            <input id="new-cpn-val" type="number" placeholder="100" style="margin:6px 0 12px">
          </div>
        </div>
        <label style="font-size:13px;font-weight:700">Minimum Order Amount (₹)</label>
        <input id="new-cpn-min" type="number" placeholder="400" style="margin:6px 0 16px">
        <button class="btn acc" onclick="submitAdminAddCoupon()">${ic('plus', 16)} Coupon Create Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'invoice') {
    const inv = S.activeInvoice;
    if (!inv) return '';
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet invoice-sheet" onclick="event.stopPropagation()" style="max-height:90vh;overflow-y:auto;padding:20px">
        <div class="modal-header" style="margin-bottom:12px;display:flex;align-items:flex-start;justify-content:space-between">
          <div>
            <h3 style="margin:0;font-size:18px">${ic('fileText', 18)} FixMate Tax Invoice</h3>
            <div class="mut" style="font-size:11px;margin-top:2px">${esc(inv.invoice_number)} · Date: ${esc(inv.date)} · ${inv.paid ? 'PAID' : 'UNPAID'}</div>
          </div>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;background:var(--soft);padding:12px;border-radius:12px;margin-bottom:14px;font-size:12px">
          <div>
            <span class="mut" style="font-size:10px;text-transform:uppercase;font-weight:700">Customer Details</span><br>
            <b>${esc(inv.customer?.name || 'Customer')}</b><br>
            ${esc(inv.customer?.phone || '')}<br>
            <span class="mut">${esc(inv.customer?.address || 'Dhanbad')}</span>
          </div>
          <div>
            <span class="mut" style="font-size:10px;text-transform:uppercase;font-weight:700">Service Details</span><br>
            <b>${esc(inv.service?.name || 'Service')}</b><br>
            Slot: ${esc(inv.service?.slot || '')}<br>
            ${inv.technician ? `Tech: <b>${esc(inv.technician.name)}</b> ${inv.technician.verified ? '(Verified)' : ''}` : 'Tech: Pending'}
          </div>
        </div>

        <div style="font-weight:700;font-size:13px;margin-bottom:8px">Itemized Breakdown</div>
        <table class="inv-table">
          <thead>
            <tr>
              <th>Item</th>
              <th style="text-align:right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${(inv.items || []).map((it) => `
              <tr>
                <td>
                  <b>${esc(it.title)}</b>
                  ${it.note ? `<div class="mut" style="font-size:11px">${esc(it.note)}</div>` : ''}
                </td>
                <td style="text-align:right;font-weight:700;color:${it.amount < 0 ? 'var(--ok)' : 'var(--ink)'}">
                  ${it.amount < 0 ? '-' : ''}${inr(Math.abs(it.amount))}
                </td>
              </tr>
            `).join('')}
            <tr style="border-top:1.5px solid var(--bd)">
              <td>Taxable Value</td>
              <td style="text-align:right">₹${inv.gst?.taxable_value ?? inv.subtotal}</td>
            </tr>
            <tr>
              <td class="mut">CGST (9%)</td>
              <td style="text-align:right" class="mut">₹${inv.gst?.cgst_amount ?? 0}</td>
            </tr>
            <tr>
              <td class="mut">SGST (9%)</td>
              <td style="text-align:right" class="mut">₹${inv.gst?.sgst_amount ?? 0}</td>
            </tr>
            <tr style="border-top:2px solid var(--bd);font-size:14px;font-weight:800">
              <td>Total Payable</td>
              <td style="text-align:right;color:var(--pri)">${inr(inv.total)}</td>
            </tr>
          </tbody>
        </table>

        ${inv.warranty ? `
          <div class="fm-alert info" style="margin-bottom:14px">
            ${ic('shieldCheck', 18)}
            <div>
              <div style="font-weight:700;color:var(--pri);font-size:12px">
                ${inv.warranty.service_warranty_days}-Day Service Warranty ${inv.warranty.parts_warranty_days ? `+ ${inv.warranty.parts_warranty_days}-Day Parts Warranty` : ''}
              </div>
              <div class="mut" style="font-size:11px;margin-top:2px">
                Valid until <b>${esc(inv.warranty.valid_until)}</b>. ${esc(inv.warranty.terms)}
              </div>
            </div>
          </div>
        ` : ''}

        <div class="row" style="gap:10px">
          <button class="btn acc" style="flex:1" onclick="downloadPdfInvoice(${S.activeInvoiceBookingId})">
            ${ic('printer', 16)} Download / Print Tax Invoice
          </button>
          <button class="btn ghost" style="width:auto;padding:12px 18px" onclick="closeModal()">Band Karein</button>
        </div>
      </div>
    </div>`;
  }

  if (S.modal === 'tracking') {
    const tr = S.activeTracking;
    if (!tr) return '';
    const wLoc = tr.worker_location;
    const cLoc = tr.customer_location;
    const tl = tr.timeline || [];

    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:92vh;overflow-y:auto">
        <div class="modal-header">
          <div>
            <h3 style="margin:0;font-size:18px">${ic('map', 18)} ${t('track.title')}</h3>
            <div class="mut" style="font-size:12px;margin-top:2px">Booking #${tr.booking_id} · ${esc(trStatus(tr.status) || tr.status_label)}</div>
          </div>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>

        ${tr.tracking_active && wLoc ? `
          <div class="card" style="background:var(--ok-soft);border-color:var(--ok);padding:10px 12px;margin-bottom:12px">
            <div class="row">
              <div>
                <b style="color:var(--ok);font-size:14px;display:flex;align-items:center;gap:6px">${ic('radio', 15)} ${t('track.live_active')}</b>
                <div class="mut" style="font-size:11.5px">Updated: ${new Date(wLoc.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
              </div>
              <div style="text-align:right">
                ${wLoc.eta_minutes ? `<b style="font-size:18px;color:var(--pri)">~${wLoc.eta_minutes} min</b>` : '<b style="color:var(--pri)">En Route</b>'}
                ${wLoc.distance_km != null ? `<div class="mut" style="font-size:11px">${wLoc.distance_km} km away</div>` : ''}
              </div>
            </div>
          </div>
        ` : `
          <div class="fm-alert info" style="margin-bottom:12px">
            ${ic(tr.is_active_job ? 'clock' : 'lock', 16)}
            <div>
              ${tr.is_active_job ? t('track.pending_msg') : t('track.privacy_msg')}
            </div>
          </div>
        `}

        <div id="live-track-map" class="live-map-box"></div>

        ${tr.technician ? `
          <div class="card row" style="margin-top:12px;padding:10px 12px">
            <div>
              <b>${esc(tr.technician.name)}</b> ${tr.technician.verified ? `<span class="badge ok" style="font-size:10px">${ic('shieldCheck', 11)} Verified</span>` : ''}
              <div class="mut" style="font-size:11.5px">${esc(tr.technician.skill)} · ${esc(cLoc?.address || '')}</div>
            </div>
            ${tr.technician.contact_phone ? `<a href="tel:${esc(tr.technician.contact_phone)}" class="btn sm acc" style="width:auto;padding:6px 12px;text-decoration:none">${ic('phone', 14)} Call</a>` : ''}
          </div>
        ` : ''}

        ${tl.length ? `
          <div style="font-weight:700;font-size:13px;margin:12px 0 6px">${t('track.status_timeline')}</div>
          <div class="card" style="padding:10px 12px;font-size:12px">
            ${tl.map((step) => `
              <div class="row" style="padding:5px 0;border-bottom:1px dashed var(--bd)">
                <span style="display:flex;align-items:center;gap:6px">${ic('checkCircle', 13)} <b>${esc(trStatus(step.new_status) || step.new_status.replace(/_/g, ' '))}</b> ${step.notes ? `— ${esc(step.notes)}` : ''}</span>
                <span class="mut" style="font-size:11px">${new Date(step.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <button class="btn ghost" style="margin-top:12px" onclick="closeModal()">${t('common.close')}</button>
      </div>
    </div>`;
  }

  if (S.modal === 'notifications') {
    const list = S.notifications || [];
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:85vh;overflow-y:auto">
        <div class="modal-header">
          <h3>${ic('bell', 18)} Status Notifications</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        ${list.length ? `
          <div style="text-align:right;margin-bottom:8px">
            <button class="btn sm ghost" style="width:auto;padding:4px 10px;font-size:11px" onclick="markAllNotificationsRead()">${ic('check', 13)} Mark All Read</button>
          </div>
          ${list.map((n) => `
            <div class="card" style="margin-bottom:8px;padding:10px 12px;background:${n.is_read ? 'var(--card)' : 'var(--pri-soft)'};border-color:${n.is_read ? 'var(--bd)' : 'var(--pri)'}">
              <div class="row">
                <b style="font-size:13px">${esc(n.title)}</b>
                <span class="mut" style="font-size:10.5px">${new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div class="mut" style="font-size:12px;margin-top:3px">${esc(n.body)}</div>
            </div>
          `).join('')}
        ` : emptyBox('bell', 'Koi naya notification nahi', 'Aapki bookings aur offers ke updates yahan dikhenge.')}
      </div>
    </div>`;
  }

  if (S.modal === 'amc') {
    const subs = S.myAmcSubs || [];
    const plans = S.amcPlans || [];
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:90vh;overflow-y:auto">
        <div class="modal-header">
          <h3>${ic('shieldCheck', 18)} Annual Maintenance Plans</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>

        ${subs.length ? `
          <div style="font-weight:800;font-size:13px;margin-bottom:6px;color:var(--pri)">Active Subscriptions</div>
          ${subs.map((s) => `
            <div class="card" style="border-color:var(--pri);background:var(--pri-soft);margin-bottom:10px;padding:12px">
              <div class="row">
                <b>${esc(s.plan_name)}</b>
                <span class="badge ok">${s.visits_remaining}/${s.visits_total} Visits Left</span>
              </div>
              <div class="mut" style="font-size:11.5px;margin-top:4px">
                Valid until: <b>${new Date(s.end_date).toLocaleDateString('en-IN')}</b> (${s.days_left} days left)
              </div>
              ${s.needs_renewal ? `<button class="btn sm acc" style="margin-top:8px" onclick="renewAmcPlan(${s.id})">${ic('refresh', 14)} Renew AMC Plan</button>` : ''}
            </div>
          `).join('')}
        ` : ''}

        <div style="font-weight:800;font-size:13px;margin:10px 0 6px">Available AMC Plans</div>
        ${plans.length ? plans.map((p) => `
          <div class="card" style="margin-bottom:10px;padding:12px">
            <div class="row">
              <div>
                <b>${esc(p.name)}</b>
                <div class="mut" style="font-size:11.5px">${esc(p.category)} · ${p.validity_months} Months · ${p.visits_included} Visits</div>
              </div>
              <b style="font-size:16px;color:var(--pri)">${inr(p.price)}</b>
            </div>
            <div style="font-size:11.5px;margin-top:8px;color:var(--ok);display:flex;gap:5px;align-items:flex-start">${ic('checkCircle', 14)} <span><b>Includes:</b> ${esc(p.inclusions)}</span></div>
            <div style="font-size:11.5px;margin-top:4px;color:var(--mut);display:flex;gap:5px;align-items:flex-start">${ic('xCircle', 14)} <span><b>Excludes:</b> ${esc(p.exclusions)}</span></div>
            <button class="btn sm acc" style="margin-top:10px" onclick="subscribeAmcPlan(${p.id}, '${esc(p.name)}', ${p.price})">
              Subscribe via Wallet (${inr(p.price)})
            </button>
          </div>
        `).join('') : '<div class="card mut">Loading AMC plans...</div>'}
      </div>
    </div>`;
  }

  if (S.modal === 'warranty') {
    const hist = S.warrantyHistory || [];
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:90vh;overflow-y:auto">
        <div class="modal-header">
          <h3>${ic('award', 18)} Service History & Warranty</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        ${hist.length ? hist.map((h) => `
          <div class="card" style="margin-bottom:10px;padding:12px;border-color:${h.warranty_active ? 'var(--pri)' : 'var(--bd)'}">
            <div class="row">
              <b>#${h.booking_id} ${esc(h.service)}</b>
              <span class="badge ${h.warranty_active ? 'ok' : ''}">${h.warranty_active ? `${ic('shieldCheck', 12)} Under Warranty` : 'Expired / N/A'}</span>
            </div>
            <div class="mut" style="font-size:12px;margin-top:4px">
              Completed: ${new Date(h.completed_at).toLocaleDateString('en-IN')} · Tech: <b>${esc(h.technician_name)}</b>
            </div>
            ${h.parts_desc ? `<div style="font-size:12px;margin-top:4px;display:flex;align-items:center;gap:5px">${ic('tool', 13)} Parts Replaced: <b>${esc(h.parts_desc)}</b> (${inr(h.parts_cost)})</div>` : ''}
            <div class="mut" style="font-size:11.5px;margin-top:4px">${esc(h.warranty_terms)}</div>
            <div class="row" style="margin-top:8px">
              <button class="btn sm ghost" style="flex:1" onclick="openInvoiceModal(${h.booking_id})">${ic('fileText', 14)} Invoice</button>
              <button class="btn sm acc" style="flex:1" onclick="repeatBooking(${h.booking_id})">${ic('repeat', 14)} Rebook</button>
            </div>
          </div>
        `).join('') : emptyBox('award', 'Koi warranty record nahi', 'Completed services ke baad 30-day warranty certificate yahan dikhega.')}
      </div>
    </div>`;
  }

  if (S.modal === 'family') {
    const list = S.familyMembers || [];
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:90vh;overflow-y:auto">
        <div class="modal-header">
          <h3>${ic('users', 18)} Family Members</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        ${list.length ? list.map((m) => `
          <div class="card row" style="margin-bottom:8px;padding:10px 12px">
            <div>
              <b>${esc(m.member_name)}</b> <span class="badge">${esc(m.relation)}</span>
              <div class="mut" style="font-size:12px">+91 ${esc(m.member_phone)} · Booking permitted</div>
            </div>
            <button class="btn sm ghost" style="width:auto;padding:4px 10px;color:var(--bad)" onclick="deleteFamilyMember(${m.id})">${ic('trash', 14)}</button>
          </div>
        `).join('') : '<div class="card mut" style="margin-bottom:12px">Koi family member add nahi hai.</div>'}
        <div style="font-weight:700;font-size:13px;margin:10px 0 6px">+ Add Family Member</div>
        <input id="fam-name" placeholder="Name (e.g. Maa / Papa)" style="margin-bottom:8px">
        <input id="fam-phone" type="tel" maxlength="10" placeholder="10-digit Phone Number" style="margin-bottom:8px">
        <input id="fam-rel" placeholder="Relation (Parents, Spouse, Sibling)" value="Parents" style="margin-bottom:12px">
        <button class="btn acc" onclick="saveFamilyMember()">${ic('plus', 16)} Member Jodein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'reminders') {
    const list = S.reminders || [];
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()" style="max-height:90vh;overflow-y:auto">
        <div class="modal-header">
          <h3>${ic('clock', 18)} Maintenance Reminders</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        ${list.length ? list.map((r) => `
          <div class="card row" style="margin-bottom:8px;padding:10px 12px">
            <div>
              <b>${esc(r.title)}</b>
              <div class="mut" style="font-size:11.5px">${esc(r.category)} · Every ${r.interval_months} mo · Due: ${new Date(r.next_due_date).toLocaleDateString('en-IN')}</div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn sm ${r.enabled ? 'acc' : 'ghost'}" style="width:auto;padding:4px 10px;font-size:11px" onclick="toggleReminder(${r.id})">${r.enabled ? 'ON' : 'OFF'}</button>
              <button class="btn sm ghost" style="width:auto;padding:4px 8px;color:var(--bad)" onclick="deleteReminder(${r.id})">${ic('trash', 14)}</button>
            </div>
          </div>
        `).join('') : '<div class="card mut" style="margin-bottom:12px">Abhi koi reminder set nahi hai.</div>'}
        <div style="font-weight:700;font-size:13px;margin:10px 0 6px">+ New Reminder</div>
        <select id="rem-cat" style="margin-bottom:8px">
          <option value="AC Repair">AC Repair (Seasonal Servicing)</option>
          <option value="RO & Water Purifier">RO Filter Replacement</option>
          <option value="Washing Machine">Washing Machine Care</option>
          <option value="Electrician">Electrical Safety Check</option>
        </select>
        <input id="rem-title" placeholder="Title (e.g. Summer Split AC Jet Wash)" style="margin-bottom:8px">
        <input id="rem-int" type="number" min="1" max="24" value="6" placeholder="Repeat every (months)" style="margin-bottom:12px">
        <button class="btn acc" onclick="saveReminder()">${ic('clock', 16)} Reminder Set Karein</button>
      </div>
    </div>`;
  }

  if (S.modal === 'pincode') {
    const chk = S.pincodeCheckResult;
    return `<div class="modal-overlay" onclick="closeModal()">
      <div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="modal-header">
          <h3>${ic('pin', 18)} Service Area Checker</h3>
          <button class="modal-close" onclick="closeModal()" aria-label="Close">${ic('x', 18)}</button>
        </div>
        <div class="mut" style="font-size:12.5px;margin-bottom:10px">Dhanbad mein apna 6-digit pincode daal kar service availability check karein:</div>
        <div class="row" style="gap:8px;margin-bottom:12px">
          <input id="pin-check-input" type="tel" maxlength="6" placeholder="e.g. 826001" style="margin:0;flex:1">
          <button class="btn sm acc" style="width:auto;padding:12px 16px" onclick="checkPincodeServiceability()">Check</button>
        </div>
        ${chk ? `
          <div class="fm-alert ${chk.serviceable ? 'success' : 'error'}">
            ${ic(chk.serviceable ? 'checkCircle' : 'xCircle', 18)}
            <div>
              <b>${chk.serviceable ? 'Service Available!' : 'Not Yet Serviceable'}</b><br>
              ${esc(chk.message)}
            </div>
          </div>
        ` : ''}
      </div>
    </div>`;
  }

  return '';
}

/* ========================================================
   PHASE 4: ADMIN DASHBOARD & COMPLAINTS ACTIONS
   ======================================================== */
function openComplaintModal(bookingId) {
  S.complaintBookingId = bookingId;
  S.modal = 'complaint';
  render();
}

function submitComplaint() {
  const cat = $('comp-cat')?.value || 'Quality of Work';
  const desc = ($('comp-desc')?.value || '').trim();
  const ref = $('comp-refund')?.checked;

  if (desc.length < 5) {
    toast('Problem ka vistaar se vivaran likhein (kam se kam 5 akshar)');
    return;
  }

  act(async () => {
    const res = await api('POST', '/complaints', {
      booking_id: S.complaintBookingId,
      category: cat,
      description: desc,
      refund_requested: ref
    });
    await refresh();
    closeModal();
    toast('Ticket #' + res.ticket_id + ' darj ho gayi! Hamari team jald call karegi.');
  });
}

function setAdmTab(tab) {
  S.admTab = tab;
  render();
}

function openAdminAssignModal(bookingId) {
  S.assignBookingId = bookingId;
  S.modal = 'adminAssign';
  render();
}

function submitAdminAssign() {
  const workerId = +$('adm-assign-worker')?.value;
  if (!workerId) {
    toast('Technician select karein');
    return;
  }
  act(async () => {
    const res = await api('POST', `/admin/bookings/${S.assignBookingId}/assign`, { worker_id: workerId });
    await refresh();
    closeModal();
    toast(res.message);
  });
}

function toggleTechVerification(techId, newStatus) {
  act(async () => {
    const res = await api('POST', `/admin/technicians/${techId}/verify`, { verified: Boolean(newStatus) });
    await refresh();
    render();
    toast(res.message);
  });
}

function openAdminAddServiceModal() {
  S.modal = 'adminAddService';
  render();
}

function submitAdminAddService() {
  const cat = $('new-svc-cat')?.value;
  const name = ($('new-svc-name')?.value || '').trim();
  const price = +$('new-svc-price')?.value;

  if (!name || name.length < 2) {
    toast('Service ka naam likhein');
    return;
  }
  if (!price || price < 1) {
    toast('Valid price likhein');
    return;
  }

  act(async () => {
    const res = await api('POST', '/admin/services', { cat, name, price });
    SV.push({
      id: res.service.id,
      c: res.service.cat,
      n: res.service.name,
      p: res.service.price,
      r: res.service.rating || 4.8,
      k: 'New',
      e: getCatIcon(res.service.cat)
    });
    await refresh();
    closeModal();
    toast('Nayi service catalog mein live ho gayi!');
  });
}

function openAdminEditPriceModal(svc) {
  S.editSvc = svc;
  S.modal = 'adminEditPrice';
  render();
}

function submitAdminEditPrice() {
  const p = +$('edit-svc-price')?.value;
  if (!p || p < 1) {
    toast('Valid price likhein');
    return;
  }
  const sId = S.editSvc.id;
  act(async () => {
    await api('PUT', `/admin/services/${sId}`, { price: p });
    const local = SV.find((x) => x.id === sId);
    if (local) local.p = p;
    await refresh();
    closeModal();
    toast('Service price update ho gaya!');
  });
}

function openAdminAddCouponModal() {
  S.modal = 'adminAddCoupon';
  render();
}

function submitAdminAddCoupon() {
  const code = ($('new-cpn-code')?.value || '').trim().toUpperCase();
  const title = ($('new-cpn-title')?.value || '').trim();
  const discount_type = $('new-cpn-type')?.value;
  const discount_value = +$('new-cpn-val')?.value;
  const min_order_amount = +$('new-cpn-min')?.value || 0;

  if (!code || code.length < 3) {
    toast('Code kam se kam 3 akshar ka ho');
    return;
  }
  if (!title) {
    toast('Coupon title likhein');
    return;
  }
  if (!discount_value || discount_value <= 0) {
    toast('Valid discount value likhein');
    return;
  }

  act(async () => {
    await api('POST', '/admin/coupons', {
      code,
      title,
      discount_type,
      discount_value,
      min_order_amount
    });
    await refresh();
    closeModal();
    toast(`Coupon ${code} create ho gaya!`);
  });
}

function deactivateCoupon(id) {
  if (!confirm('Kya aap is coupon ko deactivate karna chahte hain?')) return;
  act(async () => {
    await api('DELETE', `/admin/coupons/${id}`);
    await refresh();
    render();
    toast('Coupon deactivate ho gaya');
  });
}

function openAdminResolveModal(complaintId) {
  S.resolveComplaintId = complaintId;
  S.modal = 'adminResolve';
  render();
}

function submitAdminResolve() {
  const st = $('adm-res-status')?.value || 'resolved';
  const notes = ($('adm-res-notes')?.value || '').trim();
  const ref = +$('adm-res-refund')?.value || 0;

  act(async () => {
    const res = await api('POST', `/admin/complaints/${S.resolveComplaintId}/resolve`, {
      status: st,
      resolution_notes: notes,
      refund_amount: ref
    });
    await refresh();
    closeModal();
    toast(res.message);
  });
}

/* ========================================================
   PHASE 5: DIGITAL INVOICES & PDF RECEIPTS
   ======================================================== */
async function openInvoiceModal(bookingId) {
  try {
    toast('Invoice load ho raha hai...');
    const res = await api('GET', `/bookings/${bookingId}/invoice`);
    if (res && res.invoice) {
      S.activeInvoiceBookingId = bookingId;
      S.activeInvoice = res.invoice;
      S.modal = 'invoice';
      render();
    } else {
      toast(res?.error || 'Invoice load nahi ho saka');
    }
  } catch (err) {
    toast(err.message || 'Invoice fetch failed');
  }
}

async function downloadPdfInvoice(bookingId) {
  const token = S.token;
  if (!token) {
    toast('Pehle login karein');
    return;
  }
  const baseUrl = getApiBase();
  const url = `${baseUrl}/api/bookings/${encodeURIComponent(bookingId)}/invoice/html`;
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) {
      toast('Invoice download nahi ho saka');
      return;
    }
    const html = await resp.text();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const w = window.open(blobUrl, '_blank', 'noopener');
    if (!w) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `FixMate-Invoice-${bookingId}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    toast(err.message || 'Invoice fetch failed');
  }
}

/* ========================================================
   PHASE 7: LIVE TECHNICIAN TRACKING & NOTIFICATIONS
   ======================================================== */
function captureCustomerGps() {
  if (!navigator.geolocation) {
    toast('GPS location is not supported in this browser');
    return;
  }
  toast('Capturing your GPS location pin...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      S.customerLat = Number(pos.coords.latitude.toFixed(6));
      S.customerLng = Number(pos.coords.longitude.toFixed(6));
      S.bkMapConfirmed = true;
      render();
      toast('GPS location pin saved and confirmed!');
    },
    (err) => {
      toast(err.code === 1 ? 'Please allow Location permission in your browser' : 'Could not fetch GPS location. Tap the map to pin.');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function stopWorkerGpsWatch() {
  if (S.wkWatchId != null && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(S.wkWatchId); } catch (e) {}
    S.wkWatchId = null;
  }
  S.wkSharingBookingId = null;
}

async function toggleWorkerLocationSharing(bookingId) {
  if (S.wkSharingBookingId === bookingId) {
    stopWorkerGpsWatch();
    try {
      await api('POST', `/bookings/${bookingId}/location`, { stop: true });
      await refresh();
    } catch (e) {}
    render();
    toast('Live GPS location sharing stopped');
    return;
  }

  if (!navigator.geolocation) {
    toast('GPS geolocation is not available on this device');
    return;
  }

  const agreed = window.confirm('Share your live GPS location with this customer and FixMate admin while this booking is active? Tracking automatically stops when the job finishes.');
  if (!agreed) return;

  stopWorkerGpsWatch();
  toast('Checking device GPS permission...');

  let firstPush = true;
  const sendCoords = async (pos) => {
    try {
      await api('POST', `/bookings/${bookingId}/location`, {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        consent_granted: firstPush
      });
      firstPush = false;
    } catch (e) {
      if (e.message && (/active job/i.test(e.message) || /sirf active/i.test(e.message))) {
        stopWorkerGpsWatch();
        render();
      }
    }
  };

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      S.wkSharingBookingId = bookingId;
      await sendCoords(pos);
      await refresh();
      render();
      toast('Live GPS Sharing Active! Customer & Admin can track arrival ETA.');

      S.wkWatchId = navigator.geolocation.watchPosition(
        sendCoords,
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
      );
    },
    (err) => {
      toast(err.code === 1
        ? 'Location permission denied! Allow Location access in browser settings.'
        : 'GPS signal unavailable. Please enable device location.');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

async function openTrackingModal(bookingId) {
  S.trackingBookingId = bookingId;
  await fetchAndRenderTracking(bookingId);
  S.modal = 'tracking';
  render();
  setTimeout(() => renderLeafletTrackingMap(S.activeTracking), 80);

  if (S.trackingPollTimer) clearInterval(S.trackingPollTimer);
  S.trackingPollTimer = setInterval(async () => {
    if (S.modal !== 'tracking') return;
    await fetchAndRenderTracking(bookingId);
    if (S.modal === 'tracking') {
      render();
      setTimeout(() => renderLeafletTrackingMap(S.activeTracking), 60);
    }
  }, 5000);
}

async function fetchAndRenderTracking(bookingId) {
  try {
    const res = await api('GET', `/bookings/${bookingId}/tracking`);
    if (res && res.booking_id) {
      S.activeTracking = res;
    }
  } catch (err) {
    toast(err.message || 'Tracking data load nahi ho saka');
  }
}

function renderLeafletTrackingMap(tr) {
  const el = $('live-track-map');
  if (!el || !tr) return;

  const wLoc = tr.worker_location;
  const cLoc = tr.customer_location;
  const hasW = tr.tracking_active && wLoc && Number.isFinite(wLoc.lat) && Number.isFinite(wLoc.lng);
  const hasC = cLoc && Number.isFinite(cLoc.lat) && Number.isFinite(cLoc.lng);

  // Default city center for Dhanbad when coordinates are not yet shared
  const centerLat = hasW ? wLoc.lat : (hasC ? cLoc.lat : 23.7957);
  const centerLng = hasW ? wLoc.lng : (hasC ? cLoc.lng : 86.4304);

  if (!window.L) {
    el.innerHTML = `<div style="padding:18px;text-align:center;font-size:12px;color:var(--mut)">
      <b>OpenStreetMap Preview</b><br>
      ${hasW ? `Technician Coords: ${wLoc.lat.toFixed(4)}, ${wLoc.lng.toFixed(4)}` : 'Waiting for live GPS signal from technician...'}
    </div>`;
    return;
  }

  if (S.leafletMap) {
    try { S.leafletMap.remove(); } catch (e) {}
    S.leafletMap = null;
  }

  const map = window.L.map(el).setView([centerLat, centerLng], 14);
  S.leafletMap = map;
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(map);

  const bounds = [];
  if (hasC) {
    const custIcon = window.L.divIcon({
      className: 'map-pin-badge',
      html: `<div style="background:#1677E8;color:#fff;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(22,119,232,.4);display:inline-flex;align-items:center;gap:4px">${ic('home', 12)} Customer</div>`,
      iconSize: [96, 26]
    });
    window.L.marker([cLoc.lat, cLoc.lng], { icon: custIcon }).addTo(map).bindPopup('Service Address: ' + esc(cLoc.address));
    bounds.push([cLoc.lat, cLoc.lng]);
  }

  if (hasW) {
    const techIcon = window.L.divIcon({
      className: 'map-pin-badge',
      html: `<div style="background:#08A6C1;color:#fff;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(8,166,193,.4);display:inline-flex;align-items:center;gap:4px">${ic('nav', 12)} Tech ${wLoc.eta_minutes ? `(${wLoc.eta_minutes}m)` : ''}</div>`,
      iconSize: [104, 26]
    });
    window.L.marker([wLoc.lat, wLoc.lng], { icon: techIcon }).addTo(map).bindPopup(esc(tr.technician?.name || 'Technician'));
    bounds.push([wLoc.lat, wLoc.lng]);
  }

  if (hasW && hasC) {
    window.L.polyline([[wLoc.lat, wLoc.lng], [cLoc.lat, cLoc.lng]], {
      color: '#1677E8',
      weight: 3,
      dashArray: '6, 8'
    }).addTo(map);
  }

  if (bounds.length >= 2) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], 15);
  }
}

async function openNotificationsModal() {
  try {
    const res = await api('GET', '/notifications');
    S.notifications = res.notifications || [];
    S.unreadNotifications = res.unread_count || 0;
  } catch (e) {}
  S.modal = 'notifications';
  render();
}

async function markAllNotificationsRead() {
  try {
    await api('POST', '/notifications/read', {});
    S.unreadNotifications = 0;
    S.notifications = (S.notifications || []).map((n) => ({ ...n, is_read: 1 }));
    render();
    toast('Sabhi notifications padhe gaye');
  } catch (e) {}
}

/* ========================================================
   PHASE 8: AMC PLANS, REPEAT BOOKING, FAMILY, REMINDERS & WARRANTY
   ======================================================== */
async function repeatBooking(bookingId) {
  try {
    const res = await api('GET', `/bookings/${bookingId}/repeat-preview`);
    const idx = SV.findIndex((s) => s.id === res.service.id || s.n === res.service.name);
    if (idx < 0) {
      toast('Service catalog mein nahi mili');
      return;
    }
    SV[idx].p = res.service.price;
    S.sv = idx;
    S.ad = res.previous_booking.address || S.ad;
    S.bookingIssue = res.previous_booking.issue_desc || '';
    S.selectedFamilyMember = res.previous_booking.family_member_name || '';
    S.pay = res.previous_booking.pay || 'wallet';
    S.appliedCoupon = null;
    S.selectedAmcSubId = null;
    S.modal = null;
    S.scr = 'book';
    render();
    scrollTo(0, 0);
    const note = res.price_changed ? `Live updated price: ${inr(res.service.price)}. ` : '';
    const techNote = res.availability.available ? `${res.availability.online_technicians} tech(s) online.` : 'Schedule later slot.';
    toast(`Pre-filled! ${note}${techNote}`);
  } catch (err) {
    toast(err.message || 'Repeat booking fail hui');
  }
}

async function openAmcModal() {
  try {
    const [plansRes, myRes] = await Promise.all([
      api('GET', '/amc/plans'),
      api('GET', '/amc/my').catch(() => ({ subscriptions: [] }))
    ]);
    S.amcPlans = plansRes.plans || [];
    S.myAmcSubs = myRes.subscriptions || [];
  } catch (e) {}
  S.modal = 'amc';
  render();
}

function subscribeAmcPlan(planId, name, price) {
  if (!confirm(`Confirm subscription to "${name}" for ${inr(price)} from FixMate Wallet?`)) return;
  act(async () => {
    const res = await api('POST', '/amc/subscribe', { plan_id: planId, payment_method: 'wallet' });
    await refresh();
    await openAmcModal();
    toast(res.message);
  });
}

function renewAmcPlan(subId) {
  act(async () => {
    const res = await api('POST', `/amc/${subId}/renew`, { payment_method: 'wallet' });
    await refresh();
    await openAmcModal();
    toast(res.message);
  });
}

async function openWarrantyModal() {
  try {
    const res = await api('GET', '/bookings/warranty-history');
    S.warrantyHistory = res.history || [];
  } catch (e) {}
  S.modal = 'warranty';
  render();
}

async function openFamilyModal() {
  try {
    const res = await api('GET', '/family');
    S.familyMembers = res.members || [];
  } catch (e) {}
  S.modal = 'family';
  render();
}

function saveFamilyMember() {
  const member_name = ($('fam-name')?.value || '').trim();
  const member_phone = ($('fam-phone')?.value || '').trim();
  const relation = ($('fam-rel')?.value || 'Family').trim();
  if (member_name.length < 2) { toast('Member ka naam likhein'); return; }
  if (!/^[6-9]\d{9}$/.test(member_phone)) { toast('Valid 10-digit mobile number daalein'); return; }

  act(async () => {
    await api('POST', '/family', { member_name, member_phone, relation });
    await openFamilyModal();
    toast('Family member add ho gaya!');
  });
}

function deleteFamilyMember(id) {
  act(async () => {
    await api('DELETE', `/family/${id}`);
    await openFamilyModal();
    toast('Member hataya gaya');
  });
}

async function openRemindersModal() {
  try {
    const res = await api('GET', '/reminders');
    S.reminders = res.reminders || [];
  } catch (e) {}
  S.modal = 'reminders';
  render();
}

function saveReminder() {
  const category = $('rem-cat')?.value || 'AC Repair';
  const title = ($('rem-title')?.value || '').trim();
  const interval_months = +$('rem-int')?.value || 6;
  if (title.length < 3) { toast('Reminder title likhein'); return; }

  act(async () => {
    await api('POST', '/reminders', { category, title, interval_months });
    await openRemindersModal();
    toast('Reminder save ho gaya!');
  });
}

function toggleReminder(id) {
  act(async () => {
    const res = await api('PUT', `/reminders/${id}/toggle`, {});
    await openRemindersModal();
    toast(res.message);
  });
}

function deleteReminder(id) {
  act(async () => {
    await api('DELETE', `/reminders/${id}`);
    await openRemindersModal();
    toast('Reminder delete ho gaya');
  });
}

function openPincodeModal() {
  S.pincodeCheckResult = null;
  S.modal = 'pincode';
  render();
}

async function checkPincodeServiceability() {
  const pin = ($('pin-check-input')?.value || '').trim();
  if (!/^\d{6}$/.test(pin)) { toast('Valid 6-digit pincode daalein'); return; }
  try {
    const res = await api('GET', `/service-areas/check?pincode=${encodeURIComponent(pin)}`);
    S.pincodeCheckResult = res;
    render();
  } catch (err) {
    toast(err.message);
  }
}

/* ========================================================
   ADMIN DASHBOARD VIEWS
   ======================================================== */
function adm() {
  const cur = S.admTab || 'overview';
  const u = S.user || { name: 'Master Admin', phone: '9999999999' };
  const openComplaints = (S.admComplaints || []).filter((c) => c.status === 'open').length;
  const navItems = [
    { id: 'overview', label: 'Overview', icon: 'layoutDashboard' },
    { id: 'bookings', label: 'Bookings', icon: 'list' },
    { id: 'techs', label: 'Technicians', icon: 'tool' },
    { id: 'catalog', label: 'Catalog & Pricing', icon: 'tag' },
    { id: 'complaints', label: 'Support Tickets', icon: 'alert', badge: openComplaints }
  ];

  return `<div class="adm-shell">
    <aside class="adm-sidebar" aria-label="Founder Admin navigation">
      <div style="padding:4px 4px 12px;border-bottom:1.5px solid var(--bd)">
        ${fmLogo({ size: 36, subtitle: 'Founder Console' })}
      </div>
      <nav class="adm-side-nav">
        ${navItems.map((it) => `
          <button class="adm-side-btn ${cur === it.id ? 'on' : ''}" onclick="setAdmTab('${it.id}')">
            <span class="lbl">${ic(it.icon, 17)} ${it.label}</span>
            ${it.badge ? `<span class="badge ${cur === it.id ? '' : 'warn'}" style="${cur === it.id ? 'background:rgba(255,255,255,0.22);color:#fff' : ''}">${it.badge}</span>` : ''}
          </button>
        `).join('')}
      </nav>
      <div style="margin-top:auto;padding-top:12px;border-top:1.5px solid var(--bd);display:flex;flex-direction:column;gap:8px">
        <div style="font-size:12px">
          <b>${esc(u.name)}</b>
          <div class="mut">${esc(u.phone)}</div>
        </div>
        <div class="row" style="gap:6px">
          <button class="btn sm ghost" style="flex:1" onclick="theme()" title="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 15)}</button>
          <button class="btn sm ghost" style="flex:2;color:var(--bad)" onclick="out()">${ic('logOut', 15)} Logout</button>
        </div>
      </div>
    </aside>

    <div class="adm-main">
      <div class="adm-hero">
        <div class="row">
          <div>
            <span class="brand-badge" style="margin:0 0 6px">${ic('shieldCheck', 13)} Founder / Admin Console</span>
            <h2 style="font-size:22px;margin:0 0 2px;color:#fff">FixMate Control Center</h2>
            <div style="font-size:12.5px;opacity:0.9">${esc(u.name)} · ${esc(u.phone)}</div>
          </div>
          <div class="ics">
            <button class="ic" onclick="theme()" title="Toggle theme" aria-label="Toggle theme">${ic(isDarkTheme() ? 'sun' : 'moon', 18)}</button>
            <button class="btn sm ghost" style="background:rgba(255,255,255,0.16);color:#fff;border-color:rgba(255,255,255,0.3)" onclick="out()">
              ${ic('logOut', 15)} Logout
            </button>
          </div>
        </div>
      </div>

      <div class="adm-subnav">
        ${navItems.map((it) => `
          <button class="chip ${cur === it.id ? 'on' : ''}" onclick="setAdmTab('${it.id}')">${ic(it.icon, 14)} ${it.label}</button>
        `).join('')}
      </div>

      ${cur === 'overview' ? admOverview() : ''}
      ${cur === 'bookings' ? admBookings() : ''}
      ${cur === 'techs' ? admTechs() : ''}
      ${cur === 'catalog' ? admCatalog() : ''}
      ${cur === 'complaints' ? admComplaints() : ''}
    </div>
  </div>`;
}

function admOverview() {
  const an = S.admAnalytics || {
    total_revenue: 0,
    platform_commission: 0,
    worker_payouts: 0,
    total_bookings: 0,
    total_customers: 0,
    total_workers: 0,
    verified_workers: 0,
    total_complaints: 0,
    bookings_by_status: {},
    top_services: []
  };

  const bMap = an.bookings_by_status || {};

  return `
    <div class="adm-kpi-grid">
      <div class="adm-kpi-card highlight">
        <span class="mut" style="font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px">${ic('trendingUp', 14)} PLATFORM REVENUE</span>
        <div class="adm-kpi-val" style="color:var(--pri)">${inr(an.total_revenue || 0)}</div>
        <div class="adm-kpi-sub">FixMate 15% cut: <b>${inr(an.platform_commission || 0)}</b></div>
      </div>
      <div class="adm-kpi-card orange">
        <span class="mut" style="font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px">${ic('list', 14)} TOTAL BOOKINGS</span>
        <div class="adm-kpi-val" style="color:var(--sec-deep)">${an.total_bookings || 0}</div>
        <div class="adm-kpi-sub">${bMap.completed || 0} completed · ${bMap.requested || 0} pending</div>
      </div>
      <div class="adm-kpi-card">
        <span class="mut" style="font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px">${ic('users', 14)} CUSTOMERS & TECHS</span>
        <div class="adm-kpi-val">${an.total_customers || 0} / ${an.total_workers || 0}</div>
        <div class="adm-kpi-sub">${an.verified_workers || 0} ID Verified Technicians</div>
      </div>
      <div class="adm-kpi-card">
        <span class="mut" style="font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px">${ic('alert', 14)} SUPPORT TICKETS</span>
        <div class="adm-kpi-val">${an.total_complaints || 0}</div>
        <div class="adm-kpi-sub">${(an.complaints_by_status?.open || 0)} open tickets</div>
      </div>
    </div>

    <div class="adm-table-card">
      <div class="row" style="margin-bottom:12px">
        <b style="font-size:15px;display:flex;align-items:center;gap:6px">${ic('barChart', 16)} Top Performing Services</b>
        <button class="btn sm ghost" style="width:auto;padding:5px 12px;font-size:12px" onclick="setAdmTab('catalog')">Manage Catalog</button>
      </div>
      ${(an.top_services && an.top_services.length) ? an.top_services.map((s) => `
        <div class="adm-svc-row">
          <div>
            <b>${esc(s.name)}</b>
            <div class="mut" style="font-size:11px">${esc(s.cat)}</div>
          </div>
          <div style="text-align:right">
            <b>${s.bookings_count} bookings</b>
            <div class="mut" style="font-size:11px">${inr(s.total_revenue)} rev</div>
          </div>
        </div>
      `).join('') : '<div class="mut">No service data yet.</div>'}
    </div>

    <div class="row" style="margin-top:14px">
      <button class="btn acc" onclick="setAdmTab('bookings')">${ic('list', 16)} Review All Bookings</button>
      <button class="btn ghost" onclick="setAdmTab('complaints')">${ic('alert', 16)} Handle Tickets</button>
    </div>
  `;
}

function admBookings() {
  const list = S.admBookings || [];
  const filter = S.admBookingFilter || 'all';
  const filtered = filter === 'all' ? list : list.filter((b) => b.status === filter);

  return `
    <div class="chips" style="margin-bottom:12px">
      <button class="chip ${filter === 'all' ? 'on' : ''}" onclick="S.admBookingFilter='all';render()">All (${list.length})</button>
      <button class="chip ${filter === 'requested' ? 'on' : ''}" onclick="S.admBookingFilter='requested';render()">Requested (${list.filter((b) => b.status === 'requested').length})</button>
      <button class="chip ${filter === 'in_progress' ? 'on' : ''}" onclick="S.admBookingFilter='in_progress';render()">In Progress</button>
      <button class="chip ${filter === 'completed' ? 'on' : ''}" onclick="S.admBookingFilter='completed';render()">Completed</button>
      <button class="chip ${filter === 'cancelled' ? 'on' : ''}" onclick="S.admBookingFilter='cancelled';render()">Cancelled</button>
    </div>

    ${filtered.length ? filtered.map((b) => `
      <div class="adm-item-card">
        <div class="row">
          <b>#${b.id} ${esc(b.service_name || 'Service')}</b>
          <span class="adm-badge ${b.status}">${b.status.replace(/_/g, ' ')}</span>
        </div>
        <div class="mut" style="font-size:12px;margin:4px 0">
          Customer: <b>${esc(b.customer_name || 'Customer')}</b> (${esc(b.customer_phone || '')})<br>
          Slot: <b>${esc(b.slot)}</b> · Address: ${esc(b.address || 'Dhanbad')}
        </div>
        <div class="row" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--bd)">
          <div>
            ${b.worker_name ? `
              <span style="font-size:12px">Tech: <b>${esc(b.worker_name)}</b> (${esc(b.worker_phone || '')})</span>
            ` : `
              <span class="adm-badge open">${ic('alertTriangle', 12)} No Technician Assigned</span>
            `}
          </div>
          <b>${inr(b.total || b.base_price || 0)} · <span style="color:${b.paid ? 'var(--ok)' : 'var(--warn)'}">${b.paid ? 'Paid' : 'Unpaid'}</span></b>
        </div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm ghost" onclick="openAdminAssignModal(${b.id})">
            ${ic('userCheck', 14)} ${b.worker_name ? 'Reassign Tech' : 'Assign Technician'}
          </button>
          <button class="btn sm ghost" onclick="openInvoiceModal(${b.id})">
            ${ic('fileText', 14)} Invoice
          </button>
        </div>
      </div>
    `).join('') : emptyBox('list', 'No bookings found', 'Try changing the status filter above.')}
  `;
}

function admTechs() {
  const list = S.admWorkers || [];
  const filter = S.admTechFilter || 'all';
  const filtered = filter === 'all'
    ? list
    : (filter === 'verified' ? list.filter((w) => w.id_verified) : list.filter((w) => !w.id_verified));

  return `
    <div class="chips" style="margin-bottom:12px">
      <button class="chip ${filter === 'all' ? 'on' : ''}" onclick="S.admTechFilter='all';render()">All Techs (${list.length})</button>
      <button class="chip ${filter === 'pending' ? 'on' : ''}" onclick="S.admTechFilter='pending';render()">Pending ID (${list.filter((w) => !w.id_verified).length})</button>
      <button class="chip ${filter === 'verified' ? 'on' : ''}" onclick="S.admTechFilter='verified';render()">Verified (${list.filter((w) => w.id_verified).length})</button>
    </div>

    ${filtered.length ? filtered.map((w) => `
      <div class="adm-item-card">
        <div class="row">
          <div class="row" style="justify-content:flex-start;gap:10px">
            <span class="av" style="background:var(--pri-soft);color:var(--pri);border-radius:12px">${ic('tool', 20)}</span>
            <div>
              <b>${esc(w.name)}</b>
              <div class="mut" style="font-size:12px">${esc(w.skill || 'Technician')} · ${w.experience_years != null ? w.experience_years + ' yrs exp' : 'Experienced'}</div>
            </div>
          </div>
          <span class="adm-badge ${w.id_verified ? 'verified' : 'unverified'}">
            ${ic(w.id_verified ? 'shieldCheck' : 'alertTriangle', 12)} ${w.id_verified ? 'Verified' : 'Pending ID'}
          </span>
        </div>
        <div class="mut" style="font-size:12px;margin:8px 0">
          Phone: <b>${esc(w.phone)}</b> · Areas: ${esc(w.service_areas || 'All Dhanbad')}<br>
          Status: ${w.online ? 'Online (Ready for jobs)' : 'Offline'} · Wallet: <b>${inr(w.wallet || 0)}</b>
        </div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm ${w.id_verified ? 'ghost' : 'acc'}" onclick="toggleTechVerification(${w.id}, ${w.id_verified ? 0 : 1})">
            ${ic(w.id_verified ? 'xCircle' : 'checkCircle', 14)} ${w.id_verified ? 'Revoke Verification' : 'Approve & Issue Verified Badge'}
          </button>
          <a href="tel:${esc(w.phone)}" class="btn sm ghost" style="text-decoration:none;width:auto;padding:8px 12px">
            ${ic('phone', 14)} Call
          </a>
        </div>
      </div>
    `).join('') : emptyBox('tool', 'No technicians found', 'Registered service providers will appear here.')}
  `;
}

function admCatalog() {
  const svcs = SV || [];
  const cpns = S.coupons || [];

  return `
    <div class="row" style="margin-bottom:12px">
      <h3 style="font-size:17px;margin:0">Service Catalog (${svcs.length})</h3>
      <button class="btn sm acc" style="width:auto;padding:8px 14px" onclick="openAdminAddServiceModal()">
        ${ic('plus', 15)} Add Service
      </button>
    </div>

    <div class="adm-table-card">
      ${svcs.map((s) => `
        <div class="adm-svc-row">
          <div>
            <b>${esc(s.n)}</b>
            <div class="mut" style="font-size:11px;display:flex;align-items:center;gap:4px">${esc(s.c)} · ${ic('star', 11, true)} ${s.r || 4.8}</div>
          </div>
          <div class="row" style="justify-content:flex-end;gap:8px">
            <b style="font-size:15px;color:var(--pri)">${inr(s.p)}</b>
            <button class="btn sm ghost" style="width:auto;padding:5px 10px;font-size:11px" onclick="openAdminEditPriceModal({ id: ${s.id}, name: '${esc(s.n).replace(/'/g, "\\'")}', cat: '${esc(s.c)}', price: ${s.p} })">
              ${ic('edit', 13)} Edit Price
            </button>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="row" style="margin:20px 0 12px">
      <h3 style="font-size:17px;margin:0">Coupons & Promo Offers (${cpns.length})</h3>
      <button class="btn sm acc" style="width:auto;padding:8px 14px" onclick="openAdminAddCouponModal()">
        ${ic('plus', 15)} Add Coupon
      </button>
    </div>

    <div class="adm-table-card">
      ${cpns.length ? cpns.map((c) => `
        <div class="adm-svc-row">
          <div>
            <b style="display:flex;align-items:center;gap:5px">${ic('tag', 14)} ${esc(c.code)}</b>
            <div class="mut" style="font-size:11px">${esc(c.title)} · Min order: ${inr(c.min_order_amount || 0)}</div>
          </div>
          <div class="row" style="justify-content:flex-end;gap:8px">
            <span class="adm-badge open">${c.discount_type === 'percentage' ? c.discount_value + '% OFF' : inr(c.discount_value) + ' FLAT'}</span>
            ${c.id ? `<button class="btn sm ghost" style="color:var(--bad);width:auto;padding:4px 8px;font-size:11px" onclick="deactivateCoupon(${c.id})">Remove</button>` : ''}
          </div>
        </div>
      `).join('') : '<div class="mut">No promo coupons active.</div>'}
    </div>
  `;
}

function admComplaints() {
  const list = S.admComplaints || [];
  const filter = S.admComplaintFilter || 'all';
  const filtered = filter === 'all' ? list : list.filter((c) => c.status === filter);

  return `
    <div class="chips" style="margin-bottom:12px">
      <button class="chip ${filter === 'all' ? 'on' : ''}" onclick="S.admComplaintFilter='all';render()">All (${list.length})</button>
      <button class="chip ${filter === 'open' ? 'on' : ''}" onclick="S.admComplaintFilter='open';render()">Open (${list.filter((c) => c.status === 'open').length})</button>
      <button class="chip ${filter === 'resolved' ? 'on' : ''}" onclick="S.admComplaintFilter='resolved';render()">Resolved</button>
    </div>

    ${filtered.length ? filtered.map((c) => `
      <div class="adm-item-card">
        <div class="row">
          <b>Ticket #${c.id}: ${esc(c.category)}</b>
          <span class="adm-badge ${c.status}">${c.status}</span>
        </div>
        <div class="mut" style="font-size:12px;margin:6px 0">
          Customer: <b>${esc(c.customer_name || 'Customer')}</b> (${esc(c.customer_phone || '')})<br>
          ${c.booking_id ? `Booking #${c.booking_id}: ${esc(c.service_name || '')} (${inr(c.booking_total || 0)})<br>` : ''}
          Problem: <span style="color:var(--ink)">"${esc(c.description)}"</span>
        </div>
        ${c.refund_requested ? `
          <div class="adm-badge open" style="margin:4px 0 8px">${ic('wallet', 12)} Customer Requested Refund</div>
        ` : ''}
        ${c.resolution_notes ? `
          <div class="card" style="background:var(--soft);border:none;padding:8px 12px;margin:8px 0;font-size:12px">
            <b>Resolution Notes:</b> ${esc(c.resolution_notes)}
            ${c.refund_amount ? `<div style="color:var(--ok);font-weight:700">₹${c.refund_amount} refund issued to customer wallet</div>` : ''}
          </div>
        ` : ''}
        ${c.status !== 'resolved' && c.status !== 'closed' ? `
          <div class="row" style="margin-top:10px">
            <button class="btn sm acc" onclick="openAdminResolveModal(${c.id})">
              ${ic('checkCircle', 14)} Resolve Ticket & Issue Refund
            </button>
            <a href="tel:${esc(c.customer_phone)}" class="btn sm ghost" style="text-decoration:none;width:auto;padding:8px 12px">
              ${ic('phone', 14)} Call Customer
            </a>
          </div>
        ` : ''}
      </div>
    `).join('') : emptyBox('alert', 'No support tickets', 'Customer support tickets will appear here.')}
  `;
}

/* ========================================================
   DIAGNOSIS & SEARCH HELPER
   ======================================================== */
const KW = [
  [/gas|thanda|cooling/i, 7],
  [/\bac\b|air con/i, 6],
  [/tv|screen|display/i, 8],
  [/fan/i, 1],
  [/inverter|wiring/i, 2],
  [/switch|socket|light|bijli|current|short/i, 0],
  [/leak|tap|nal|pipe|paani/i, 3],
  [/tank/i, 5],
  [/bathroom|shower/i, 4],
  [/bike|car|gaadi|engine|brake|puncture/i, 10],
  [/padh|tuition|maths|science|class|english|coding/i, 12]
];

function askAiAboutLastDiag() {
  const q = S.lastDiagQuery || $('pb')?.value.trim() || '';
  if (!window.FixMateAI) return;
  window.FixMateAI.open('chat');
  if (q) {
    setTimeout(() => {
      if (window.FixMateAI && typeof window.FixMateAI.sendSuggested === 'function') {
        window.FixMateAI.sendSuggested(q);
      }
    }, 300);
  }
}

async function diag() {
  const v = $('pb')?.value.trim();
  if (!v) {
    toast('Pehle apni dikkat likhein ya mic se bolein');
    return;
  }
  const dg = $('dg');
  if (!dg) return;

  dg.innerHTML = `<div class="mut" style="margin-top:8px;display:flex;align-items:center;gap:6px">${ic('search', 14)} Smart Finder check kar raha hai...</div>`;

  try {
    const res = await api('POST', '/services/smart-find', { query: v });
    if (res && res.success && res.recommended_services && res.recommended_services.length > 0) {
      const top = res.recommended_services[0];
      const idx = SV.findIndex((s) => s.id === top.id || s.n === top.name);
      const causes = res.possible_causes || [];
      dg.innerHTML = `<div class="card" style="margin:10px 0 0;border-color:var(--pri);background:var(--pri-soft)">
        <div class="row">
          <b style="color:var(--pri);display:flex;align-items:center;gap:5px">${ic('search', 14)} Category: ${esc(res.detected_category)}</b>
          <span class="badge ok">${ic('star', 12, true)} ${esc(top.rating || 4.8)}</span>
        </div>
        <div style="font-weight:700;font-size:14px;margin-top:4px">${esc(top.name)} — ${esc(top.base_price)}</div>
        ${res.follow_up_question ? `<div class="mut" style="font-size:12px;margin-top:4px">${esc(res.follow_up_question)}</div>` : ''}
        ${causes.length ? `
          <div class="smart-find-causes">
            <b>Possible reasons:</b>
            <ul>${causes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
          </div>
        ` : ''}
        <div class="row" style="margin-top:10px;gap:8px">
          ${idx >= 0 ? `<button class="btn sm acc" style="flex:1" onclick="pick(${idx})">Book Karein</button>` : ''}
          <button class="btn sm ghost" style="flex:1" onclick="askAiAboutLastDiag()">${ic('sparkles', 14)} Ask AI Assistant</button>
        </div>
      </div>`;
      S.lastDiagQuery = v;
      return;
    }
  } catch (e) {}

  // Offline local fallback if backend unavailable
  const m = KW.find((k) => k[0].test(v));
  if (m && SV[m[1]]) {
    const s = SV[m[1]];
    dg.innerHTML = `<div class="card" style="margin:10px 0 0;border-color:var(--sec)">
      <b>${ic(s.e, 18)} ${esc(s.n)}</b>
      <div class="mut">Andaza: ${inr(s.p)} se ${inr(Math.round(s.p * 1.6))} (final quote worker dekh ke dega)</div>
      <button class="btn sm acc" style="margin-top:8px" onclick="pick(${m[1]})">Book karo</button>
    </div>`;
  } else {
    dg.innerHTML = '<div class="mut" style="margin-top:8px">Samajh nahi aaya. Neeche category mein se chun lo ya AI Assistant se pucho.</div>';
  }
}

function voiceDiag() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    toast('Voice search support nahi hai. Apni dikkat type karein ya AI Chat kholein.');
    return;
  }
  const btn = $('mic-diag-btn');
  try {
    const recog = new SpeechRecognition();
    recog.lang = 'hi-IN';
    recog.interimResults = false;
    if (btn) btn.classList.add('listening');
    toast('Sun raha hoon... Apni dikkat bolein');
    recog.onresult = (ev) => {
      const txt = ev.results?.[0]?.[0]?.transcript || '';
      const inp = $('pb');
      if (inp && txt) {
        inp.value = txt;
        diag();
      }
    };
    recog.onerror = (ev) => {
      if (ev.error === 'not-allowed') toast('Mic permission allow karein');
    };
    recog.onend = () => {
      if (btn) btn.classList.remove('listening');
    };
    recog.start();
  } catch (err) {
    if (btn) btn.classList.remove('listening');
    toast('Mic start error: ' + err.message);
  }
}

/* ========================================================
   BACKEND API & DATA SYNC
   ======================================================== */
function getApiBase() {
  let b = '';
  try { b = localStorage.getItem('fm_api_base'); } catch (e) {}
  if (b && (b.includes(':3000') || b.includes('192.168.') || b.includes('10.') || b.includes('localhost') || b.includes('127.0.0.1'))) {
    try { localStorage.removeItem('fm_api_base'); } catch (e) {}
    b = '';
  }
  if (!b) b = window.API_BASE_URL || '';
  if (!b && typeof location !== 'undefined' && location.origin && location.origin.startsWith('http')) {
    b = location.origin;
  }
  if (!b) b = 'https://fixmate-server-hx4n.onrender.com';
  return String(b).trim().replace(/\/+$/, '');
}

function getServerStatusLabel() {
  const b = getApiBase();
  if (!b) return 'Render (Online)';
  if (b.includes('onrender.com')) return 'Render (Online)';
  if (b.includes('localhost') || b.includes('127.0.0.1')) return 'Localhost';
  try {
    const u = new URL(b);
    return u.host;
  } catch {
    return b;
  }
}

function setCustomServerUrl() {
  const cur = getApiBase() || 'https://fixmate-server-hx4n.onrender.com';
  const u = prompt('FixMate Backend Server URL daalein (Khali chhod kar OK karenge toh Render Cloud par reset ho jayega):', cur);
  if (u !== null) {
    if (!u.trim() || u.trim().toLowerCase() === 'reset' || u.trim().toLowerCase() === 'default') {
      try { localStorage.removeItem('fm_api_base'); } catch (e) {}
      window.API_BASE_URL = 'https://fixmate-server-hx4n.onrender.com';
      toast('Render Cloud Server par reset ho gaya!');
    } else {
      localStorage.setItem('fm_api_base', u.trim());
      window.API_BASE_URL = u.trim();
      toast('Server URL save ho gaya: ' + u.trim());
    }
    setTimeout(() => location.reload(), 800);
  }
}

async function api(m, p, b) {
  const API = getApiBase();
  if (!API && (window.Capacitor?.isNativePlatform() || location.protocol === 'file:'))
    throw new Error('API_BASE_URL configure nahi hai. Hosted HTTPS ya Wi-Fi IP set karein.');
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 15000);
  let r;
  try {
    r = await fetch(API + '/api' + p, {
      method: m,
      headers: {
        'Content-Type': 'application/json',
        'x-lang': typeof getLang === 'function' ? getLang() : 'en',
        ...(S.token ? { Authorization: 'Bearer ' + S.token } : {})
      },
      body: b ? JSON.stringify(b) : undefined,
      signal: controller.signal
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Backend se response nahi mila. Thodi der baad try karo.');
    throw new Error('Server se connection nahi hua. Check karein internet chal raha hai ya Server URL sahi hai.');
  } finally {
    clearTimeout(timeout);
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && S.token) {
    if (S.scr !== 'splash') out();
    else { S.token = null; S.user = null; try { localStorage.removeItem('fm_auth'); } catch (err) {} }
    const err401 = new Error('Dobara login karo');
    err401.status = 401;
    throw err401;
  }
  if (!r.ok) {
    const e = new Error(d.message || (r.status === 503 ? 'Backend service abhi available nahi hai' : r.status >= 500 ? 'Backend error occurred' : `Request fail hui (${r.status})`));
    e.status = r.status;
    e.data = d;
    throw e;
  }
  return d;
}

async function act(fn) {
  try {
    await fn();
  } catch (e) {
    toast(e.message);
  }
}

async function refresh() {
  if (!S.user) return;
  try {
    if (S.user.role === 'admin') {
      if (typeof window.refreshAdminData === 'function') {
        await window.refreshAdminData();
      } else {
        const [analyticsRes, bookingsRes, workersRes, complaintsRes, cpnRes] = await Promise.all([
          api('GET', '/admin/analytics').catch(() => ({ analytics: {} })),
          api('GET', '/admin/bookings').catch(() => ({ bookings: [] })),
          api('GET', '/admin/users?role=worker').catch(() => ({ users: [] })),
          api('GET', '/admin/complaints').catch(() => ({ complaints: [] })),
          api('GET', '/coupons').catch(() => ({ coupons: [] }))
        ]);
        if (analyticsRes && analyticsRes.analytics) S.admAnalytics = analyticsRes.analytics;
        if (bookingsRes && bookingsRes.bookings) S.admBookings = bookingsRes.bookings;
        if (workersRes && workersRes.users) S.admWorkers = workersRes.users;
        if (complaintsRes && complaintsRes.complaints) S.admComplaints = complaintsRes.complaints;
        S.coupons = cpnRes.coupons || [];
      }
    } else if (S.user.role === 'worker') {
      const [w, b, statsRes, reviewsRes, availRes, payRes, notifRes] = await Promise.all([
        api('GET', '/wallet'),
        api('GET', '/bookings'),
        api('GET', '/worker/stats').catch(() => ({ stats: {} })),
        api('GET', '/worker/reviews').catch(() => ({ reviews: [] })),
        api('GET', '/worker/availability').catch(() => ({ availability: [] })),
        api('GET', '/worker/payments').catch(() => null),
        api('GET', '/notifications').catch(() => ({ notifications: [], unread_count: 0 }))
      ]);
      S.w = w.balance;
      S.tx = w.transactions.map((t) => [t.label, t.amount]);
      S.B = b.bookings;
      if (statsRes && statsRes.stats) S.wkStats = statsRes.stats;
      if (reviewsRes && reviewsRes.reviews) S.wkReviews = reviewsRes.reviews;
      if (availRes && Array.isArray(availRes.availability)) S.wkAvail = availRes.availability;
      if (payRes && payRes.summary) S.wkPayments = payRes;
      S.notifications = notifRes.notifications || [];
      S.unreadNotifications = notifRes.unread_count || 0;
    } else {
      const [w, b, addrRes, cpnRes, compRes, notifRes, amcRes, famRes, remRes, provRes, payRes] = await Promise.all([
        api('GET', '/wallet'),
        api('GET', '/bookings'),
        api('GET', '/addresses').catch(() => ({ addresses: [] })),
        api('GET', '/coupons').catch(() => ({ coupons: [] })),
        api('GET', '/complaints/my').catch(() => ({ complaints: [] })),
        api('GET', '/notifications').catch(() => ({ notifications: [], unread_count: 0 })),
        api('GET', '/amc/my').catch(() => ({ subscriptions: [] })),
        api('GET', '/family').catch(() => ({ members: [] })),
        api('GET', '/reminders').catch(() => ({ reminders: [] })),
        api('GET', '/providers').catch(() => ({ providers: [] })),
        api('GET', '/payments/my').catch(() => ({ payments: [], wallet_transactions: [] }))
      ]);
      S.w = w.balance;
      S.tx = w.transactions.map((t) => [t.label, t.amount]);
      S.B = b.bookings;
      S.addresses = addrRes.addresses || [];
      S.coupons = cpnRes.coupons || [];
      S.myComplaints = compRes.complaints || [];
      S.notifications = notifRes.notifications || [];
      S.unreadNotifications = notifRes.unread_count || 0;
      S.myAmcSubs = amcRes.subscriptions || [];
      S.familyMembers = famRes.members || [];
      S.reminders = remRes.reminders || [];
      if (provRes && Array.isArray(provRes.providers)) S.providers = provRes.providers;
      S.paymentsHistory = payRes.payments || [];
      S.walletTxHistory = payRes.wallet_transactions || [];

      // Auto-select default address if none chosen
      if (!S.ad && S.addresses.length) {
        const def = S.addresses.find((a) => a.is_default) || S.addresses[0];
        S.ad = def.address_line + (def.landmark ? ', ' + def.landmark : '') + ', ' + def.city;
        S.activeAddrId = def.id;
        if (def.lat && def.lng) {
          S.customerLat = Number(def.lat);
          S.customerLng = Number(def.lng);
        }
      }
    }
  } catch (e) {
    // Failsafe quiet refresh
  }
}

function post(id, path, body, msg) {
  act(async () => {
    await api('POST', `/bookings/${id}/${path}`, body || {});
    await refresh();
    render();
    if (msg) toast(msg);
  });
}

function cancelBook(id) {
  if (!confirm('Kya aap is booking ko cancel karna chahte hain? Free cancellation policy lagu hai.')) return;
  post(id, 'cancel', null, 'Booking cancel kar di gayi');
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Razorpay Checkout load nahi hua. Internet check karo.'));
    document.head.appendChild(script);
  });
}

function onlinePay(id) {
  act(async () => {
    const { order, keyId } = await api('POST', `/bookings/${id}/payment/order`, {});
    await loadRazorpay();
    const checkout = new window.Razorpay({
      key: keyId,
      amount: order.amount,
      currency: order.currency,
      name: BRAND,
      description: 'FixMate service payment',
      order_id: order.id,
      handler: async (response) => {
        try {
          await api('POST', `/bookings/${id}/payment/verify`, response);
          await refresh();
          render();
          toast('Online payment verify ho gaya!');
        } catch (e) {
          toast(e.message);
        }
      },
      modal: { ondismiss: () => toast('Payment cancel ho gaya') }
    });
    checkout.on('payment.failed', () => toast('Payment fail hui. Dobara try karo.'));
    checkout.open();
  });
}

function topup(a) {
  act(async () => {
    await api('POST', '/wallet/topup', { amount: a });
    await refresh();
    render();
    toast(inr(a) + ' wallet mein jud gaye');
  });
}

/* ========================================================
   RENDER DISPATCHER
   ======================================================== */
function render() {
  const a = $('app');
  const isAuthedView = Boolean(S.user && !['splash', 'onboarding', 'login'].includes(S.scr));
  if (document.body) {
    document.body.classList.toggle('has-user', isAuthedView);
    document.body.classList.toggle('role-admin', Boolean(isAuthedView && S.user?.role === 'admin'));
  }

  if (S.scr === 'splash') {
    a.innerHTML = splash();
  } else if (S.scr === 'onboarding') {
    a.innerHTML = onboarding();
  } else if (S.scr === 'login' || !S.user) {
    a.innerHTML = login();
  } else {
    const viewMap = {
      home: window.home,
      svcs: window.svcs,
      svcDetail: window.svcDetail,
      provider: window.providerDetail,
      book: window.book,
      bkConfirm: window.bkConfirm,
      bk: window.bk,
      mo: window.mo,
      wk: window.wk,
      pf: window.pf,
      notif: window.notif,
      adm: window.adm
    };
    const isAdminPreview = S.user?.role === 'admin' && S.scr !== 'adm';
    const previewBanner = isAdminPreview ? `
      <div class="card row" style="margin:0 0 10px;padding:10px 14px;background:var(--pri-soft);border-color:var(--pri);gap:8px;flex-wrap:wrap">
        <div style="font-size:12px">
          <b>${ic('shieldCheck', 14)} Admin Preview (${S.scr === 'wk' ? 'Provider UI' : 'Customer UI'})</b>
          <div class="mut" style="font-size:11px">Account ${esc(mk(S.user.phone))} Founder/Admin hai — full live booking test ke liye Logout karke alag mobile number se login karein.</div>
        </div>
        <div class="row" style="gap:6px">
          <button class="btn sm acc" style="width:auto" onclick="switchAdminPreview('adm')">${ic('layoutDashboard', 14)} Back to Admin</button>
          <button class="btn sm ghost" style="width:auto;color:var(--bad)" onclick="out()">${ic('logOut', 14)} Logout</button>
        </div>
      </div>
    ` : '';
    const fallbackFn = S.user?.role === 'admin' ? window.adm : (S.user?.role === 'worker' ? window.wk : window.home);
    const viewFn = viewMap[S.scr] || fallbackFn;
    a.innerHTML = renderDesktopBar() + previewBanner + viewFn() + renderModal();
    if (typeof window.afterCustomerRender === 'function') {
      setTimeout(() => window.afterCustomerRender(), 30);
    }
  }

  const showNav = isAuthedView;
  const nav = document.querySelector('.nav');
  if (nav) {
    nav.style.display = showNav ? '' : 'none';
    if (showNav) {
      const navDiv = nav.querySelector('div');
      const activeNavRole = S.user.role === 'admin'
        ? (S.scr === 'adm' ? 'admin' : (S.scr === 'wk' ? 'worker' : 'customer'))
        : (S.user.role === 'worker' ? 'worker' : 'customer');
      if (activeNavRole === 'admin') {
        const cur = S.admTab || 'overview';
        navDiv.innerHTML = `
          <button id="adm-overview" onclick="setAdmTab('overview')"><span class="ni" data-i="layoutDashboard"></span>${t('nav.overview')}</button>
          <button id="adm-bookings" onclick="setAdmTab('bookings')"><span class="ni" data-i="list"></span>${t('nav.bookings')}</button>
          <button id="adm-techs" onclick="setAdmTab('techs')"><span class="ni" data-i="tool"></span>${t('nav.providers')}</button>
          <button id="adm-customers" onclick="setAdmTab('customers')"><span class="ni" data-i="users"></span>${t('nav.customers')}</button>
          <button id="adm-audit" onclick="setAdmTab('audit')"><span class="ni" data-i="shield"></span>${t('nav.console')}</button>
        `;
        $('adm-overview')?.classList.toggle('on', cur === 'overview');
        $('adm-bookings')?.classList.toggle('on', cur === 'bookings');
        $('adm-techs')?.classList.toggle('on', cur === 'techs');
        $('adm-customers')?.classList.toggle('on', cur === 'customers');
        $('adm-audit')?.classList.toggle('on', ['audit', 'catalog', 'payments', 'complaints', 'notifications'].includes(cur));
        const pendingV = S.admAnalytics?.pending_provider_verifications || 0;
        if (pendingV) $('adm-techs')?.insertAdjacentHTML('beforeend', `<span class="dot">${pendingV}</span>`);
      } else if (activeNavRole === 'worker') {
        const cur = S.wkTab || 'home';
        navDiv.innerHTML = `
          <button id="w-home" onclick="setWkTab('home')"><span class="ni" data-i="home"></span>${t('nav.home')}</button>
          <button id="w-requests" onclick="setWkTab('requests')"><span class="ni" data-i="bell"></span>${t('nav.requests')}</button>
          <button id="w-jobs" onclick="setWkTab('jobs')"><span class="ni" data-i="tool"></span>${t('nav.jobs')}</button>
          <button id="w-earnings" onclick="setWkTab('earnings')"><span class="ni" data-i="wallet"></span>${t('nav.earnings')}</button>
          <button id="w-profile" onclick="setWkTab('profile')"><span class="ni" data-i="user"></span>${t('nav.profile')}</button>
        `;
        $('w-home')?.classList.toggle('on', cur === 'home');
        $('w-requests')?.classList.toggle('on', cur === 'requests');
        $('w-jobs')?.classList.toggle('on', cur === 'jobs');
        $('w-earnings')?.classList.toggle('on', cur === 'earnings');
        $('w-profile')?.classList.toggle('on', cur === 'profile');
        const reqCount = S.B.filter((b) => b.status === 'requested').length;
        if (reqCount) $('w-requests')?.insertAdjacentHTML('beforeend', `<span class="dot">${reqCount > 9 ? '9+' : reqCount}</span>`);
      } else {
        navDiv.innerHTML = `
          <button id="n-home" onclick="go('home')"><span class="ni" data-i="home"></span>${t('nav.home')}</button>
          <button id="n-svcs" onclick="go('svcs')"><span class="ni" data-i="grid"></span>${t('nav.services')}</button>
          <button id="n-bk" onclick="go('bk')"><span class="ni" data-i="list"></span>${t('nav.bookings')}</button>
          <button id="n-notif" onclick="go('notif')"><span class="ni" data-i="bell"></span>${t('nav.notifications')}</button>
          <button id="n-pf" onclick="go('pf')"><span class="ni" data-i="user"></span>${t('nav.profile')}</button>
        `;
        $('n-home')?.classList.toggle('on', S.scr === 'home');
        $('n-svcs')?.classList.toggle('on', ['svcs', 'svcDetail', 'provider', 'book', 'bkConfirm'].includes(S.scr));
        $('n-bk')?.classList.toggle('on', S.scr === 'bk');
        $('n-notif')?.classList.toggle('on', S.scr === 'notif');
        $('n-pf')?.classList.toggle('on', S.scr === 'pf' || S.scr === 'mo');
        const actCount = S.B.filter((b) => !b.paid && b.status !== 'cancelled').length;
        if (actCount) $('n-bk')?.insertAdjacentHTML('beforeend', `<span class="dot">${actCount}</span>`);
        if (S.unreadNotifications > 0) $('n-notif')?.insertAdjacentHTML('beforeend', `<span class="dot">${S.unreadNotifications > 9 ? '9+' : S.unreadNotifications}</span>`);
      }
    }
  }

  // Populate 3D icon tiles across bottom nav
  document.querySelectorAll('.ni').forEach((e) => {
    e.innerHTML = typeof ic3d === 'function' ? ic3d(e.dataset.i, 24) : ic(e.dataset.i, 21);
  });
}

let _lastHash = '';
function dataHash() {
  return JSON.stringify({
    s: S.scr,
    w: S.w,
    m: S.modal,
    n: S.unreadNotifications,
    o: S.user?.online,
    b: S.B.map((b) => [b.id, b.status, b.paid, b.total, b.contact_phone, b.customer_rating]),
    t: S.tx.length
  });
}

setInterval(() => {
  if (S.user && ['bk', 'wk', 'mo', 'notif', 'adm'].includes(S.scr) && !document.hidden && !S.modal && !(document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName))) {
    refresh().then(() => {
      const h = dataHash();
      if (h !== _lastHash) {
        _lastHash = h;
        render();
      }
    }).catch(() => {});
  }
}, 4000);

/* ========================================================
   APPLICATION BOOTSTRAP (Splash -> Onboarding -> Login -> Home)
   ======================================================== */
(async () => {
  applySavedTheme();
  S.scr = 'splash';
  S.catalogLoading = true;
  render();

  const urlParams = new URLSearchParams(location.search);
  const forceReset = urlParams.has('reset') || location.hash === '#login';
  if (forceReset) {
    try { localStorage.removeItem('fm_auth'); localStorage.removeItem('fm_onboarded'); } catch (e) {}
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }

  // 1. Check local session
  let hasStoredSession = false;
  try {
    const a = JSON.parse(localStorage.getItem('fm_auth') || 'null');
    if (a && a.t && a.u) {
      S.token = a.t;
      S.user = a.u;
      hasStoredSession = true;
    }
  } catch (e) {}

  // 2. Verify session with backend /api/me (never wipe saved session on network/5xx cold start)
  if (hasStoredSession) {
    try {
      const me = await api('GET', '/me');
      S.user = me.user;
      S.w = me.wallet;
      try {
        localStorage.setItem('fm_auth', JSON.stringify({ t: S.token, u: me.user }));
        localStorage.setItem('fm_onboarded', '1');
      } catch (err) {}
      if (me.user?.language && typeof setLang === 'function') {
        await setLang(me.user.language, false);
      }
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403)) {
        S.token = null;
        S.user = null;
        try { localStorage.removeItem('fm_auth'); } catch (err) {}
      }
    }
  }

  // 3. Fetch categories & services catalog from backend
  try {
    const [catData, svcData] = await Promise.all([
      api('GET', '/categories').catch(() => null),
      api('GET', '/services').catch(() => null)
    ]);

    if (catData && catData.categories && catData.categories.length) {
      CATS = catData.categories.map((c) => c.name);
    }

    if (svcData && svcData.services && svcData.services.length) {
      SV = svcData.services.map((s) => ({
        id: s.id,
        c: s.cat,
        n: s.name,
        p: s.price,
        r: s.rating || 4.8,
        k: '5k+',
        e: getCatIcon(s.cat)
      }));
    }
  } catch (e) {}
  S.catalogLoading = false;

  // 4. If session valid, fetch bookings, wallet, addresses, coupons
  if (S.user) {
    try { await refresh(); } catch (e) {}
  }

  // 5. Navigate after smooth Splash duration (fast resume if already logged in)
  setTimeout(() => {
    if (S.user) {
      go(S.user.role === 'worker' ? 'wk' : (S.user.role === 'admin' ? 'adm' : 'home'));
    } else {
      const onboarded = localStorage.getItem('fm_onboarded');
      if (!onboarded) {
        S.obStep = 0;
        go('onboarding');
      } else {
        go('login');
      }
    }
  }, hasStoredSession && S.user ? 350 : 1200);
})();
