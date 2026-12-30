(function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var PATHS = {
    tv: '<rect x="2" y="7" width="20" height="13" rx="2"/><polyline points="17 2 12 7 7 2"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    crown: '<path d="m2 17 3-9 5 4 2-6 2 6 5-4 3 9Z"/><path d="M2 20h20"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    timer: '<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
    'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    'book-open': '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-left': '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    'skip-forward': '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/><line x1="7" y1="17" x2="4" y2="20"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    palette: '<circle cx="13.5" cy="6.5" r="0.8"/><circle cx="17.5" cy="10.5" r="0.8"/><circle cx="8.5" cy="7.5" r="0.8"/><circle cx="6.5" cy="12.5" r="0.8"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6Z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    film: '<rect x="2" y="2" width="20" height="20" rx="2"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
    disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3"/><path d="M12 18v3"/><path d="M3 12h3"/><path d="M18 12h3"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    wine: '<path d="M8 22h8"/><path d="M12 15v7"/><path d="M7 3h10l1 6a6 6 0 0 1-12 0Z"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3Z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    pen: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m4.9 4.9 14.2 14.2"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    theater: '<path d="M2 10s3-3 3-8"/><path d="M22 10s-3-3-3-8"/><path d="M10 2c0 4.4-3.6 8-8 8"/><path d="M14 2c0 4.4 3.6 8 8 8"/><path d="M2 10s2 2 2 5"/><path d="M22 10s-2 2-2 5"/><path d="M8 15h8"/><path d="M2 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/><path d="M14 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/>',
    eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    male: '<circle cx="10" cy="14" r="5"/><path d="M19 5l-5.4 5.4"/><path d="M15 5h4v4"/>',
    female: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7"/><path d="M9 18h6"/>',
    cards: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M3 7v11a2 2 0 0 0 2 2h9"/>',
    cup: '<path d="M6 4h12l-1.5 15a2 2 0 0 1-2 1.8H9.5a2 2 0 0 1-2-1.8Z"/><path d="M5 4h14"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    spy: '<path d="M2 11h20"/><path d="M5 11l2-6h10l2 6"/><circle cx="8.5" cy="16.5" r="2.5"/><circle cx="15.5" cy="16.5" r="2.5"/><path d="M11 16.5h2"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    bomb: '<circle cx="11" cy="14" r="7"/><path d="M16 9l3-3"/><path d="M19 3v2"/><path d="M21 5h-2"/><path d="M15 5l1 1"/>',
    mic: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/>',
    gavel: '<path d="m14 13-7.5 7.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L11 10"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/>',
    brush: '<path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>',

    // Christian Emblems
    angel: '<ellipse cx="12" cy="4.2" rx="4.2" ry="1.3"/><circle cx="12" cy="9.2" r="2.6"/><path d="M12 12c-3.5 0-6 2.5-6 6.5h12c0-4-2.5-6.5-6-6.5Z"/><path d="M7 13.5C3.8 11.5 2.5 8 4 6.5c1.5 1 3 3.2 4 5.5"/><path d="M17 13.5c3.2-2 4.5-5.5 3-7-1.5 1-3 3.2-4 5.5"/>',
    star: '<path d="M12 2v20"/><path d="M2 12h20"/><path d="m5.5 5.5 13 13"/><path d="m18.5 5.5-13 13"/><circle cx="12" cy="12" r="2.5"/>',
    dove: '<path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/><path d="M10 18v3"/><path d="M14 17.75V21"/><path d="M7 18a6 6 0 0 0 3.84-10.61"/>',
    cross: '<path d="M12 2v20"/><path d="M6 8h12"/>',
    candle: '<path d="M12 2c1.2 1.6 1.8 2.8 1.8 3.8a1.8 1.8 0 1 1-3.6 0c0-1 .6-2.2 1.8-3.8Z"/><rect x="8.5" y="10" width="7" height="11" rx="1"/><path d="M6 21h12"/>',
    bible: '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z"/><path d="M6 9h2"/><path d="M16 9h2"/>',
    lamb: '<path d="M7 15a4 4 0 0 1-1.5-7.7A4.2 4.2 0 0 1 12 4.5a4.2 4.2 0 0 1 6.5 2.8A4 4 0 0 1 17 15Z"/><circle cx="17.5" cy="11.5" r="2.2"/><path d="M9 15v5"/><path d="M15 15v5"/>',
    church: '<path d="M12 2v4"/><path d="M10 4h4"/><path d="m6 11 6-5 6 5"/><path d="M6 11v10h12V11"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>'
  };

  var COUPLE_EMBLEMS = [
    { key: 'crown', label: 'Coroa' },
    { key: 'star', label: 'Estrela' },
    { key: 'flame', label: 'Chama' },
    { key: 'trophy', label: 'Troféu' },
    { key: 'heart', label: 'Coração' },
    { key: 'sun', label: 'Sol' },
    { key: 'moon', label: 'Lua' },
    { key: 'zap', label: 'Raio' },
    { key: 'sparkles', label: 'Brilho' }
  ];

  var EMOJI_TO_KEY = {
    '\uD83D\uDC7C': 'angel',
    '\uD83D\uDD4A\uFE0F': 'dove',
    '\uD83D\uDD4A': 'dove',
    '\uD83C\uDF1F': 'star',
    '\u2B50': 'star',
    '\u271D\uFE0F': 'cross',
    '\u271D': 'cross',
    '\uD83D\uDD6F\uFE0F': 'candle',
    '\uD83D\uDD6F': 'candle',
    '\uD83D\uDC51': 'crown',
    '\uD83D\uDCD6': 'bible',
    '\uD83D\uDC11': 'lamb',
    '\u26EA': 'church',
    '\uD83C\uDF85': 'angel',
    '\uD83C\uDF84': 'cross',
    '\u2744\uFE0F': 'dove',
    '\u2744': 'dove'
  };

  function normalizeEmblemKey(val) {
    var raw = String(val || '').trim();
    if (!raw) return 'star';
    if (PATHS[raw]) return raw;
    if (EMOJI_TO_KEY[raw]) return EMOJI_TO_KEY[raw];
    return raw;
  }

  function svg(name, size, extraClass) {
    var p = PATHS[name] || PATHS.star;
    var s = size || 16;
    var cls = 'ui-icon' + (extraClass ? ' ' + extraClass : '');
    return (
      '<span class="' + cls + '" style="width:' + s + 'px;height:' + s + 'px;">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          p +
        '</svg>' +
      '</span>'
    );
  }

  function couple(val, sizeKey) {
    var key = normalizeEmblemKey(val);
    var sk = sizeKey || 'md';
    var px = sk === 'sm' ? 13 : sk === 'lg' ? 25 : 17;
    if (PATHS[key]) {
      return '<span class="couple-emblem couple-emblem-' + sk + '">' + svg(key, px) + '</span>';
    }
    var initials = String(val || '?').trim().slice(0, 2).toUpperCase();
    return '<span class="couple-emblem couple-emblem-' + sk + ' couple-monogram">' + esc(initials) + '</span>';
  }

  function medal(rank, includeLabel) {
    var r = Number(rank) || 1;
    var iconName = r === 1 ? 'trophy' : 'award';
    var label = r === 1 ? '1º' : r === 2 ? '2º' : r + 'º';
    return (
      '<span class="medal-badge rank-' + Math.min(r, 3) + '">' +
        svg(iconName, 13) +
        (includeLabel !== false ? '<span>' + label + '</span>' : '') +
      '</span>'
    );
  }

  var SKETCHES = {
    house: '<path d="M10 28 32 10l22 18"/><path d="M16 24v28h32V24"/><rect x="27" y="36" width="10" height="16"/>',
    boat: '<path d="M10 42h44l-6 10H16Z"/><path d="M32 12v30"/><path d="M32 14 48 36H32Z"/>',
    candle: '<path d="M32 10c4 5 6 8.5 6 11.5a6 6 0 1 1-12 0c0-3 2-6.5 6-11.5Z"/><rect x="24" y="30" width="16" height="22" rx="2"/><path d="M18 52h28"/>',
    gift: '<rect x="14" y="24" width="36" height="8" rx="2"/><path d="M18 32v20h28V32"/><path d="M32 24v28"/><path d="M22 24a6 6 0 0 1 0-12c5 0 10 5 10 12 0-7 5-12 10-12a6 6 0 0 1 0 12"/>',
    crown: '<path d="m10 44 6-22 10 10 6-16 6 16 10-10 6 22Z"/><path d="M10 50h44"/>',
    bell: '<path d="M18 30a14 14 0 0 1 28 0c0 12 6 16 6 16H12s6-4 6-16Z"/><path d="M27 46a5 5 0 0 0 10 0"/>',
    cake: '<rect x="14" y="30" width="36" height="22" rx="3"/><path d="M14 40c4 3 8 3 12 0s8-3 12 0 8 3 12 0"/><path d="M32 20v10"/><path d="M32 11c2.5 3 3.5 5 3.5 6.5a3.5 3.5 0 1 1-7 0c0-1.5 1-3.5 3.5-6.5Z"/>',
    fish: '<path d="M14 32c8-12 24-12 32 0-8 12-24 12-32 0Z"/><path d="m46 32 10-9v18Z"/><circle cx="23" cy="30" r="2"/>',
    icecream: '<path d="m22 30 10 24 10-24Z"/><path d="M20 30a12 12 0 0 1 24 0Z"/><circle cx="32" cy="14" r="4"/>',
    angel: '<ellipse cx="32" cy="11" rx="9" ry="3"/><circle cx="32" cy="21" r="6"/><path d="M32 27c-8 0-14 6-14 18h28c0-12-6-18-14-18Z"/><path d="M20 31c-8-4-11-12-7-15 3 2 7 7 9 13"/><path d="M44 31c8-4 11-12 7-15-3 2-7 7-9 13"/>',
    church: '<path d="M32 8v10"/><path d="M27 13h10"/><path d="m16 28 16-12 16 12"/><path d="M18 28v24h28V28"/><path d="M27 52V40a5 5 0 0 1 10 0v12"/>',
    'shooting-star': '<polygon points="40,12 44,22 54,22 46,28 49,38 40,32 31,38 34,28 26,22 36,22"/><path d="M26 36 10 46"/><path d="M28 43 14 52"/><path d="M22 30 10 38"/>',
    car: '<path d="M12 38h40v8H12Z"/><path d="m18 38 5-12h18l5 12"/><circle cx="21" cy="48" r="5"/><circle cx="43" cy="48" r="5"/>',
    butterfly: '<path d="M32 20v26"/><path d="M32 26c-8-10-20-6-18 4 1 6 9 8 18 4"/><path d="M32 26c8-10 20-6 18 4-1 6-9 8-18 4"/><path d="M32 36c-7 2-14 10-9 14 4 3 9-2 9-8"/><path d="M32 36c7 2 14 10 9 14-4 3-9-2-9-8"/>',
    sheep: '<path d="M18 42a8 8 0 0 1-3-15 8.5 8.5 0 0 1 14-6 8.5 8.5 0 0 1 14 6 8 8 0 0 1-3 15Z"/><circle cx="47" cy="34" r="5"/><path d="M22 42v10"/><path d="M38 42v10"/>',
    rocket: '<path d="M32 10c8 8 10 20 8 30H24c-2-10 0-22 8-30Z"/><path d="m24 32-8 10h8"/><path d="m40 32 8 10h-8"/><circle cx="32" cy="26" r="4"/><path d="m28 40 4 12 4-12"/>',
    umbrella: '<path d="M12 32a20 20 0 0 1 40 0Z"/><path d="M32 32v16a4 4 0 0 1-8 0"/>',
    guitar: '<path d="M36 28 50 14"/><circle cx="24" cy="40" r="10"/><circle cx="33" cy="31" r="6"/><circle cx="24" cy="40" r="3"/>',
    sun: '<circle cx="32" cy="32" r="10"/><path d="M32 8v8"/><path d="M32 48v8"/><path d="M8 32h8"/><path d="M48 32h8"/><path d="m15 15 6 6"/><path d="m43 43 6 6"/><path d="m49 15-6 6"/><path d="m21 43-6 6"/>',
    moon: '<path d="M42 46a18 18 0 0 1-20-28 18 18 0 1 0 26 24 14 14 0 0 1-6 4Z"/>',
    heart: '<path d="M32 52S12 39 12 24a11 11 0 0 1 20-6 11 11 0 0 1 20 6c0 15-20 28-20 28Z"/>',
    cross: '<path d="M32 10v44"/><path d="M16 24h32"/>',
    cloud: '<path d="M20 46h26a10 10 0 0 0 2-19.8A13 13 0 0 0 23 22a11 11 0 0 0-3 24Z"/>',
    lollipop: '<circle cx="32" cy="24" r="12"/><path d="M32 24a4 4 0 1 0-4-4"/><path d="M32 36v20"/>',
    cup: '<path d="M16 22h24v16a12 12 0 0 1-24 0Z"/><path d="M40 25h5a5 5 0 0 1 0 10h-5"/><path d="M14 52h28"/>',
    apple: '<path d="M32 20c-8-2-16 4-16 14 0 11 7 20 16 18 9 2 16-7 16-18 0-10-8-16-16-14Z"/><path d="M32 20v-7"/><path d="M32 15c4-4 9-4 11-1-3 3-7 3-11 1Z"/>',
    leaf: '<path d="M16 48C16 24 32 14 50 14c0 18-10 34-34 34Z"/><path d="M14 50 38 26"/>',
    glasses: '<circle cx="20" cy="34" r="9"/><circle cx="44" cy="34" r="9"/><path d="M29 34h6"/><path d="M11 32l4-12"/><path d="M53 32l-4-12"/>',
    balloon: '<ellipse cx="32" cy="24" rx="13" ry="16"/><path d="M32 40c-2 6 3 9 0 16"/>',
    smiley: '<circle cx="32" cy="32" r="20"/><circle cx="25" cy="27" r="2"/><circle cx="39" cy="27" r="2"/><path d="M22 37a12 12 0 0 0 20 0"/>',
    anchor: '<circle cx="32" cy="14" r="4"/><path d="M32 18v34"/><path d="M22 24h20"/><path d="M14 38a18 18 0 0 0 36 0"/>',
    key: '<circle cx="22" cy="32" r="9"/><path d="M31 32h21"/><path d="M44 32v9"/><path d="M50 32v6"/>',
    bike: '<circle cx="17" cy="42" r="9"/><circle cx="47" cy="42" r="9"/><path d="M17 42 28 24h10l9 18"/><path d="M28 24 32 42h-15"/>',
    camera: '<rect x="10" y="20" width="44" height="30" rx="5"/><path d="M22 20l4-6h12l4 6"/><circle cx="32" cy="35" r="8"/>',
    owl: '<path d="M18 22c0-6 6-10 14-10s14 4 14 10v16a14 14 0 0 1-28 0Z"/><circle cx="25" cy="25" r="4"/><circle cx="39" cy="25" r="4"/><path d="m30 30 2 4 2-4Z"/><path d="M24 52v4"/><path d="M40 52v4"/>',
    castle: '<path d="M12 52V24h8v6h8v-6h8v6h8v-6h8v28Z"/><path d="M27 52V40a5 5 0 0 1 10 0v12"/>'
  };

  function sketch(id) {
    var p = SKETCHES[id] || SKETCHES.house;
    return (
      '<div class="draw-sketch-svg">' +
        '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          p +
        '</svg>' +
      '</div>'
    );
  }

  window.NatalIcons = {
    svg: svg,
    couple: couple,
    medal: medal,
    sketch: sketch,
    normalizeEmblemKey: normalizeEmblemKey,
    COUPLE_EMBLEMS: COUPLE_EMBLEMS
  };
})();
