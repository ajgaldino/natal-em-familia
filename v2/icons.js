(function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Grade 12x12 Pixel-Art (shape-rendering="crispEdges")
  var PIXEL_ICONS = {
    // Emblemas & Sprites Arcade Coloridos
    gamepad:
      '<rect x="2" y="3" width="8" height="6" fill="#1e293b"/>' +
      '<rect x="1" y="4" width="10" height="5" fill="#1e293b"/>' +
      '<rect x="2" y="4" width="8" height="4" fill="#334155"/>' +
      '<rect x="3" y="4" width="1" height="3" fill="#facc15"/>' +
      '<rect x="2" y="5" width="3" height="1" fill="#facc15"/>' +
      '<rect x="8" y="4" width="1" height="1" fill="#ff3b6b"/>' +
      '<rect x="9" y="5" width="1" height="1" fill="#06b6d4"/>' +
      '<rect x="7" y="5" width="1" height="1" fill="#10b981"/>' +
      '<rect x="8" y="6" width="1" height="1" fill="#facc15"/>',

    invader:
      '<rect x="2" y="1" width="1" height="1" fill="#10b981"/><rect x="9" y="1" width="1" height="1" fill="#10b981"/>' +
      '<rect x="3" y="2" width="1" height="1" fill="#10b981"/><rect x="8" y="2" width="1" height="1" fill="#10b981"/>' +
      '<rect x="2" y="3" width="8" height="1" fill="#10b981"/>' +
      '<rect x="1" y="4" width="2" height="1" fill="#10b981"/><rect x="4" y="4" width="4" height="1" fill="#10b981"/><rect x="9" y="4" width="2" height="1" fill="#10b981"/>' +
      '<rect x="3" y="4" width="1" height="1" fill="#171a2b"/><rect x="8" y="4" width="1" height="1" fill="#171a2b"/>' +
      '<rect x="1" y="5" width="10" height="2" fill="#10b981"/>' +
      '<rect x="1" y="7" width="1" height="2" fill="#10b981"/><rect x="3" y="7" width="6" height="1" fill="#10b981"/><rect x="10" y="7" width="1" height="2" fill="#10b981"/>' +
      '<rect x="3" y="8" width="1" height="1" fill="#10b981"/><rect x="8" y="8" width="1" height="1" fill="#10b981"/>' +
      '<rect x="4" y="9" width="2" height="1" fill="#10b981"/><rect x="6" y="9" width="2" height="1" fill="#10b981"/>',

    ghost:
      '<rect x="3" y="1" width="6" height="1" fill="#ff3b6b"/>' +
      '<rect x="2" y="2" width="8" height="7" fill="#ff3b6b"/>' +
      '<rect x="3" y="4" width="2" height="2" fill="#ffffff"/><rect x="7" y="4" width="2" height="2" fill="#ffffff"/>' +
      '<rect x="4" y="5" width="1" height="1" fill="#171a2b"/><rect x="8" y="5" width="1" height="1" fill="#171a2b"/>' +
      '<rect x="2" y="9" width="2" height="2" fill="#ff3b6b"/><rect x="5" y="9" width="2" height="2" fill="#ff3b6b"/><rect x="8" y="9" width="2" height="2" fill="#ff3b6b"/>',

    mushroom:
      '<rect x="3" y="1" width="6" height="1" fill="#ef4444"/>' +
      '<rect x="2" y="2" width="8" height="2" fill="#ef4444"/>' +
      '<rect x="1" y="4" width="10" height="3" fill="#ef4444"/>' +
      '<rect x="3" y="2" width="2" height="2" fill="#ffffff"/><rect x="7" y="3" width="2" height="2" fill="#ffffff"/><rect x="5" y="5" width="2" height="1" fill="#ffffff"/>' +
      '<rect x="3" y="7" width="6" height="3" fill="#fef3c7"/>' +
      '<rect x="4" y="8" width="1" height="1" fill="#171a2b"/><rect x="7" y="8" width="1" height="1" fill="#171a2b"/>' +
      '<rect x="4" y="10" width="4" height="1" fill="#f59e0b"/>',

    trophy:
      '<rect x="2" y="1" width="8" height="5" fill="#f59e0b"/>' +
      '<rect x="3" y="2" width="6" height="3" fill="#fde047"/>' +
      '<rect x="1" y="2" width="1" height="3" fill="#f59e0b"/><rect x="10" y="2" width="1" height="3" fill="#f59e0b"/>' +
      '<rect x="4" y="6" width="4" height="1" fill="#f59e0b"/>' +
      '<rect x="5" y="7" width="2" height="2" fill="#f59e0b"/>' +
      '<rect x="3" y="9" width="6" height="2" fill="#1e293b"/>' +
      '<rect x="4" y="9" width="4" height="1" fill="#fde047"/>',

    crown:
      '<rect x="1" y="3" width="1" height="5" fill="#f59e0b"/><rect x="5" y="2" width="2" height="6" fill="#f59e0b"/><rect x="10" y="3" width="1" height="5" fill="#f59e0b"/>' +
      '<rect x="3" y="5" width="2" height="3" fill="#fde047"/><rect x="7" y="5" width="2" height="3" fill="#fde047"/>' +
      '<rect x="1" y="8" width="10" height="2" fill="#f59e0b"/>' +
      '<rect x="2" y="8" width="1" height="1" fill="#ff3b6b"/><rect x="5" y="8" width="2" height="1" fill="#06b6d4"/><rect x="9" y="8" width="1" height="1" fill="#10b981"/>',

    star:
      '<rect x="5" y="1" width="2" height="2" fill="#facc15"/>' +
      '<rect x="4" y="3" width="4" height="1" fill="#facc15"/>' +
      '<rect x="1" y="4" width="10" height="2" fill="#facc15"/>' +
      '<rect x="2" y="6" width="8" height="2" fill="#fde047"/>' +
      '<rect x="4" y="5" width="1" height="2" fill="#171a2b"/><rect x="7" y="5" width="1" height="2" fill="#171a2b"/>' +
      '<rect x="2" y="8" width="3" height="2" fill="#facc15"/><rect x="7" y="8" width="3" height="2" fill="#facc15"/>' +
      '<rect x="1" y="10" width="2" height="1" fill="#f59e0b"/><rect x="9" y="10" width="2" height="1" fill="#f59e0b"/>',

    coin:
      '<rect x="4" y="1" width="4" height="10" fill="#f59e0b"/>' +
      '<rect x="3" y="2" width="6" height="8" fill="#f59e0b"/>' +
      '<rect x="2" y="3" width="8" height="6" fill="#fde047"/>' +
      '<rect x="5" y="3" width="2" height="6" fill="#f59e0b"/>',

    heart:
      '<rect x="2" y="2" width="3" height="2" fill="#ef4444"/><rect x="7" y="2" width="3" height="2" fill="#ef4444"/>' +
      '<rect x="1" y="3" width="10" height="3" fill="#ef4444"/>' +
      '<rect x="2" y="3" width="2" height="1" fill="#fca5a5"/>' +
      '<rect x="2" y="6" width="8" height="2" fill="#ef4444"/>' +
      '<rect x="3" y="8" width="6" height="1" fill="#ef4444"/>' +
      '<rect x="5" y="9" width="2" height="2" fill="#ef4444"/>',

    sword:
      '<rect x="9" y="1" width="2" height="2" fill="#38bdf8"/>' +
      '<rect x="7" y="3" width="2" height="2" fill="#38bdf8"/>' +
      '<rect x="5" y="5" width="2" height="2" fill="#bae6fd"/>' +
      '<rect x="3" y="6" width="3" height="3" fill="#f59e0b"/>' +
      '<rect x="1" y="9" width="2" height="2" fill="#92400e"/>',

    rocket:
      '<rect x="5" y="1" width="2" height="2" fill="#ef4444"/>' +
      '<rect x="4" y="3" width="4" height="5" fill="#f8fafc"/>' +
      '<rect x="5" y="4" width="2" height="2" fill="#38bdf8"/>' +
      '<rect x="2" y="6" width="2" height="3" fill="#ef4444"/><rect x="8" y="6" width="2" height="3" fill="#ef4444"/>' +
      '<rect x="4" y="8" width="4" height="1" fill="#64748b"/>' +
      '<rect x="5" y="9" width="2" height="2" fill="#facc15"/>',

    diamond:
      '<rect x="3" y="2" width="6" height="2" fill="#06b6d4"/>' +
      '<rect x="1" y="4" width="10" height="2" fill="#22d3ee"/>' +
      '<rect x="4" y="4" width="4" height="2" fill="#cffafe"/>' +
      '<rect x="2" y="6" width="8" height="2" fill="#06b6d4"/>' +
      '<rect x="4" y="8" width="4" height="2" fill="#0891b2"/>' +
      '<rect x="5" y="10" width="2" height="1" fill="#0e7490"/>',

    flame:
      '<rect x="5" y="1" width="2" height="2" fill="#facc15"/>' +
      '<rect x="4" y="3" width="4" height="2" fill="#fb923c"/>' +
      '<rect x="3" y="5" width="6" height="4" fill="#ef4444"/>' +
      '<rect x="5" y="6" width="2" height="3" fill="#fde047"/>' +
      '<rect x="4" y="9" width="4" height="2" fill="#ef4444"/>',

    zap:
      '<rect x="6" y="1" width="3" height="2" fill="#facc15"/>' +
      '<rect x="4" y="3" width="3" height="2" fill="#facc15"/>' +
      '<rect x="2" y="5" width="8" height="2" fill="#fde047"/>' +
      '<rect x="5" y="7" width="3" height="2" fill="#facc15"/>' +
      '<rect x="3" y="9" width="3" height="2" fill="#f59e0b"/>',

    bomb:
      '<rect x="8" y="1" width="2" height="1" fill="#facc15"/><rect x="7" y="2" width="1" height="2" fill="#fb923c"/>' +
      '<rect x="4" y="3" width="4" height="1" fill="#1e293b"/>' +
      '<rect x="2" y="4" width="7" height="6" fill="#1e293b"/>' +
      '<rect x="3" y="5" width="2" height="2" fill="#64748b"/>' +
      '<rect x="3" y="10" width="5" height="1" fill="#1e293b"/>',

    cup:
      '<rect x="2" y="2" width="8" height="2" fill="#f8fafc"/>' +
      '<rect x="3" y="4" width="6" height="6" fill="#ef4444"/>' +
      '<rect x="4" y="5" width="1" height="4" fill="#fca5a5"/>' +
      '<rect x="4" y="10" width="4" height="1" fill="#b91c1c"/>',

    cards:
      '<rect x="2" y="2" width="6" height="8" fill="#ef4444"/>' +
      '<rect x="4" y="3" width="6" height="8" fill="#facc15"/>' +
      '<rect x="5" y="5" width="4" height="4" fill="#ffffff"/>' +
      '<rect x="6" y="6" width="2" height="2" fill="#ef4444"/>',

    disc:
      '<rect x="3" y="1" width="6" height="2" fill="#ef4444"/>' +
      '<rect x="1" y="3" width="5" height="6" fill="#2563eb"/>' +
      '<rect x="6" y="3" width="5" height="6" fill="#10b981"/>' +
      '<rect x="3" y="9" width="6" height="2" fill="#facc15"/>' +
      '<rect x="5" y="5" width="2" height="2" fill="#ffffff"/>',

    spy:
      '<rect x="3" y="2" width="6" height="3" fill="#1e293b"/>' +
      '<rect x="1" y="5" width="10" height="1" fill="#0f172a"/>' +
      '<rect x="2" y="7" width="3" height="3" fill="#38bdf8"/><rect x="7" y="7" width="3" height="3" fill="#38bdf8"/>' +
      '<rect x="5" y="8" width="2" height="1" fill="#1e293b"/>',

    award:
      '<rect x="3" y="1" width="6" height="6" fill="#facc15"/>' +
      '<rect x="4" y="2" width="4" height="4" fill="#fde047"/>' +
      '<rect x="4" y="7" width="1" height="4" fill="#ef4444"/><rect x="7" y="7" width="1" height="4" fill="#ef4444"/>',

    gift:
      '<rect x="2" y="2" width="8" height="8" fill="#f59e0b"/>' +
      '<rect x="3" y="3" width="6" height="6" fill="#facc15"/>' +
      '<rect x="5" y="4" width="2" height="1" fill="#171a2b"/><rect x="6" y="5" width="1" height="1" fill="#171a2b"/><rect x="5" y="6" width="1" height="1" fill="#171a2b"/><rect x="5" y="8" width="1" height="1" fill="#171a2b"/>',

    // Ícones de Controle / Interface em Pixel-Art (currentColor)
    tv:
      '<rect x="3" y="1" width="1" height="2" fill="currentColor"/><rect x="8" y="1" width="1" height="2" fill="currentColor"/>' +
      '<rect x="1" y="3" width="10" height="8" fill="currentColor"/>' +
      '<rect x="2" y="4" width="8" height="5" fill="#0f172a" opacity="0.25"/>' +
      '<rect x="3" y="11" width="6" height="1" fill="currentColor"/>',
    timer:
      '<rect x="4" y="1" width="4" height="1" fill="currentColor"/>' +
      '<rect x="3" y="3" width="6" height="1" fill="currentColor"/><rect x="3" y="10" width="6" height="1" fill="currentColor"/>' +
      '<rect x="2" y="4" width="1" height="6" fill="currentColor"/><rect x="9" y="4" width="1" height="6" fill="currentColor"/>' +
      '<rect x="5" y="4" width="2" height="4" fill="currentColor"/><rect x="7" y="6" width="1" height="1" fill="currentColor"/>',
    clock:
      '<rect x="3" y="1" width="6" height="1" fill="currentColor"/><rect x="3" y="10" width="6" height="1" fill="currentColor"/>' +
      '<rect x="1" y="3" width="1" height="6" fill="currentColor"/><rect x="10" y="3" width="1" height="6" fill="currentColor"/>' +
      '<rect x="5" y="3" width="1" height="4" fill="currentColor"/><rect x="6" y="6" width="3" height="1" fill="currentColor"/>',
    play:
      '<rect x="3" y="2" width="2" height="8" fill="currentColor"/><rect x="5" y="3" width="2" height="6" fill="currentColor"/><rect x="7" y="4" width="2" height="4" fill="currentColor"/><rect x="9" y="5" width="1" height="2" fill="currentColor"/>',
    pause:
      '<rect x="3" y="2" width="2" height="8" fill="currentColor"/><rect x="7" y="2" width="2" height="8" fill="currentColor"/>',
    stop:
      '<rect x="3" y="3" width="6" height="6" fill="currentColor"/>',
    'rotate-ccw':
      '<rect x="2" y="2" width="2" height="4" fill="currentColor"/><rect x="2" y="2" width="6" height="2" fill="currentColor"/><rect x="8" y="4" width="2" height="4" fill="currentColor"/><rect x="4" y="8" width="4" height="2" fill="currentColor"/>',
    eye:
      '<rect x="3" y="3" width="6" height="1" fill="currentColor"/><rect x="1" y="4" width="2" height="4" fill="currentColor"/><rect x="9" y="4" width="2" height="4" fill="currentColor"/><rect x="3" y="8" width="6" height="1" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/>',
    'eye-off':
      '<rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="4" y="4" width="2" height="2" fill="currentColor"/><rect x="6" y="6" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/>',
    check:
      '<rect x="9" y="2" width="2" height="2" fill="currentColor"/><rect x="7" y="4" width="2" height="2" fill="currentColor"/><rect x="5" y="6" width="2" height="2" fill="currentColor"/><rect x="3" y="8" width="2" height="2" fill="currentColor"/><rect x="1" y="6" width="2" height="2" fill="currentColor"/>',
    'check-circle':
      '<rect x="3" y="1" width="6" height="1" fill="currentColor"/><rect x="3" y="10" width="6" height="1" fill="currentColor"/><rect x="1" y="3" width="1" height="6" fill="currentColor"/><rect x="10" y="3" width="1" height="6" fill="currentColor"/><rect x="7" y="4" width="2" height="2" fill="currentColor"/><rect x="5" y="6" width="2" height="2" fill="currentColor"/><rect x="3" y="5" width="2" height="2" fill="currentColor"/>',
    'x-circle':
      '<rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="8" y="2" width="2" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/>',
    edit:
      '<rect x="8" y="1" width="3" height="2" fill="currentColor"/><rect x="6" y="3" width="2" height="2" fill="currentColor"/><rect x="4" y="5" width="2" height="2" fill="currentColor"/><rect x="2" y="7" width="2" height="3" fill="currentColor"/><rect x="2" y="10" width="8" height="1" fill="currentColor"/>',
    trash:
      '<rect x="4" y="1" width="4" height="1" fill="currentColor"/><rect x="2" y="3" width="8" height="1" fill="currentColor"/><rect x="3" y="4" width="6" height="7" fill="currentColor"/>',
    'book-open':
      '<rect x="1" y="2" width="4" height="8" fill="currentColor"/><rect x="7" y="2" width="4" height="8" fill="currentColor"/><rect x="5" y="3" width="2" height="7" fill="currentColor"/>',
    sparkles:
      '<rect x="5" y="1" width="2" height="10" fill="currentColor"/><rect x="1" y="5" width="10" height="2" fill="currentColor"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/><rect x="7" y="7" width="2" height="2" fill="currentColor"/>',
    moon:
      '<rect x="4" y="2" width="4" height="2" fill="currentColor"/><rect x="2" y="4" width="3" height="4" fill="currentColor"/><rect x="4" y="8" width="5" height="2" fill="currentColor"/>',
    sun:
      '<rect x="4" y="4" width="4" height="4" fill="currentColor"/><rect x="5" y="1" width="2" height="2" fill="currentColor"/><rect x="5" y="9" width="2" height="2" fill="currentColor"/><rect x="1" y="5" width="2" height="2" fill="currentColor"/><rect x="9" y="5" width="2" height="2" fill="currentColor"/>',
    users:
      '<rect x="2" y="2" width="3" height="3" fill="currentColor"/><rect x="7" y="2" width="3" height="3" fill="currentColor"/><rect x="1" y="6" width="5" height="4" fill="currentColor"/><rect x="6" y="6" width="5" height="4" fill="currentColor"/>',
    user:
      '<rect x="4" y="2" width="4" height="4" fill="currentColor"/><rect x="2" y="7" width="8" height="4" fill="currentColor"/>',
    save:
      '<rect x="2" y="1" width="8" height="10" fill="currentColor"/><rect x="4" y="2" width="4" height="3" fill="#0f172a" opacity="0.3"/><rect x="4" y="7" width="4" height="3" fill="#0f172a" opacity="0.3"/>',
    'external-link':
      '<rect x="6" y="1" width="5" height="2" fill="currentColor"/><rect x="9" y="3" width="2" height="3" fill="currentColor"/><rect x="2" y="4" width="6" height="6" fill="currentColor"/>',
    'arrow-right':
      '<rect x="2" y="5" width="6" height="2" fill="currentColor"/><rect x="6" y="3" width="2" height="6" fill="currentColor"/><rect x="8" y="4" width="2" height="4" fill="currentColor"/>',
    'arrow-left':
      '<rect x="4" y="5" width="6" height="2" fill="currentColor"/><rect x="4" y="3" width="2" height="6" fill="currentColor"/><rect x="2" y="4" width="2" height="4" fill="currentColor"/>',
    'skip-forward':
      '<rect x="2" y="3" width="2" height="6" fill="currentColor"/><rect x="4" y="4" width="2" height="4" fill="currentColor"/><rect x="8" y="3" width="2" height="6" fill="currentColor"/>',
    bell:
      '<rect x="4" y="2" width="4" height="2" fill="currentColor"/><rect x="3" y="4" width="6" height="4" fill="currentColor"/><rect x="2" y="8" width="8" height="1" fill="currentColor"/><rect x="5" y="9" width="2" height="2" fill="currentColor"/>',
    shuffle:
      '<rect x="2" y="3" width="3" height="2" fill="currentColor"/><rect x="2" y="7" width="3" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/><rect x="7" y="3" width="3" height="2" fill="currentColor"/><rect x="7" y="7" width="3" height="2" fill="currentColor"/>',
    swords:
      '<rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="8" y="2" width="2" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/>',
    target:
      '<rect x="2" y="2" width="8" height="1" fill="currentColor"/><rect x="2" y="9" width="8" height="1" fill="currentColor"/><rect x="2" y="3" width="1" height="6" fill="currentColor"/><rect x="9" y="3" width="1" height="6" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="#ef4444"/>',
    palette:
      '<rect x="2" y="2" width="8" height="8" fill="currentColor"/><rect x="3" y="3" width="2" height="2" fill="#ef4444"/><rect x="7" y="3" width="2" height="2" fill="#facc15"/><rect x="3" y="7" width="2" height="2" fill="#38bdf8"/>',
    layers:
      '<rect x="2" y="2" width="8" height="2" fill="currentColor"/><rect x="2" y="5" width="8" height="2" fill="currentColor"/><rect x="2" y="8" width="8" height="2" fill="currentColor"/>',
    film:
      '<rect x="2" y="2" width="8" height="8" fill="currentColor"/><rect x="4" y="4" width="4" height="4" fill="#0f172a" opacity="0.3"/>',
    utensils:
      '<rect x="3" y="2" width="2" height="8" fill="currentColor"/><rect x="7" y="2" width="2" height="8" fill="currentColor"/>',
    wine:
      '<rect x="3" y="2" width="6" height="4" fill="currentColor"/><rect x="5" y="6" width="2" height="3" fill="currentColor"/><rect x="3" y="9" width="6" height="1" fill="currentColor"/>',
    scale:
      '<rect x="5" y="2" width="2" height="8" fill="currentColor"/><rect x="2" y="3" width="8" height="1" fill="currentColor"/><rect x="1" y="5" width="3" height="2" fill="currentColor"/><rect x="8" y="5" width="3" height="2" fill="currentColor"/>',
    hand:
      '<rect x="3" y="2" width="6" height="6" fill="currentColor"/><rect x="4" y="8" width="4" height="2" fill="currentColor"/>',
    megaphone:
      '<rect x="2" y="4" width="3" height="4" fill="currentColor"/><rect x="5" y="3" width="3" height="6" fill="currentColor"/><rect x="8" y="2" width="2" height="8" fill="currentColor"/>',
    pen:
      '<rect x="7" y="2" width="3" height="2" fill="currentColor"/><rect x="5" y="4" width="2" height="2" fill="currentColor"/><rect x="3" y="6" width="2" height="3" fill="currentColor"/>',
    undo:
      '<rect x="3" y="3" width="2" height="4" fill="currentColor"/><rect x="5" y="4" width="5" height="2" fill="currentColor"/><rect x="8" y="6" width="2" height="3" fill="currentColor"/>',
    ban:
      '<rect x="2" y="2" width="8" height="8" fill="currentColor"/><rect x="4" y="4" width="4" height="4" fill="#ef4444"/>',
    plus:
      '<rect x="5" y="2" width="2" height="8" fill="currentColor"/><rect x="2" y="5" width="8" height="2" fill="currentColor"/>',
    theater:
      '<rect x="2" y="2" width="4" height="6" fill="currentColor"/><rect x="6" y="4" width="4" height="6" fill="currentColor"/>',
    eraser:
      '<rect x="3" y="4" width="6" height="5" fill="currentColor"/><rect x="2" y="9" width="8" height="1" fill="currentColor"/>',
    circle:
      '<rect x="3" y="2" width="6" height="8" fill="currentColor"/><rect x="2" y="3" width="8" height="6" fill="currentColor"/>',
    male:
      '<rect x="2" y="5" width="5" height="5" fill="currentColor"/><rect x="7" y="2" width="3" height="3" fill="currentColor"/>',
    female:
      '<rect x="3" y="2" width="6" height="5" fill="currentColor"/><rect x="5" y="7" width="2" height="4" fill="currentColor"/><rect x="4" y="9" width="4" height="1" fill="currentColor"/>',
    volume:
      '<rect x="2" y="4" width="2" height="4" fill="currentColor"/><rect x="4" y="3" width="2" height="6" fill="currentColor"/><rect x="7" y="4" width="1" height="4" fill="currentColor"/><rect x="9" y="2" width="1" height="8" fill="currentColor"/>',
    list:
      '<rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="5" y="2" width="5" height="2" fill="currentColor"/><rect x="2" y="5" width="2" height="2" fill="currentColor"/><rect x="5" y="5" width="5" height="2" fill="currentColor"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="5" y="8" width="5" height="2" fill="currentColor"/>',
    mic:
      '<rect x="4" y="1" width="4" height="6" fill="currentColor"/><rect x="3" y="7" width="6" height="1" fill="currentColor"/><rect x="5" y="8" width="2" height="2" fill="currentColor"/><rect x="3" y="10" width="6" height="1" fill="currentColor"/>',
    grid:
      '<rect x="2" y="2" width="3" height="3" fill="#10b981"/><rect x="7" y="2" width="3" height="3" fill="#facc15"/><rect x="2" y="7" width="3" height="3" fill="#facc15"/><rect x="7" y="7" width="3" height="3" fill="#64748b"/>',
    gavel:
      '<rect x="5" y="2" width="5" height="3" fill="currentColor"/><rect x="4" y="5" width="2" height="5" fill="currentColor"/><rect x="2" y="10" width="6" height="1" fill="currentColor"/>',
    brush:
      '<rect x="7" y="1" width="3" height="3" fill="#ff3b6b"/><rect x="5" y="4" width="2" height="3" fill="currentColor"/><rect x="3" y="7" width="2" height="3" fill="currentColor"/>',
    phone:
      '<rect x="3" y="1" width="6" height="10" fill="currentColor"/><rect x="4" y="2" width="4" height="6" fill="#38bdf8"/><rect x="5" y="9" width="2" height="1" fill="#facc15"/>'
  };

  // Aliases de compatibilidade
  PIXEL_ICONS.angel = PIXEL_ICONS.star;
  PIXEL_ICONS.dove = PIXEL_ICONS.rocket;
  PIXEL_ICONS.cross = PIXEL_ICONS.sword;
  PIXEL_ICONS.candle = PIXEL_ICONS.flame;
  PIXEL_ICONS.bible = PIXEL_ICONS['book-open'];
  PIXEL_ICONS.lamb = PIXEL_ICONS.ghost;
  PIXEL_ICONS.church = PIXEL_ICONS.trophy;

  var COUPLE_EMBLEMS = [
    { key: 'gamepad', label: 'Controle' },
    { key: 'invader', label: 'Alien 8-bit' },
    { key: 'ghost', label: 'Fantasminha' },
    { key: 'mushroom', label: 'Cogumelo 1-UP' },
    { key: 'star', label: 'Estrela Power' },
    { key: 'trophy', label: 'Troféu' },
    { key: 'crown', label: 'Coroa' },
    { key: 'coin', label: 'Moeda' },
    { key: 'heart', label: 'Vida 8-bit' },
    { key: 'rocket', label: 'Foguete' },
    { key: 'diamond', label: 'Gema' },
    { key: 'flame', label: 'Fogo Turbo' }
  ];

  var EMOJI_TO_KEY = {
    '\uD83D\uDC7C': 'star',
    '\uD83D\uDD4A\uFE0F': 'rocket',
    '\uD83D\uDD4A': 'rocket',
    '\uD83C\uDF1F': 'star',
    '\u2B50': 'star',
    '\u271D\uFE0F': 'sword',
    '\u271D': 'sword',
    '\uD83D\uDD6F\uFE0F': 'flame',
    '\uD83D\uDD6F': 'flame',
    '\uD83D\uDC51': 'crown',
    '\uD83D\uDCD6': 'book-open',
    '\uD83D\uDC11': 'ghost',
    '\u26EA': 'trophy',
    '\uD83C\uDF85': 'gamepad',
    '\uD83C\uDF84': 'invader',
    '\u2744\uFE0F': 'diamond',
    '\u2744': 'diamond'
  };

  function normalizeEmblemKey(val) {
    var raw = String(val || '').trim();
    if (!raw) return 'gamepad';
    if (PIXEL_ICONS[raw]) return raw;
    if (EMOJI_TO_KEY[raw]) return EMOJI_TO_KEY[raw];
    return raw;
  }

  function svg(name, size, extraClass) {
    var p = PIXEL_ICONS[name] || PIXEL_ICONS.star;
    var s = size || 16;
    var cls = 'ui-icon' + (extraClass ? ' ' + extraClass : '');
    return (
      '<span class="' + cls + '" style="width:' + s + 'px;height:' + s + 'px;">' +
        '<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
          p +
        '</svg>' +
      '</span>'
    );
  }

  function couple(val, sizeKey) {
    var key = normalizeEmblemKey(val);
    var sk = sizeKey || 'md';
    var px = sk === 'sm' ? 15 : sk === 'lg' ? 26 : 19;
    if (PIXEL_ICONS[key]) {
      return '<span class="couple-emblem couple-emblem-' + sk + '">' + svg(key, px) + '</span>';
    }
    var initials = String(val || '?').trim().slice(0, 2).toUpperCase();
    return '<span class="couple-emblem couple-emblem-' + sk + ' couple-monogram">' + esc(initials) + '</span>';
  }

  function medal(rank, includeLabel) {
    var r = Number(rank) || 1;
    var iconName = r === 1 ? 'trophy' : (r === 2 ? 'coin' : 'award');
    var label = r === 1 ? '1º' : r === 2 ? '2º' : r + 'º';
    return (
      '<span class="medal-badge rank-' + Math.min(r, 3) + '">' +
        svg(iconName, 14) +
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
    COUPLE_EMBLEMS: COUPLE_EMBLEMS,
    PIXEL_ICONS: PIXEL_ICONS
  };
})();
