// FixMate Design System — Unified Lucide SVG Icon Library, Brand Logo & UI Helpers
(function () {
  const LUCIDE_PATHS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    layoutDashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    list: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    spark: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
    snow: '<line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    tv: '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>',
    disc: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 8Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    brush: '<path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',
    bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    grad: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    locate: '<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    alertTriangle: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect width="12" height="8" x="6" y="14" rx="1"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    creditCard: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    trendingUp: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    barChart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    micOff: '<line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/>',
    messageSquare: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    volume2: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeX: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
    phoneOff: '<path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" x2="2" y1="2" y2="22"/>',
    award: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
    building: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
    radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
    stopCircle: '<circle cx="12" cy="12" r="10"/><rect width="6" height="6" x="9" y="9" rx="1"/>',
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/>',
    dot: '<circle cx="12" cy="12" r="4"/>'
  };

  const CATEGORY_META = {
    'Electrician': { icon: 'zap', color: '#1677E8', bg: 'rgba(22, 119, 232, 0.12)', photo: 'img/cats/electrician.svg' },
    'Plumber': { icon: 'droplet', color: '#08A6C1', bg: 'rgba(8, 166, 193, 0.12)', photo: 'img/cats/plumber.svg' },
    'AC Repair': { icon: 'snow', color: '#0284C7', bg: 'rgba(2, 132, 199, 0.12)', photo: 'img/cats/ac-repair.svg' },
    'TV Repair': { icon: 'tv', color: '#1D4ED8', bg: 'rgba(29, 78, 216, 0.12)', photo: 'img/cats/tv-repair.svg' },
    'Washing Machine': { icon: 'disc', color: '#0891B2', bg: 'rgba(8, 145, 178, 0.12)', photo: 'img/cats/washing-machine.svg' },
    'Refrigerator': { icon: 'box', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)', photo: 'img/cats/refrigerator.svg' },
    'RO & Water Purifier': { icon: 'filter', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.12)', photo: 'img/cats/ro-purifier.svg' },
    'Microwave': { icon: 'tv', color: '#0F56B3', bg: 'rgba(15, 86, 179, 0.12)', photo: 'img/cats/microwave.svg' },
    'Carpenter': { icon: 'tool', color: '#0E7490', bg: 'rgba(14, 116, 144, 0.12)', photo: 'img/cats/carpenter.svg' },
    'Home Cleaning': { icon: 'sparkles', color: '#1677E8', bg: 'rgba(22, 119, 232, 0.12)', photo: 'img/cats/home-cleaning.svg' },
    'Pest Control': { icon: 'shieldCheck', color: '#16A34A', bg: 'rgba(22, 163, 74, 0.12)', photo: 'img/cats/pest-control.svg' },
    'Painting': { icon: 'brush', color: '#08A6C1', bg: 'rgba(8, 166, 193, 0.12)', photo: 'img/cats/painting.svg' },
    'Appliance Installation': { icon: 'plug', color: '#1677E8', bg: 'rgba(22, 119, 232, 0.12)', photo: 'img/cats/appliance-installation.svg' },
    'General Home Maintenance': { icon: 'home', color: '#172B4D', bg: 'rgba(23, 43, 77, 0.09)', photo: 'img/cats/general-maintenance.svg' },
    'Mechanic': { icon: 'bike', color: '#0F56B3', bg: 'rgba(15, 86, 179, 0.12)', photo: 'img/cats/mechanic.svg' },
    'Home Tutor': { icon: 'grad', color: '#08A6C1', bg: 'rgba(8, 166, 193, 0.12)', photo: 'img/cats/home-tutor.svg' }
  };

  const UI3D_MAP = {
    home: 'img/ui/home.svg',
    grid: 'img/ui/services.svg',
    services: 'img/ui/services.svg',
    tool: 'img/ui/services.svg',
    wrench: 'img/ui/services.svg',
    list: 'img/ui/book.svg',
    calendar: 'img/ui/book.svg',
    book: 'img/ui/book.svg',
    userCheck: 'img/ui/technician.svg',
    technician: 'img/ui/technician.svg',
    user: 'img/ui/profile.svg',
    profile: 'img/ui/profile.svg',
    pin: 'img/ui/track.svg',
    map: 'img/ui/track.svg',
    track: 'img/ui/track.svg',
    bell: 'img/ui/notifications.svg',
    notifications: 'img/ui/notifications.svg',
    messageSquare: 'img/ui/chat.svg',
    chat: 'img/ui/chat.svg',
    wallet: 'img/ui/payments.svg',
    creditCard: 'img/ui/payments.svg',
    payments: 'img/ui/payments.svg',
    settings: 'img/ui/settings.svg',
    phone: 'img/ui/support.svg',
    support: 'img/ui/support.svg',
    users: 'img/ui/team.svg',
    team: 'img/ui/team.svg',
    shield: 'img/ui/trusted.svg',
    shieldCheck: 'img/ui/trusted.svg',
    trusted: 'img/ui/trusted.svg',
    layoutDashboard: 'img/ui/trusted.svg',
    star: 'img/ui/ratings.svg',
    ratings: 'img/ui/ratings.svg',
    logOut: 'img/ui/logout.svg',
    logout: 'img/ui/logout.svg'
  };

  function ic3d(name, sz = 26, extraClass = '') {
    const src = UI3D_MAP[name];
    if (!src) return ic(name, sz, false, extraClass);
    const cls = extraClass ? `fm-3d-ico ${extraClass}` : 'fm-3d-ico';
    return `<img src="${src}" class="${cls}" width="${sz}" height="${sz}" alt="" loading="lazy" onerror="this.style.display='none'">`;
  }

  function ic(name, sz = 20, filled = false, extraClass = '') {
    const body = LUCIDE_PATHS[name] || LUCIDE_PATHS.dot;
    const fillAttr = filled ? 'currentColor' : 'none';
    const cls = extraClass ? `ico ${extraClass}` : 'ico';
    return `<svg class="${cls}" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${fillAttr}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function fmLogo(opts = {}) {
    const size = opts.size || 38;
    const onDark = Boolean(opts.onDark);
    const showWordmark = opts.showWordmark !== false;
    const subtitle = opts.subtitle || '';
    const mark = `<span class="fm-logo-mark" style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.26)}px;overflow:hidden;padding:0">
      <img src="img/ui/logo-mark.svg" width="${size}" height="${size}" alt="FixMate" style="width:100%;height:100%;display:block">
    </span>`;

    if (!showWordmark) return mark;
    return `<span class="fm-logo ${onDark ? 'on-dark' : ''}">
      ${mark}
      <span class="fm-logo-text-wrap">
        <span class="fm-logo-word">Fix<span>Mate</span></span>
        <svg viewBox="0 0 92 7" width="84" height="6" fill="none" aria-hidden="true" style="margin-top:1px"><path d="M2 5.5Q44 0.5 90 4" stroke="#F97316" stroke-width="2.4" stroke-linecap="round"/></svg>
        ${subtitle ? `<span class="fm-logo-sub">${subtitle}</span>` : ''}
      </span>
    </span>`;
  }

  const SERVICE_ART_RULES = [
    [/switch|socket/i, 'img/svcs/switch-socket.svg'],
    [/fan/i, 'img/svcs/ceiling-fan.jpg'],
    [/inverter|wiring/i, 'img/svcs/inverter-wiring.jpg'],
    [/tap|leakage/i, 'img/svcs/tap-leakage.jpg'],
    [/bathroom fitting|sink|basin/i, 'img/svcs/bathroom-fitting.jpg'],
    [/water tank|tank cleaning/i, 'img/svcs/water-tank.svg'],
    [/gas refill|gas charge/i, 'img/svcs/ac-gas.svg'],
    [/split ac|ac service|window ac/i, 'img/svcs/split-ac.svg'],
    [/wall mount/i, 'img/svcs/tv-wall-mount.svg'],
    [/tv diagnosis|tv repair/i, 'img/svcs/tv-diagnosis.jpg'],
    [/bike|scooter/i, 'img/svcs/bike-service.jpg'],
    [/car/i, 'img/svcs/car-checkup.jpg'],
    [/maths|science|class/i, 'img/svcs/tutor-maths.svg'],
    [/coding|english/i, 'img/svcs/tutor-coding.jpg'],
    [/spin|motor/i, 'img/svcs/washing-motor.svg'],
    [/washing machine/i, 'img/svcs/washing-checkup.jpg'],
    [/double door|frost free/i, 'img/svcs/fridge-double.svg'],
    [/single door|fridge/i, 'img/svcs/fridge-single.jpg'],
    [/complete filter/i, 'img/svcs/ro-filters.svg'],
    [/ro general|water purifier/i, 'img/svcs/ro-service.svg'],
    [/microwave/i, 'img/svcs/microwave-repair.jpg'],
    [/door lock|handle/i, 'img/svcs/door-lock.jpg'],
    [/furniture|bed/i, 'img/svcs/furniture-repair.svg'],
    [/bathroom deep cleaning/i, 'img/svcs/bathroom-cleaning.svg'],
    [/house deep cleaning/i, 'img/svcs/house-cleaning.svg'],
    [/pest/i, 'img/svcs/pest-control.svg'],
    [/painting|touch-up/i, 'img/svcs/wall-painting.svg'],
    [/geyser/i, 'img/svcs/geyser-install.svg'],
    [/chimney/i, 'img/svcs/chimney-install.jpg'],
    [/minor repairs|drill|latch/i, 'img/svcs/minor-repairs.svg']
  ];

  function fmCategoryMeta(cat) {
    return CATEGORY_META[cat] || { icon: 'tool', color: '#1677E8', bg: 'rgba(22, 119, 232, 0.12)', photo: 'img/cats/general-maintenance.svg' };
  }

  function fmCatPhoto(cat) {
    return fmCategoryMeta(cat).photo || 'img/cats/general-maintenance.svg';
  }

  function fmServicePhoto(cat, title) {
    const tStr = String(title || '');
    for (const [re, path] of SERVICE_ART_RULES) {
      if (re.test(tStr)) return path;
    }
    return fmCatPhoto(cat);
  }

  function fmServiceArt(cat, title, size = 44) {
    const m = fmCategoryMeta(cat);
    const safeAlt = String(title || cat || 'Service').replace(/"/g, '&quot;');
    const photo = fmServicePhoto(cat, title);
    return `<div class="fm-svc-art" aria-label="${safeAlt}">
      <img src="${photo}" class="fm-svc-photo" alt="${safeAlt}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex'">
      <div class="fm-svc-art-ring" style="display:none;background:${m.bg};color:${m.color}">
        ${ic(m.icon, size)}
      </div>
    </div>`;
  }

  function fmEmptyState({ icon = 'clipboardList', title = 'Nothing here yet', desc = '', actionHtml = '' } = {}) {
    const resolvedIcon = LUCIDE_PATHS[icon] ? icon : 'list';
    return `<div class="fm-empty-state">
      <div class="fm-empty-icon">${ic(resolvedIcon, 28)}</div>
      <div class="fm-empty-title">${title}</div>
      ${desc ? `<div class="fm-empty-desc">${desc}</div>` : ''}
      ${actionHtml ? `<div class="fm-empty-actions">${actionHtml}</div>` : ''}
    </div>`;
  }

  function fmSkeleton(variant = 'cards', count = 4) {
    if (variant === 'kpis') {
      return `<div class="adm-kpi-grid">${Array.from({ length: count }).map(() =>
        `<div class="sk-card"><div class="sk-line w-40"></div><div class="sk-line lg w-60"></div><div class="sk-line w-80"></div></div>`
      ).join('')}</div>`;
    }
    return `<div class="grid">${Array.from({ length: count }).map(() =>
      `<div class="sk-card"><div class="sk-box"></div><div class="sk-line w-80"></div><div class="sk-line w-40"></div></div>`
    ).join('')}</div>`;
  }

  window.FixMateIcons = {
    PATHS: LUCIDE_PATHS,
    UI3D_MAP,
    ic,
    ic3d,
    fmLogo,
    fmCategoryMeta,
    fmCatPhoto,
    fmServicePhoto,
    fmServiceArt,
    fmEmptyState,
    fmSkeleton
  };
  window.ic = ic;
  window.ic3d = ic3d;
  window.fmLogo = fmLogo;
})();
