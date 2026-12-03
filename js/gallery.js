/* ============================================================
   画廊 · 意识形态 ⇄ 角色
   - 分类「意识形态」：首字母索引陈列意识形态，点进去 → 内部角色页
   - 分类「角色」：陈列全部角色，点进去 → 角色相册
   - 面包屑：意识形态页可返回画廊，角色页可返回所属意识形态
   ============================================================ */
(function () {
  'use strict';

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var state = { cat: 'ideology' };

  var DATA = (typeof GALLERY_DATA !== 'undefined') ? GALLERY_DATA : [];

  /* 角色扁平列表（附所属意识形态引用） */
  function allCharacters() {
    var out = [];
    DATA.forEach(function (ideo) {
      (ideo.characters || []).forEach(function (c) {
        out.push({ ch: c, ideo: ideo });
      });
    });
    return out;
  }

  function findIdeology(id) {
    for (var i = 0; i < DATA.length; i++) if (DATA[i].id === id) return DATA[i];
    return null;
  }
  function findCharacter(id) {
    var list = allCharacters();
    for (var i = 0; i < list.length; i++) if (list[i].ch.id === id) return list[i];
    return null;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 图片字段兼容两种写法：'路径' 或 {thumb, full}
     - 索引卡缩略图 → thumb（省流量）
     - 详情页大图 → full（原图，长按保存/新窗口拿到的就是它）
     - 只写一个路径时浏览和详情都用它 */
  function imgThumb(im) { return typeof im === 'string' ? im : (im ? im.thumb : ''); }
  function imgFull(im)  { return typeof im === 'string' ? im : (im ? (im.full || im.thumb) : ''); }

  function ideoCover(ideo, withName) {
    if (ideo.cover) return ideo.cover;
    return designIdeologyCover(ideo, withName);   /* 意识形态专属：按主题自动设计封面 */
  }
  /* 日间模式用的纸面版封面；手工指定了 cover 的不另做 */
  function ideoCoverLight(ideo) { return ideo.cover ? '' : designIdeologyCover(ideo, false, true); }
  function chCover(pair) { return pair.ch.images && pair.ch.images.length ? imgThumb(pair.ch.images[0]) : ''; }

  /* ============================================================
     角色配色适配：让边框 / 辉光 / 铭牌跟着角色自己的色调走
     ------------------------------------------------------------
     配色唯一来源 = 数据里手写的 theme.accent / accent2（以立绘为准，
     看图定色：主色看画面面积占比，别把点缀当主色）。
     历史上曾有「运行时像素取色兜底」(extractTheme)，因采样过粗、
     分不清主色/点缀、取色死板而于 v65 移除；缺色时补数据，不补算法。
     ============================================================ */


  /* 页面用主色：数据里的主色按立绘手调，偏暗的（深红/深蓝/深紫）直接当文字会看不清，
     这里只向白色提亮到对比度 ≥ 4.5，色相不变；封面与数据本身不受影响 */
  function relLum(hex) {
    var c = hexRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function readableAccent(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return hex;
    var bg = relLum('#0a0a0e');
    for (var t = 0; t <= 0.6; t += 0.04) {
      var c = t ? mixHex(hex, '#ffffff', t) : hex;
      if ((relLum(c) + 0.05) / (bg + 0.05) >= 4.5) return c;
    }
    return mixHex(hex, '#ffffff', 0.6);
  }
  /* 日间模式：向深褐提暗到对比度 ≥ 4.5（底 #f5f0e6），色相不变 */
  function readableOnLight(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return hex;
    var bg = relLum('#f5f0e6');
    for (var t = 0; t <= 0.78; t += 0.04) {
      var c = t ? mixHex(hex, '#1a1408', t) : hex;
      if ((bg + 0.05) / (relLum(c) + 0.05) >= 4.5) return c;
    }
    return mixHex(hex, '#1a1408', 0.78);
  }
  /* 主色同时写入夜间/日间两份，由 CSS（style.css 的 --ca 规则）按当前模式选用 */
  function setAcc(el, a1) {
    if (a1) { el.style.setProperty('--ca-d', readableAccent(a1)); el.style.setProperty('--ca-l', readableOnLight(a1)); }
    else { el.style.removeProperty('--ca-d'); el.style.removeProperty('--ca-l'); }
  }
  function themeColors(entry) {
    var th = (entry && entry.theme) || {};
    return {
      a1: th.accent || '',
      a2: th.accent2 || '',
      hi: th.hi || '',        /* 高光色：名字渐变亮部、装饰亮点 */
      frame: th.frame || '',  /* 画框样式：iron/ink/glass/regal/organic */
      dust: th.dust || '',    /* 氛围粒子：ember/snow/petal/leaf/paper */
      motif: th.motif || ''
    };
  }

  /* 给详情整页铺主题：变量 + 背景氛围 + 纹样 */
  function paintStage(entry, cover) {
    var pg = $('#galDetailPage');
    var t = themeColors(entry);
    setAcc(pg, t.a1);
    if (t.a2) pg.style.setProperty('--ca2', t.a2); else pg.style.removeProperty('--ca2');
    if (t.hi) pg.style.setProperty('--ch', t.hi); else pg.style.removeProperty('--ch');
    pg.className = pg.className.replace(/\b(fr|dust)-\w+/g, '').replace(/\s+/g, ' ').trim();
    if (t.frame) pg.classList.add('fr-' + t.frame);
    if (t.dust) pg.classList.add('dust-' + t.dust);
    /* 返回键浮在详情页外，主题色单独同步 */
    var back = $('#detailBack');
    if (back) {
      setAcc(back, t.a1);
      if (t.a2) back.style.setProperty('--ca2', t.a2); else back.style.removeProperty('--ca2');
    }
    var bg = $('.stage-tint', pg);
    if (!bg) {
      bg = document.createElement('div');
      bg.className = 'stage-tint';
      bg.setAttribute('aria-hidden', 'true');
      pg.insertBefore(bg, pg.firstChild);
    }
    bg.style.backgroundImage = cover ? 'url("' + cover + '")' : 'none';
    /* 纹样层 */
    var mf = $('.stage-motif', pg);
    if (!mf) {
      mf = document.createElement('div');
      mf.className = 'stage-motif';
      mf.setAttribute('aria-hidden', 'true');
      pg.insertBefore(mf, pg.firstChild);
    }
    if (t.motif) {
      /* 水印直接复用海报纹样 motifDeco（带 viewBox 保证比例），与封面图标完全一致 */
      var mInner = motifDeco(t.motif, 'currentColor');
      mf.innerHTML = '<svg class="motif-svg" viewBox="0 0 400 512">' + mInner + '</svg>' +
                     '<svg class="motif-svg flip" viewBox="0 0 400 512">' + mInner + '</svg>';
      mf.style.display = '';
    } else { mf.innerHTML = ''; mf.style.display = 'none'; }
    /* 光尘粒子 */
    if (!$('.stage-dust', pg)) {
      var dust = document.createElement('div');
      dust.className = 'stage-dust';
      dust.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 14; i++) {
        var p = document.createElement('i');
        p.style.setProperty('--dx', (Math.random() * 2 - 1).toFixed(2));
        p.style.setProperty('--drift', (14 + Math.random() * 22).toFixed(0) + 's');
        p.style.setProperty('--delay', (-Math.random() * 30).toFixed(1) + 's');
        p.style.setProperty('--size', (2 + Math.random() * 3.5).toFixed(1) + 'px');
        p.style.left = (4 + Math.random() * 92).toFixed(1) + '%';
        dust.appendChild(p);
      }
      pg.insertBefore(dust, pg.firstChild);
    }
  }

  /* 卡片主题合并：角色没写就继承所属意识形态的 */
  function mergedTheme(ch, ideo) {
    var a = (ch && ch.theme) || {}, b = (ideo && ideo.theme) || {};
    return {
      theme: {
        accent: a.accent || b.accent || '',
        accent2: a.accent2 || b.accent2 || '',
        hi: a.hi || b.hi || '',
        frame: a.frame || b.frame || '',
        dust: a.dust || b.dust || '',
        motif: a.motif || b.motif || ''
      }
    };
  }
  /* ============ 意识形态封面：按主题自动设计（2:3 海报） ============ */
  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return [216, 178, 90];
    var v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function mixHex(c1, c2, t) {
    var a = hexRgb(c1), b = hexRgb(c2);
    function p(i) { var n = Math.round(a[i] + (b[i] - a[i]) * t).toString(16); return n.length < 2 ? '0' + n : n; }
    return '#' + p(0) + p(1) + p(2);
  }

  /* 纹样徽标：每个 motif 一套构图 */
  /* 个别纹样原稿偏小、偏细，在徽章环内显得单薄：统一按倍率放大，让整套封面视觉重量接近 */
  var MOTIF_SCALE = {
    center: 1.35, solo: 1.25, reach: 1.25, wrench: 1.3, glasslow: 1.25, crescent: 1.3, clasp: 1.5, island: 1.5, dividers: 1.4,
     qmark: 1.3, halospark: 1.05, geode: 1.3, relarrows: 1.3, dove: 1.1, turnstile: 1.4,
    helmet: 1.3, lantern: 1.3, prism: 1.05, geoscale: 1.3, peak: 1.2, patchwork: 1.2, quill: 1.2,
    sprig: 1.2, plumb: 1.2, flagwheat: 1.2, ideacity: 1.2, crownscroll: 1.2, castle: 1.2,
    deductree: 1.2, coinstack: 1.3, unitnode: 1.4, gearcoin: 1.5, starcoin: 1.4, candles: 1.15, transcend: 1.2, abacus: 1.2, shieldlock: 1.1, imperialorb: 1.3, eagle: 1.3, duality: 1.1, sisyphus: 1.15, ecocycle: 1.2, swordstar: 1.2, fan: 1.15, peony: 1.3, feather: 1.0, web: 1.15, brokenchain: 1.3, ship: 1.2, hourglass: 1.15, unlock: 1.3, crown: 1.3, mirror: 1.15, padlock: 1.15, brokencrown: 1.45, crownslash: 1.55, taiji: 1.2,
    daofa: 1.15, moonrivers: 1.2, trumpet: 1.25, road: 1.15, dandelion: 1.3, venn: 1.15, wuxing: 1.15, zongheng: 1.3, slips: 1.15, tally: 1.25, plow: 1.25
  };
  function motifDeco(motif, col) {
    var g = motifDecoRaw(motif, col), k = MOTIF_SCALE[motif];
    return k ? '<g transform="translate(200 256) scale(' + k + ') translate(-200 -256)">' + g + '</g>' : g;
  }
  function motifDecoRaw(motif, col) {
    var g = '', i, a, r1, r2;
    var C = 200, CY = 256;
    if (motif === 'compass') {
      for (i = 0; i < 72; i++) {
        a = i * 5 * Math.PI / 180;
        r1 = 72; r2 = (i % 6 === 0) ? 58 : 66;
        g += '<line x1="' + (Math.cos(a) * r1).toFixed(1) + '" y1="' + (Math.sin(a) * r1).toFixed(1) +
             '" x2="' + (Math.cos(a) * r2).toFixed(1) + '" y2="' + (Math.sin(a) * r2).toFixed(1) +
             '" stroke-width="' + (i % 6 === 0 ? 2 : 1) + '" opacity="' + (i % 6 === 0 ? 0.75 : 0.35) + '"/>';
      }
      g += '<circle r="84" stroke-width="2" opacity="0.6"/>' +
           '<circle r="97" stroke-width="1" opacity="0.22"/>' +
           '<path d="M0,-72 L13,-8 L0,8 L-13,-8 Z" fill="' + col + '" stroke="none"/>' +
           '<path d="M0,72 L13,8 L0,-8 L-13,8 Z" fill="' + col + '" stroke="none" opacity="0.32"/>' +
           '<path d="M-60,0 L-8,-11 L8,0 L-8,11 Z" fill="' + col + '" stroke="none" opacity="0.2"/>' +
           '<path d="M60,0 L8,-11 L-8,0 L8,11 Z" fill="' + col + '" stroke="none" opacity="0.2"/>' +
           '<circle r="5" fill="' + col + '" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'wheat') {
      g += '<path d="M' + C + ' 342 C ' + (C - 5) + ' 302 ' + (C + 6) + ' 248 ' + C + ' ' + (CY - 66) + '" stroke-width="3" opacity="0.85"/>';
      for (i = 0; i < 8; i++) {
        var y = CY - 48 + i * 17;
        var w = 26 - i * 1.4;
        g += '<path d="M' + C + ' ' + (y + 16) + ' C ' + (C - w) + ' ' + (y + 8) + ' ' + (C - w - 2) + ' ' + (y - 6) + ' ' + C + ' ' + (y - 14) + ' Z" opacity="0.8"/>' +
             '<path d="M' + C + ' ' + (y + 16) + ' C ' + (C + w) + ' ' + (y + 8) + ' ' + (C + w + 2) + ' ' + (y - 6) + ' ' + C + ' ' + (y - 14) + ' Z" opacity="0.8"/>';
      }
      for (i = 0; i < 5; i++) {
        var ax = C - 26 + i * 13, ay = CY - 74 + Math.abs(i - 2) * 4;
        g += '<line x1="' + C + '" y1="' + (CY - 66) + '" x2="' + ax + '" y2="' + (ay - 40) + '" stroke-width="1.6" opacity="0.5"/>';
      }
      return '<g stroke="' + col + '" fill="' + col + '" fill-opacity="0.16" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'gear') {
      for (i = 0; i < 10; i++) {
        a = i * 36 * Math.PI / 180;
        var da = 9 * Math.PI / 180;
        g += '<path d="M' + (Math.cos(a - da) * 80).toFixed(1) + ' ' + (Math.sin(a - da) * 80).toFixed(1) +
             ' L' + (Math.cos(a - da * 0.55) * 100).toFixed(1) + ' ' + (Math.sin(a - da * 0.55) * 100).toFixed(1) +
             ' L' + (Math.cos(a + da * 0.55) * 100).toFixed(1) + ' ' + (Math.sin(a + da * 0.55) * 100).toFixed(1) +
             ' L' + (Math.cos(a + da) * 80).toFixed(1) + ' ' + (Math.sin(a + da) * 80).toFixed(1) + ' Z" fill="' + col + '" stroke="none" opacity="0.7"/>';
      }
      g += '<circle r="78" stroke-width="3" opacity="0.8"/><circle r="30" stroke-width="3" opacity="0.8"/>';
      for (i = 0; i < 6; i++) {
        a = i * 60 * Math.PI / 180;
        g += '<line x1="' + (Math.cos(a) * 34).toFixed(1) + '" y1="' + (Math.sin(a) * 34).toFixed(1) +
             '" x2="' + (Math.cos(a) * 74).toFixed(1) + '" y2="' + (Math.sin(a) * 74).toFixed(1) + '" stroke-width="6" opacity="0.55"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'scales') {   /* 天平：平等 */
      g += '<line x1="0" y1="-88" x2="0" y2="52" stroke-width="2.5" opacity="0.85"/>' +
           '<line x1="-74" y1="-62" x2="74" y2="-62" stroke-width="2.5" opacity="0.85"/>' +
           '<circle cy="-88" r="6" fill="' + col + '" stroke="none"/>' +
           '<line x1="-96" y1="30" x2="96" y2="30" stroke-width="2" opacity="0.4"/>';
      for (i = -1; i <= 1; i += 2) {
        var px = i * 74;
        g += '<line x1="' + px + '" y1="-62" x2="' + (px - i * 34) + '" y2="6" stroke-width="1.6" opacity="0.7"/>' +
             '<line x1="' + px + '" y1="-62" x2="' + (px + i * 34) + '" y2="6" stroke-width="1.6" opacity="0.7"/>' +
             '<path d="M' + (px - i * 34) + ' 6 A 34 34 0 0 ' + (i > 0 ? 0 : 1) + ' ' + (px + i * 34) + ' 6" stroke-width="2" opacity="0.75"/>' +
             '<path d="M' + px + ' 52 l -12 14 h 24 Z" fill="' + col + '" stroke="none" opacity="0.8"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'star') {     /* 星芒：例外/卓越 */
      var spikes = 8;
      for (i = 0; i < spikes * 2; i++) {
        var long_ = i % 2 === 0;
        a = i * Math.PI / spikes - Math.PI / 2;
        var rr = long_ ? 92 : 40;
        g += '<line x1="0" y1="0" x2="' + (Math.cos(a) * rr).toFixed(1) + '" y2="' + (Math.sin(a) * rr).toFixed(1) +
             '" stroke-width="' + (long_ ? 2.2 : 1) + '" opacity="' + (long_ ? 0.8 : 0.35) + '"/>';
      }
      g += '<circle r="24" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="0.25"/>' +
           '<circle r="104" stroke-width="1" opacity="0.2"/>' +
           '<circle r="117" stroke-width="0.6" opacity="0.28" stroke-dasharray="2 9"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'leaf') {     /* 叶：环保/生长 */
      g += '<path d="M0 96 C -66 44 -58 -52 0 -96 C 58 -52 66 44 0 96 Z" stroke-width="2.4" opacity="0.85"/>' +
           '<line x1="0" y1="82" x2="0" y2="-84" stroke-width="1.6" opacity="0.7"/>';
      for (i = -3; i <= 3; i++) {
        if (!i) continue;
        var ly = i * 24;
        var lw = 52 - Math.abs(i) * 11;
        g += '<path d="M0 ' + ly + ' Q ' + lw + ' ' + (ly - 10) + ' ' + lw + ' ' + (ly - 26) + '" stroke-width="1.4" opacity="0.55"/>' +
             '<path d="M0 ' + ly + ' Q ' + -lw + ' ' + (ly - 10) + ' ' + -lw + ' ' + (ly - 26) + '" stroke-width="1.4" opacity="0.55"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'laurel') {   /* 精英主义：金字塔，塔尖独立于众层之上 */
      g += '<path d="M0 -88 L21 -48 L-21 -48 Z" stroke-width="3" opacity="0.98" fill="' + col + '" fill-opacity="0.35"/>' +
           '<path d="M-26 -38 L26 -38 L45 -2 L-45 -2 Z" stroke-width="2.6" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>' +
           '<path d="M-49 8 L49 8 L70 48 L-70 48 Z" stroke-width="2.4" opacity="0.7" fill="' + col + '" fill-opacity="0.06"/>' +
           '<path d="M0 -112 L3 -102 L13 -100 L3 -97 L0 -87 L-3 -97 L-13 -100 L-3 -102 Z" stroke-width="1.6" opacity="0.9" fill="' + col + '" fill-opacity="0.5"/>' +
           '<path d="M-34 -70 L-52 -80 M34 -70 L52 -80 M-30 -96 L-44 -110 M30 -96 L44 -110" stroke-width="1.6" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY + 18) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'coin') {     /* 铜钱（外圆内方）：资本 */
      g += '<circle r="90" stroke-width="2.4" opacity="0.85"/>' +
           '<circle r="66" stroke-width="1.3" opacity="0.45"/>' +
           '<circle r="34" stroke-width="1.6" opacity="0.6"/>';
      for (i = 0; i < 48; i++) {          /* 币缘齿纹 */
        a = i * Math.PI / 24;
        g += '<line x1="' + (Math.cos(a) * 90).toFixed(1) + '" y1="' + (Math.sin(a) * 90).toFixed(1) +
             '" x2="' + (Math.cos(a) * 80).toFixed(1) + '" y2="' + (Math.sin(a) * 80).toFixed(1) +
             '" stroke-width="1.3" opacity="0.5"/>';
      }
      g += '<rect x="-15" y="-15" width="30" height="30" fill="' + col + '" fill-opacity="0.18" stroke-width="1.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'expand') {   /* 扩张：中心向四方辐射的箭头 */
      for (i = 0; i < 4; i++) {
        a = i * Math.PI / 2;
        var ex = Math.cos(a), ey = Math.sin(a);
        g += '<line x1="' + (ex*26).toFixed(1) + '" y1="' + (ey*26).toFixed(1) + '" x2="' + (ex*84).toFixed(1) + '" y2="' + (ey*84).toFixed(1) + '" stroke-width="2.4" opacity="0.85"/>';
        var hx = ex*84, hy = ey*84;
        g += '<path d="M' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ' L' + (hx - Math.cos(a-0.5)*18).toFixed(1) + ' ' + (hy - Math.sin(a-0.5)*18).toFixed(1) + ' M' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ' L' + (hx - Math.cos(a+0.5)*18).toFixed(1) + ' ' + (hy - Math.sin(a+0.5)*18).toFixed(1) + '" stroke-width="2.4" opacity="0.85"/>';
      }
      g += '<circle r="18" stroke-width="1.6" opacity="0.6"/><circle r="4" fill="' + col + '" stroke="none"/>' +
           '<circle r="58" stroke-width="1" opacity="0.3" stroke-dasharray="3 7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'peak') {     /* 例外：卓然独立的峰与旗 */
      g += '<path d="M-84 62 L-24 -22 L6 14 L40 -46 L88 62 Z" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>' +
           '<line x1="40" y1="-46" x2="40" y2="-88" stroke-width="2" opacity="0.85"/>' +
           '<path d="M40 -88 L72 -78 L40 -68 Z" fill="' + col + '" stroke="none" opacity="0.85"/>' +
           '<line x1="-88" y1="62" x2="88" y2="62" stroke-width="1.2" opacity="0.4"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'converge') { /* 民主集中：众声归一 */
      for (i = 0; i < 8; i++) {
        a = i * Math.PI / 4;
        var cvx = Math.cos(a)*82, cvy = Math.sin(a)*82;
        g += '<line x1="0" y1="0" x2="' + cvx.toFixed(1) + '" y2="' + cvy.toFixed(1) + '" stroke-width="1.4" opacity="0.5"/>' +
             '<circle cx="' + cvx.toFixed(1) + '" cy="' + cvy.toFixed(1) + '" r="9" stroke-width="1.8" opacity="0.8"/>';
      }
      g += '<circle r="17" fill="' + col + '" fill-opacity="0.9" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'web') {      /* 裙带：关系网 */
      var wpts = [[-66,-34],[-8,-74],[62,-24],[70,46],[2,72],[-62,40]];
      var wegs = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[1,4],[0,4],[2,5]];
      for (i = 0; i < wegs.length; i++) {
        var q1 = wpts[wegs[i][0]], q2 = wpts[wegs[i][1]];
        g += '<line x1="' + q1[0] + '" y1="' + q1[1] + '" x2="' + q2[0] + '" y2="' + q2[1] + '" stroke-width="1.3" opacity="0.5"/>';
      }
      for (i = 0; i < wpts.length; i++) {
        g += '<circle cx="' + wpts[i][0] + '" cy="' + wpts[i][1] + '" r="' + (i===1?11:8) + '" stroke-width="1.8" opacity="0.85" fill="' + col + '" fill-opacity="' + (i===1?'0.5':'0.15') + '"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'dividers') { /* 创世：绘图圆规（落笔之手） */
      g += '<circle cx="0" cy="-80" r="7" stroke-width="2" opacity="0.85"/>' +
           '<line x1="-4" y1="-74" x2="-46" y2="62" stroke-width="2.4" opacity="0.85"/>' +
           '<line x1="4" y1="-74" x2="46" y2="62" stroke-width="2.4" opacity="0.85"/>' +
           '<line x1="0" y1="-74" x2="0" y2="10" stroke-width="1.1" opacity="0.4"/>' +
           '<path d="M-46 62 A 96 96 0 0 1 46 62" stroke-width="1.3" opacity="0.5" stroke-dasharray="2 6"/>' +
           '<circle cx="46" cy="62" r="3.6" fill="' + col + '" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'globe') {    /* 世界：经纬地球 */
      g += '<circle r="86" stroke-width="2.2" opacity="0.85"/>' +
           '<ellipse rx="86" ry="33" stroke-width="1.2" opacity="0.5"/>' +
           '<ellipse rx="33" ry="86" stroke-width="1.2" opacity="0.5"/>' +
           '<ellipse rx="62" ry="86" stroke-width="1" opacity="0.35"/>' +
           '<line x1="-86" y1="0" x2="86" y2="0" stroke-width="1.2" opacity="0.5"/>' +
           '<line x1="-74" y1="-43" x2="74" y2="-43" stroke-width="1" opacity="0.4"/>' +
           '<line x1="-74" y1="43" x2="74" y2="43" stroke-width="1" opacity="0.4"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'fasces') {   /* 法团：束棒 */
      for (i = 0; i < 7; i++) {
        var fx = -30 + i*10;
        g += '<line x1="' + fx + '" y1="-82" x2="' + fx + '" y2="82" stroke-width="3" opacity="0.65"/>';
      }
      g += '<rect x="-36" y="-12" width="72" height="22" fill="' + col + '" fill-opacity="0.28" stroke-width="1.6"/>' +
           '<rect x="-36" y="42" width="72" height="14" stroke-width="1.2" opacity="0.5"/>' +
           '<path d="M36 -66 q 34 8 34 34 q 0 26 -34 34" stroke-width="2" fill="' + col + '" fill-opacity="0.15"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'scroll') {   /* 宪政：成文法典与印章 */
      g += '<rect x="-58" y="-80" width="116" height="160" rx="9" stroke-width="2" opacity="0.8"/>';
      for (i = 0; i < 5; i++) {
        var sy = -50 + i*22;
        g += '<line x1="-38" y1="' + sy + '" x2="38" y2="' + sy + '" stroke-width="1.5" opacity="0.45"/>';
      }
      g += '<circle cx="28" cy="58" r="15" fill="' + col + '" fill-opacity="0.22" stroke-width="1.6"/>' +
           '<path d="M28 72 l -7 20 l 7 -7 l 7 7 Z" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'brokenchain') { /* 反帝：挣断的锁链 */
      g += '<rect x="-86" y="-24" width="62" height="48" rx="24" stroke-width="3" opacity="0.85"/>' +
           '<rect x="24" y="-24" width="62" height="48" rx="24" stroke-width="3" opacity="0.85"/>';
      for (i = 0; i < 6; i++) {
        a = i * Math.PI / 3;
        g += '<line x1="' + (Math.cos(a)*7).toFixed(1) + '" y1="' + (Math.sin(a)*7).toFixed(1) +
             '" x2="' + (Math.cos(a)*22).toFixed(1) + '" y2="' + (Math.sin(a)*22).toFixed(1) + '" stroke-width="2" opacity="0.7"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'ship') {       /* 殖民：远洋帆船 */
      g += '<path d="M-72 40 L72 40 L52 72 L-52 72 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>' +
           '<line x1="0" y1="40" x2="0" y2="-80" stroke-width="2.4" opacity="0.85"/>' +
           '<path d="M0 -72 C 42 -50 42 -8 0 4 Z" stroke-width="1.8" opacity="0.7" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M0 -72 C -42 -50 -42 -8 0 4 Z" stroke-width="1.8" opacity="0.7" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-30" y1="-66" x2="30" y2="-66" stroke-width="1.6" opacity="0.7"/>' +
           '<path d="M-84 88 q 12 -9 24 0 q 12 9 24 0 q 12 -9 24 0 q 12 9 24 0 q 12 -9 24 0" stroke-width="1.4" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'swords') {     /* 沙文：交叉军刀 */
      for (var s = -1; s <= 1; s += 2) {
        g += '<line x1="' + (s*-62) + '" y1="72" x2="' + (s*60) + '" y2="-74" stroke-width="3" opacity="0.85" stroke-linecap="round"/>' +
             '<line x1="' + (s*-58) + '" y1="52" x2="' + (s*-34) + '" y2="66" stroke-width="2.4" opacity="0.8"/>' +
             '<path d="M' + (s*60) + ' -74 l ' + (s*-4) + ' 16 l 13 3 Z" fill="' + col + '" stroke="none" opacity="0.85"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'center') {     /* 中间：光谱中点 */
      g += '<line x1="-86" y1="0" x2="86" y2="0" stroke-width="2" opacity="0.7"/>' +
           '<line x1="-86" y1="-20" x2="-86" y2="20" stroke-width="2.4" opacity="0.7"/>' +
           '<line x1="86" y1="-20" x2="86" y2="20" stroke-width="2.4" opacity="0.7"/>' +
           '<line x1="-43" y1="-10" x2="-43" y2="10" stroke-width="1.4" opacity="0.4"/>' +
           '<line x1="43" y1="-10" x2="43" y2="10" stroke-width="1.4" opacity="0.4"/>' +
           '<circle r="27" stroke-width="1.4" opacity="0.5"/>' +
           '<path d="M0 -16 L16 0 L0 16 L-16 0 Z" fill="' + col + '" stroke="none" opacity="0.9"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'hourglass') {  /* 官僚：时光沙漏（层层审批） */
      g += '<line x1="-46" y1="-80" x2="46" y2="-80" stroke-width="3" opacity="0.85"/>' +
           '<line x1="-46" y1="80" x2="46" y2="80" stroke-width="3" opacity="0.85"/>' +
           '<path d="M-40 -76 L40 -76 L6 0 L40 76 L-40 76 L-6 0 Z" stroke-width="2.2" opacity="0.8" fill="' + col + '" fill-opacity="0.08"/>' +
           '<path d="M-22 -52 L22 -52 L0 -8 Z" fill="' + col + '" stroke="none" opacity="0.45"/>' +
           '<path d="M-24 62 L24 62 L0 30 Z" fill="' + col + '" stroke="none" opacity="0.6"/>' +
           '<line x1="0" y1="-6" x2="0" y2="30" stroke-width="1.6" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'hammersickle') { /* 马克思主义：锤与镰 */
      g += '<path d="M-64 62 A 92 92 0 0 1 44 -66" stroke-width="7" opacity="0.85" fill="none" stroke-linecap="round"/>' +
           '<line x1="-40" y1="70" x2="52" y2="-42" stroke-width="7" opacity="0.85" stroke-linecap="round"/>' +
           '<path d="M40 -62 L80 -30 L64 -14 L28 -44 Z" fill="' + col + '" stroke="none" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'unlock') {       /* 废奴：打开的枷锁 */
      g += '<rect x="-46" y="-6" width="92" height="80" rx="10" stroke-width="3" opacity="0.85"/>' +
           '<path d="M-30 -6 L-30 -42 A 30 30 0 0 1 30 -42 L30 -22" stroke-width="6" opacity="0.85" fill="none" stroke-linecap="round"/>' +
           '<circle cy="26" r="9" fill="' + col + '" stroke="none" opacity="0.8"/>' +
           '<rect x="-4" y="26" width="8" height="26" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'crown') {        /* 专制：王冠 */
      g += '<path d="M-70 40 L-70 -22 L-35 10 L0 -48 L35 10 L70 -22 L70 40 Z" stroke-width="3" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>' +
           '<line x1="-70" y1="54" x2="70" y2="54" stroke-width="3" opacity="0.85"/>' +
           '<circle cy="-48" r="6" fill="' + col + '" stroke="none" opacity="0.85"/>' +
           '<circle cx="-70" cy="-22" r="5" fill="' + col + '" stroke="none" opacity="0.85"/>' +
           '<circle cx="70" cy="-22" r="5" fill="' + col + '" stroke="none" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'mirror') {       /* 利己：自照之镜 */
      g += '<ellipse cy="-26" rx="52" ry="64" stroke-width="3" opacity="0.85"/>' +
           '<ellipse cy="-26" rx="38" ry="50" stroke-width="1.4" opacity="0.4"/>' +
           '<rect x="-8" y="38" width="16" height="54" rx="6" stroke-width="2.4" opacity="0.8"/>' +
           '<path d="M-18 -62 L-4 -22" stroke-width="3" opacity="0.5" stroke-linecap="round"/>' +
           '<path d="M-6 -64 L4 -42" stroke-width="2" opacity="0.4" stroke-linecap="round"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'threerings') {   /* 三民：三环相扣 */
      g += '<circle cy="-34" r="46" stroke-width="2.6" opacity="0.8"/>' +
           '<circle cx="-40" cy="30" r="46" stroke-width="2.6" opacity="0.8"/>' +
           '<circle cx="40" cy="30" r="46" stroke-width="2.6" opacity="0.8"/>' +
           '<circle r="6" fill="' + col + '" stroke="none" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'eye') {          /* 神秘：全视之眼 */
      g += '<path d="M0 -80 L80 62 L-80 62 Z" stroke-width="2.2" opacity="0.55"/>' +
           '<path d="M-48 0 Q0 -42 48 0 Q0 42 -48 0 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<circle r="16" stroke-width="2" opacity="0.9"/>' +
           '<circle r="6" fill="' + col + '" stroke="none" opacity="0.95"/>';
      for (i = 0; i < 7; i++) {
        a = (-140 + i * 20) * Math.PI / 180;
        g += '<line x1="' + (Math.cos(a)*54).toFixed(1) + '" y1="' + (Math.sin(a)*54).toFixed(1) +
             '" x2="' + (Math.cos(a)*66).toFixed(1) + '" y2="' + (Math.sin(a)*66).toFixed(1) + '" stroke-width="1.4" opacity="0.5"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'solo') {         /* 个人：众中独立 */
      for (var gy = -1; gy <= 1; gy++) {
        for (var gx = -2; gx <= 2; gx++) {
          if (gx === 0 && gy === 0) continue;
          g += '<circle cx="' + (gx*40) + '" cy="' + (gy*46) + '" r="7" stroke-width="1.4" opacity="0.3"/>';
        }
      }
      g += '<circle r="16" fill="' + col + '" fill-opacity="0.9" stroke="none"/>' +
           '<circle r="26" stroke-width="1.6" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'door') {         /* 存在：虚掩之门（门框居中，光从门缝涌出） */
      g += '<rect x="-44" y="-84" width="88" height="168" stroke-width="3" opacity="0.8"/>' +
           '<path d="M-44 -84 L-8 -70 L-8 70 L-44 84 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
           '<circle cx="-16" cy="4" r="3.4" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<path d="M-8 -52 L44 -60 M-8 -20 L44 -22 M-8 12 L44 12 M-8 44 L44 52" stroke-width="1.4" opacity="0.28"/>' +
           '<path d="M-8 70 L44 84 L74 98 L-34 98 Z" stroke-width="1.6" opacity="0.4" fill="' + col + '" fill-opacity="0.1"/>';
      return '<g transform="translate(' + C + ',' + (CY + -6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'castle') {       /* 封建：城堡与旗 */
      g += '<path d="M-62 70 L-62 -18 L-48 -18 L-48 -32 L-34 -32 L-34 -18 L-20 -18 L-20 -32 L-6 -32 L-6 -18 L8 -18 L8 -32 L22 -32 L22 -18 L38 -18 L38 -32 L52 -32 L52 -18 L62 -18 L62 70 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.07"/>' +
           '<path d="M-16 70 L-16 34 A 16 16 0 0 1 16 34 L16 70 Z" stroke-width="2" opacity="0.8"/>' +
           '<line x1="0" y1="-32" x2="0" y2="-72" stroke-width="2" opacity="0.8"/>' +
           '<path d="M0 -72 L26 -63 L0 -54 Z" fill="' + col + '" stroke="none" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'sunrise') {      /* 毛泽东思想：东方日出 */
      g += '<line x1="-88" y1="44" x2="88" y2="44" stroke-width="2.4" opacity="0.8"/>' +
           '<path d="M-52 44 A 52 52 0 0 1 52 44 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>';
      for (i = 0; i < 7; i++) {
        a = Math.PI + i * (Math.PI / 6);
        g += '<line x1="' + (Math.cos(a)*62).toFixed(1) + '" y1="' + (44 + Math.sin(a)*62).toFixed(1) +
             '" x2="' + (Math.cos(a)*84).toFixed(1) + '" y2="' + (44 + Math.sin(a)*84).toFixed(1) + '" stroke-width="1.6" opacity="0.5"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'star5') {        /* 列宁主义：五角星 */
      var sp = '';
      for (i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + i * Math.PI / 5, sr = (i % 2 === 0) ? 88 : 36;
        sp += (i === 0 ? 'M' : 'L') + (Math.cos(ang) * sr).toFixed(1) + ' ' + (Math.sin(ang) * sr).toFixed(1) + ' ';
      }
      g += '<path d="' + sp + 'Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.16"/>' +
           '<circle r="8" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'parcels') {      /* 地主所有制：田亩与界桩（方正） */
      g += '<rect x="-62" y="-46" width="124" height="92" stroke-width="3" opacity="0.9" fill="' + col + '" fill-opacity="0.05"/>' +
           '<path d="M-10 -46 L-10 46 M-10 4 L62 4" stroke-width="2.2" opacity="0.75"/>' +
           '<rect x="-10" y="4" width="72" height="42" stroke="none" fill="' + col + '" fill-opacity="0.22"/>' +
           '<path d="M-62 -22 L-10 -22 M-62 -2 L-10 -2 M-62 18 L-10 18 M-62 36 L-10 36" stroke-width="1.2" opacity="0.4"/>' +
           '<path d="M-62 -46 L-62 -64 M62 -46 L62 -64 M-62 46 L-62 64 M62 46 L62 64" stroke-width="3" opacity="0.7"/>' +
           '<path d="M-62 -64 L-34 -64 L-44 -72 L-62 -72 Z" stroke-width="1.6" opacity="0.85" fill="' + col + '" fill-opacity="0.3"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'island') {       /* 孤立主义：孤岛 */
      g += '<path d="M-88 46 q 14 -10 28 0 q 14 10 28 0 q 14 -10 28 0 q 14 10 28 0" stroke-width="1.6" opacity="0.5"/>' +
           '<path d="M-88 68 q 14 -10 28 0 q 14 10 28 0 q 14 -10 28 0 q 14 10 28 0" stroke-width="1.4" opacity="0.35"/>' +
           '<path d="M-50 46 Q -20 -18 0 -28 Q 26 -16 52 46 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="0" y1="-28" x2="0" y2="-58" stroke-width="2" opacity="0.8"/>' +
           '<circle cy="-64" r="12" stroke-width="1.8" opacity="0.75"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'reach') {        /* 干涉主义：越界之手 */
      g += '<line x1="12" y1="-80" x2="12" y2="80" stroke-width="1.6" opacity="0.5" stroke-dasharray="4 8"/>' +
           '<path d="M-72 8 L-72 -14 Q-72 -26 -58 -26 L-8 -26 Q 2 -26 2 -14 L2 14 Q2 26 -10 26 L-58 26 Q-72 26 -72 14 Z" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M2 -18 L36 -18 M2 -4 L42 -4 M2 10 L36 10" stroke-width="2.2" opacity="0.8" stroke-linecap="round"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'king') {         /* 霸权主义：棋中之王 */
      g += '<line x1="0" y1="-88" x2="0" y2="-64" stroke-width="3" opacity="0.85"/>' +
           '<line x1="-10" y1="-78" x2="10" y2="-78" stroke-width="3" opacity="0.85"/>' +
           '<path d="M-14 -64 Q0 -72 14 -64 L26 -22 Q0 -10 -26 -22 Z" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M-30 -18 Q0 -6 30 -18 L36 6 Q0 20 -36 6 Z" stroke-width="2.2" opacity="0.8"/>' +
           '<path d="M-28 14 L-40 66 L40 66 L28 14" stroke-width="2.2" opacity="0.8" fill="' + col + '" fill-opacity="0.08"/>' +
           '<line x1="-46" y1="72" x2="46" y2="72" stroke-width="3" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'openbook') {     /* 原教旨主义：启示之书 */
      g += '<path d="M0 -18 L-70 -34 L-70 54 L0 68 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.08"/>' +
           '<path d="M0 -18 L70 -34 L70 54 L0 68 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.08"/>' +
           '<line x1="0" y1="-18" x2="0" y2="68" stroke-width="1.8" opacity="0.6"/>' +
           '<path d="M-56 -14 L-14 -6 M-56 6 L-14 14 M-56 26 L-14 34" stroke-width="1.2" opacity="0.4"/>' +
           '<path d="M56 -14 L14 -6 M56 6 L14 14 M56 26 L14 34" stroke-width="1.2" opacity="0.4"/>' +
           '<path d="M0 -78 L7 -50 L-7 -50 Z" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'federation') {   /* 联邦：中央与成员分权 */
      for (i = 0; i < 6; i++) {
        a = i * 60 * Math.PI / 180;
        var sx = Math.cos(a) * 66, sy = Math.sin(a) * 66;
        g += '<line x1="0" y1="0" x2="' + sx.toFixed(1) + '" y2="' + sy.toFixed(1) + '" stroke-width="1.6" opacity="0.45"/>' +
             '<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="15" stroke-width="2.2" opacity="0.8"/>';
      }
      g += '<circle r="24" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>' +
           '<circle r="90" stroke-width="1" opacity="0.22"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'column') {       /* 保守：承继的制度之柱 */
      g += '<line x1="-44" y1="-70" x2="44" y2="-70" stroke-width="3" opacity="0.85"/>' +
           '<path d="M-34 -70 L-34 -56 L34 -56 L34 -70 Z" stroke-width="2" opacity="0.7" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-26" y1="-56" x2="-26" y2="56" stroke-width="2" opacity="0.8"/>' +
           '<line x1="-9" y1="-56" x2="-9" y2="56" stroke-width="1.3" opacity="0.4"/>' +
           '<line x1="9" y1="-56" x2="9" y2="56" stroke-width="1.3" opacity="0.4"/>' +
           '<line x1="26" y1="-56" x2="26" y2="56" stroke-width="2" opacity="0.8"/>' +
           '<path d="M-34 56 L-34 72 L34 72 L34 56 Z" stroke-width="2" opacity="0.8" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-46" y1="72" x2="46" y2="72" stroke-width="2.4" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'braid') {       /* 集体主义：众人并肩，共撑一顶（个体融入整体） */
      g += '<path d="M-84 -6 Q0 -88 84 -6" stroke-width="3" opacity="0.9"/>';
      for (i = 0; i < 5; i++) {
        var bx = -64 + i * 32;
        g += '<line x1="' + bx + '" y1="' + (-6 - (1 - Math.pow((bx / 84), 2)) * 40 + 8).toFixed(1) + '" x2="' + bx + '" y2="-10" stroke-width="1.4" opacity="0.4"/>' +
             '<circle cx="' + bx + '" cy="6" r="8" stroke-width="2.6" opacity="0.95" fill="' + col + '" fill-opacity="0.3"/>' +
             '<path d="M' + (bx - 13) + ' 44 Q' + bx + ' 16 ' + (bx + 13) + ' 44" stroke-width="2.8" opacity="0.9"/>';
      }
      g += '<path d="M-70 38 L70 38" stroke-width="2.4" opacity="0.6"/><line x1="-90" y1="62" x2="90" y2="62" stroke-width="2" opacity="0.4"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'sunflower') {    /* 乐观：向阳而开 */
      for (i = 0; i < 12; i++) {
        a = i * 30 * Math.PI / 180;
        g += '<path d="M' + (Math.cos(a) * 30).toFixed(1) + ' ' + (Math.sin(a) * 30).toFixed(1) +
             ' L' + (Math.cos(a - 0.18) * 70).toFixed(1) + ' ' + (Math.sin(a - 0.18) * 70).toFixed(1) +
             ' Q ' + (Math.cos(a) * 84).toFixed(1) + ' ' + (Math.sin(a) * 84).toFixed(1) + ' ' +
             (Math.cos(a + 0.18) * 70).toFixed(1) + ' ' + (Math.sin(a + 0.18) * 70).toFixed(1) + ' Z" stroke-width="1.5" opacity="0.7"/>';
      }
      g += '<circle r="30" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<circle r="16" stroke-width="1" opacity="0.4"/>' +
           '<line x1="0" y1="84" x2="0" y2="118" stroke-width="2.4" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + (CY - 16) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'grapes') {       /* 享乐：酒与丰饶 */
      g += '<path d="M0 -80 C 12 -90 26 -86 34 -74" stroke-width="2" opacity="0.7"/>' +
           '<path d="M2 -74 C 26 -78 38 -62 46 -54" stroke-width="1.6" opacity="0.55"/>' +
           '<path d="M-2 -74 C -24 -78 -34 -62 -44 -54" stroke-width="1.6" opacity="0.55"/>';
      var gp = [[-30,-48],[0,-48],[30,-48],[-15,-24],[15,-24],[-30,0],[0,0],[30,0],[-15,24],[15,24],[0,48]];
      for (i = 0; i < gp.length; i++) g += '<circle cx="' + gp[i][0] + '" cy="' + gp[i][1] + '" r="14" stroke-width="1.8" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'clasp') {        /* 共产主义：众人围拢一颗星（团结） */
      g += '<path d="M0 -34 L9 -11 L34 -11 L14 4 L21 28 L0 14 L-21 28 L-14 4 L-34 -11 L-9 -11 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.28"/>' +
           '<circle r="66" stroke-width="1.4" opacity="0.3" stroke-dasharray="2 6"/>';
      for (i = 0; i < 8; i++) {
        a = i * 45 * Math.PI / 180;
        g += '<g transform="translate(' + (Math.cos(a) * 78).toFixed(1) + ',' + (Math.sin(a) * 78).toFixed(1) + ') rotate(' + (i * 45 + 90) + ')">' +
             '<circle cy="-4" r="6.5" stroke-width="2.4" opacity="0.95" fill="' + col + '" fill-opacity="0.35"/>' +
             '<path d="M-13 14 Q-13 3 0 3 Q13 3 13 14 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.15"/></g>';
      }
      return '<g transform="translate(' + C + ',' + (CY + 0) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'rose') {        /* 社会民主主义：玫瑰 */
      g += '<circle r="16" stroke-width="2" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>' +
           '<path d="M-24 -8 Q-26 -30 0 -32 Q26 -30 24 -8 Q22 16 0 18 Q-22 16 -24 -8 Z" stroke-width="2" opacity="0.8"/>' +
           '<path d="M-12 -6 Q-12 -20 0 -20 Q12 -20 12 -6 Q12 8 0 8 Q-12 8 -12 -6 Z" stroke-width="1.5" opacity="0.6"/>' +
           '<line x1="0" y1="30" x2="0" y2="86" stroke-width="2.4" opacity="0.8"/>' +
           '<path d="M0 50 Q-24 44 -28 62 Q-8 68 0 56 Z" stroke-width="1.6" opacity="0.7"/>' +
           '<path d="M0 64 Q22 60 26 76 Q8 80 0 70 Z" stroke-width="1.6" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + (CY - 12) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'fist') {         /* 民主社会主义：高举的拳头 */
      g += '<path d="M-30 -14 Q-30 -36 -6 -38 L22 -38 Q42 -38 42 -16 L42 22 Q42 44 18 44 L-12 44 Q-30 44 -30 22 Z" stroke-width="2.8" opacity="0.92" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-10" y1="-38" x2="-10" y2="-10" stroke-width="1.8" opacity="0.5"/>' +
           '<line x1="7" y1="-38" x2="7" y2="-10" stroke-width="1.8" opacity="0.5"/>' +
           '<line x1="24" y1="-38" x2="24" y2="-10" stroke-width="1.8" opacity="0.5"/>' +
           '<path d="M-30 2 Q-48 2 -48 -18 Q-48 -30 -34 -30 L-30 -24" stroke-width="2.6" opacity="0.85"/>' +
           '<line x1="-24" y1="44" x2="30" y2="44" stroke-width="2.4" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'syndical') {     /* 安那其工团主义：黑红分裂旗 + 齿轮（工团直接行动） */
      g += '<line x1="-62" y1="-98" x2="-62" y2="90" stroke-width="4" opacity="0.9"/>' +
           '<circle cx="-62" cy="-104" r="5" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<path d="M-62 -86 Q-22 -102 18 -86 T76 -86 L-62 -8 Z" stroke-width="2.6" opacity="0.95" fill="' + col + '" fill-opacity="0.5"/>' +
           '<path d="M76 -86 L76 -8 Q36 8 -2 -8 T-62 -8 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.05"/>' +
           '<circle cx="8" cy="52" r="17" stroke-width="3.4" opacity="0.9"/><circle cx="8" cy="52" r="6" stroke-width="2.4" opacity="0.8"/>';
      for (i = 0; i < 8; i++) { a = i * 45 * Math.PI / 180; g += '<line x1="' + (8 + Math.cos(a) * 19).toFixed(1) + '" y1="' + (52 + Math.sin(a) * 19).toFixed(1) + '" x2="' + (8 + Math.cos(a) * 28).toFixed(1) + '" y2="' + (52 + Math.sin(a) * 28).toFixed(1) + '" stroke-width="8" opacity="0.85" stroke-linecap="butt"/>'; }
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'handaxe') {      /* 原始主义：打制石手斧 */
      g += '<path d="M0 -80 Q34 -50 30 6 Q26 60 0 84 Q-26 60 -30 6 Q-34 -50 0 -80 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M0 -80 L0 84" stroke-width="1.4" opacity="0.4"/>' +
           '<path d="M-24 -30 L0 -20 L24 -30 M-26 4 L0 14 L26 4 M-20 42 L0 50 L20 42" stroke-width="1.4" opacity="0.45" fill="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'taiji') {        /* 安那其道家主义：太极 */
      var R = 62;
      g += '<circle r="' + R + '" stroke-width="2.6" opacity="0.9"/>' +
           '<path d="M0 ' + (-R) + ' A ' + R + ' ' + R + ' 0 0 1 0 ' + R + ' A ' + (R / 2) + ' ' + (R / 2) + ' 0 0 1 0 0 A ' + (R / 2) + ' ' + (R / 2) + ' 0 0 0 0 ' + (-R) + ' Z" stroke-width="2" opacity="0.8" fill="' + col + '" fill-opacity="0.14"/>' +
           '<circle cy="' + (-R / 2) + '" r="' + (R / 8) + '" stroke-width="1.6" opacity="0.85"/>' +
           '<circle cy="' + (R / 2) + '" r="' + (R / 8) + '" stroke-width="1.6" opacity="0.85" fill="' + col + '" fill-opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'circleA') {      /* 安那其资本主义：圈A + 竖杠（$）+ 币缘齿纹 */
      for (i = 0; i < 40; i++) { a = i * 9 * Math.PI / 180; g += '<line x1="' + (Math.cos(a) * 78).toFixed(1) + '" y1="' + (Math.sin(a) * 78).toFixed(1) + '" x2="' + (Math.cos(a) * 86).toFixed(1) + '" y2="' + (Math.sin(a) * 86).toFixed(1) + '" stroke-width="2" opacity="0.5" stroke-linecap="butt"/>'; }
      g += '<circle r="70" stroke-width="4.4" opacity="0.95" fill="' + col + '" fill-opacity="0.07"/>' +
           '<path d="M-44 68 L0 -50 L44 68" stroke-width="6" opacity="0.95"/>' +
           '<line x1="-68" y1="18" x2="68" y2="18" stroke-width="6" opacity="0.95"/>' +
           '<line x1="0" y1="-104" x2="0" y2="104" stroke-width="3" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'progress') {   /* 进步主义：上升折线箭头 */
      g += '<line x1="-72" y1="70" x2="72" y2="70" stroke-width="2" opacity="0.5"/>' +
           '<line x1="-72" y1="70" x2="-72" y2="-70" stroke-width="2" opacity="0.5"/>' +
           '<path d="M-70 58 L-30 8 L0 32 L40 -34" stroke-width="3" opacity="0.9" fill="none"/>' +
           '<path d="M40 -34 L14 -34 M40 -34 L40 -8" stroke-width="3" opacity="0.9"/>' +
           '<circle cx="-30" cy="8" r="4" fill="' + col + '" stroke="none" opacity="0.8"/>' +
           '<circle cx="0" cy="32" r="4" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'lens') {       /* 经验主义：放大镜 */
      g += '<circle cx="-14" cy="-14" r="46" stroke-width="3" opacity="0.9"/>' +
           '<circle cx="-14" cy="-14" r="36" stroke-width="1.4" opacity="0.4"/>' +
           '<line x1="20" y1="20" x2="60" y2="60" stroke-width="8" opacity="0.7"/>' +
           '<path d="M-34 -30 Q-24 -44 -6 -40" stroke-width="2" opacity="0.5" fill="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'crownscroll') { /* 君主立宪：王冠加于宪章之上 */
      g += '<path d="M-40 -34 L-40 -66 L-20 -48 L0 -70 L20 -48 L40 -66 L40 -34 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>' +
           '<line x1="-44" y1="-30" x2="44" y2="-30" stroke-width="2.4" opacity="0.7"/>' +
           '<rect x="-46" y="-8" width="92" height="70" rx="4" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.06"/>' +
           '<line x1="-30" y1="12" x2="30" y2="12" stroke-width="1.6" opacity="0.5"/>' +
           '<line x1="-30" y1="26" x2="30" y2="26" stroke-width="1.6" opacity="0.5"/>' +
           '<line x1="-30" y1="40" x2="14" y2="40" stroke-width="1.6" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'scepter') {    /* 开明君主：权杖（哲学王） */
      g += '<line x1="0" y1="70" x2="0" y2="-30" stroke-width="4" opacity="0.8"/>' +
           '<circle cx="0" cy="-48" r="18" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M0 -80 L7 -60 L-7 -60 Z" fill="' + col + '" stroke="none" opacity="0.85"/>' +
           '<path d="M-18 -48 L18 -48 M0 -66 L0 -30" stroke-width="1.4" opacity="0.4"/>' +
           '<path d="M-14 34 L14 34 M-12 48 L12 48" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'polyhedron') { /* 本质主义：几何共相 */
      g += '<ellipse rx="84" ry="30" stroke-width="1.4" opacity="0.4" transform="rotate(-24)"/>' +
           '<path d="M0 -50 L44 -22 L44 26 L0 54 L-44 26 L-44 -22 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/>' +
           '<path d="M0 -50 L0 54 M-44 -22 L44 26 M44 -22 L-44 26" stroke-width="1.2" opacity="0.45"/>' +
           '<circle r="6" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'chip') {       /* 技术官僚：芯片（专家决策） */
      g += '<rect x="-46" y="-46" width="92" height="92" rx="8" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.06"/>' +
           '<rect x="-24" y="-24" width="48" height="48" rx="3" stroke-width="1.6" opacity="0.6"/>' +
           '<circle r="7" fill="' + col + '" stroke="none" opacity="0.7"/>';
      for (i = 0; i < 4; i++) {
        var off = -27 + i * 18;
        g += '<line x1="' + off + '" y1="-46" x2="' + off + '" y2="-62" stroke-width="2.2" opacity="0.6"/>' +
             '<line x1="' + off + '" y1="46" x2="' + off + '" y2="62" stroke-width="2.2" opacity="0.6"/>' +
             '<line x1="-46" y1="' + off + '" x2="-62" y2="' + off + '" stroke-width="2.2" opacity="0.6"/>' +
             '<line x1="46" y1="' + off + '" x2="62" y2="' + off + '" stroke-width="2.2" opacity="0.6"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'chainedbook') { /* 教条主义：被锁链束缚的经书 */
      g += '<rect x="-44" y="-62" width="88" height="124" rx="6" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/>' +
           '<line x1="-30" y1="-62" x2="-30" y2="62" stroke-width="1.6" opacity="0.5"/>' +
           '<path d="M-44 -20 L44 -20 M-44 20 L44 20" stroke-width="2.4" opacity="0.6"/>' +
           '<circle cx="0" cy="0" r="12" stroke-width="2.4" opacity="0.9"/>' +
           '<path d="M-7 -12 Q-7 -26 0 -26 Q7 -26 7 -12" stroke-width="2.4" opacity="0.8"/>' +
           '<circle cx="0" cy="0" r="3" fill="' + col + '" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'sparkle') {     /* 理想主义：引路星光 */
      g += '<path d="M0 -78 L13 -13 L78 0 L13 13 L0 78 L-13 13 L-78 0 L-13 -13 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>' +
           '<path d="M40 -44 l5 -14 l5 14 l14 5 l-14 5 l-5 14 l-5 -14 l-14 -5 Z" stroke-width="1.6" opacity="0.7" fill="' + col + '" fill-opacity="0.1"/>' +
           '<circle cx="-46" cy="44" r="4" fill="' + col + '" stroke="none" opacity="0.7"/>' +
           '<circle cx="52" cy="40" r="3" fill="' + col + '" stroke="none" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'givingheart') { /* 利他主义：捧出的心 */
      g += '<path d="M0 60 C-52 20 -54 -30 -22 -34 C-8 -36 0 -24 0 -24 C0 -24 8 -36 22 -34 C54 -30 52 20 0 60 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>' +
           '<line x1="0" y1="-56" x2="0" y2="-78" stroke-width="2" opacity="0.6"/>' +
           '<line x1="-26" y1="-48" x2="-38" y2="-66" stroke-width="2" opacity="0.5"/>' +
           '<line x1="26" y1="-48" x2="38" y2="-66" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'turnstile') {   /* 逻辑实证主义：可证实（⊢） */
      g += '<line x1="-40" y1="-64" x2="-40" y2="64" stroke-width="3" opacity="0.85"/>' +
           '<line x1="-40" y1="0" x2="20" y2="0" stroke-width="3" opacity="0.85"/>' +
           '<path d="M20 0 L4 -14 M20 0 L4 14" stroke-width="3" opacity="0.85" stroke-linecap="round"/>' +
           '<path d="M34 40 L48 56 L74 22" stroke-width="4" opacity="0.9" stroke-linecap="round" stroke-linejoin="round"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'geoscale') {    /* 乔治主义：土地与价值的天平 */
      g += '<circle cx="0" cy="-64" r="5" fill="' + col + '" stroke="none" opacity="0.8"/>' +
           '<line x1="0" y1="-60" x2="0" y2="-40" stroke-width="2.4" opacity="0.7"/>' +
           '<line x1="-50" y1="-40" x2="50" y2="-40" stroke-width="2.6" opacity="0.85"/>' +
           '<line x1="-50" y1="-40" x2="-50" y2="-14" stroke-width="1.6" opacity="0.6"/>' +
           '<rect x="-68" y="-14" width="36" height="30" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="50" y1="-40" x2="50" y2="-14" stroke-width="1.6" opacity="0.6"/>' +
           '<circle cx="50" cy="4" r="18" stroke-width="2.2" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'earthcenter') { /* 人类中心主义：人居天地之中 */
      g += '<circle r="46" stroke-width="2.6" opacity="0.9"/>' +
           '<ellipse rx="46" ry="18" stroke-width="1.4" opacity="0.5"/>' +
           '<ellipse rx="18" ry="46" stroke-width="1.4" opacity="0.5"/>' +
           '<ellipse rx="84" ry="30" stroke-width="1.4" opacity="0.4" transform="rotate(-24)"/>' +
           '<circle r="7" fill="' + col + '" stroke="none" opacity="0.9"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'starwall') {    /* 斯大林主义：星与城垣 */
      g += '<path d="M0 -78 L10 -52 L38 -52 L16 -34 L24 -8 L0 -24 L-24 -8 L-16 -34 L-38 -52 L-10 -52 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<path d="M-72 30 L-72 6 L-54 6 L-54 30 L-36 30 L-36 6 L-18 6 L-18 30 L0 30 L0 6 L18 6 L18 30 L36 30 L36 6 L54 6 L54 30 L72 30 L72 66 L-72 66 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.06"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'bridge') {      /* 实用主义：灯泡里的对勾（有用即真理） */
      g += '<circle cy="-22" r="40" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M-20 12 L-16 34 L16 34 L20 12 M-14 44 L14 44 M-9 54 L9 54" stroke-width="3" opacity="0.9"/>' +
           '<path d="M-17 -22 L-4 -9 L19 -38" stroke-width="5" opacity="0.98"/>' +
           '<path d="M-60 -22 L-72 -22 M60 -22 L72 -22 M-46 -58 L-56 -66 M46 -58 L56 -66 M0 -72 L0 -84" stroke-width="2.2" opacity="0.55"/>';
      return '<g transform="translate(' + C + ',' + (CY + 12) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'crescent') {    /* 心灵主义：新月与灵光 */
      g += '<path d="M20 -60 A60 60 0 1 0 20 60 A46 46 0 1 1 20 -60 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>' +
           '<circle cx="-40" cy="-4" r="9" stroke-width="1.8" opacity="0.7"/>' +
           '<path d="M-40 -22 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z" fill="' + col + '" stroke="none" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'glasslow') {    /* 悲观主义：半空之杯 */
      g += '<path d="M-34 -60 L-24 66 L24 66 L34 -60 Z" stroke-width="2.6" opacity="0.9" fill="none"/>' +
           '<path d="M-29 24 L29 24 L25 64 L-25 64 Z" fill="' + col + '" fill-opacity="0.14" stroke="none"/>' +
           '<line x1="-29" y1="24" x2="29" y2="24" stroke-width="1.6" opacity="0.6"/>' +
           '<line x1="-36" y1="-60" x2="36" y2="-60" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'duality') {     /* 二元论：两分之圆 */
      g += '<circle r="62" stroke-width="2.6" opacity="0.9"/>' +
           '<path d="M0 -62 A62 62 0 0 1 0 62 Z" fill="' + col + '" fill-opacity="0.5" stroke="none"/>' +
           '<line x1="0" y1="-62" x2="0" y2="62" stroke-width="2" opacity="0.8"/>' +
           '<circle cx="0" cy="-30" r="7" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<circle cx="0" cy="30" r="7" stroke-width="1.8" opacity="0.9" fill="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'sisyphus') {    /* 荒诞主义：西西弗斯与他的巨石 */
      g += '<path d="M-86 62 L84 -28" stroke-width="3.2" opacity="0.95"/>' +
           '<path d="M-60 76 L-40 66 M-30 92 L-6 80 M-8 70 L10 60 M26 84 L50 72 M40 48 L58 38" stroke-width="1.4" opacity="0.35"/>' +
           '<circle cx="-2" cy="-10" r="30" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.14"/>' +
           '<path d="M-20 -20 L-6 -14 L2 -26 M-12 4 L4 0 L12 12" stroke-width="1.4" opacity="0.45"/>' +
           '<path d="M-24 -52 A 40 40 0 0 1 28 -48" stroke-width="2" opacity="0.6"/><path d="M28 -48 L16 -48 M28 -48 L26 -37" stroke-width="2" opacity="0.6"/>' +
           '<circle cx="84" cy="-28" r="4" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'lantern') {     /* 犬儒主义：第欧根尼的灯笼 */
      g += '<path d="M0 -72 q14 0 14 12" stroke-width="2" opacity="0.7" fill="none"/>' +
           '<line x1="-26" y1="-52" x2="26" y2="-52" stroke-width="2.6" opacity="0.85"/>' +
           '<path d="M-24 -52 L-30 40 L30 40 L24 -52 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.06"/>' +
           '<line x1="-27" y1="-16" x2="27" y2="-16" stroke-width="1.4" opacity="0.5"/>' +
           '<line x1="-28" y1="16" x2="28" y2="16" stroke-width="1.4" opacity="0.5"/>' +
           '<circle cx="0" cy="6" r="8" fill="' + col + '" stroke="none" opacity="0.7"/>' +
           '<line x1="-32" y1="40" x2="32" y2="40" stroke-width="2.6" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'helix') {       /* 社会达尔文主义：DNA 双螺旋 */
      var h1 = '', h2 = '';
      for (var y = -88; y <= 88; y += 4) {
        var xa = Math.sin(y * Math.PI / 44) * 28;
        h1 += (y === -88 ? 'M' : 'L') + xa.toFixed(1) + ' ' + y;
        h2 += (y === -88 ? 'M' : 'L') + (-xa).toFixed(1) + ' ' + y;
      }
      g += '<path d="' + h1 + '" stroke-width="3.2" opacity="0.95"/><path d="' + h2 + '" stroke-width="3.2" opacity="0.6"/>';
      for (var y2 = -77; y2 <= 77; y2 += 11) {
        var xr = Math.sin(y2 * Math.PI / 44) * 28;
        if (Math.abs(xr) > 8) g += '<line x1="' + xr.toFixed(1) + '" y1="' + y2 + '" x2="' + (-xr).toFixed(1) + '" y2="' + y2 + '" stroke-width="2" opacity="' + (0.25 + Math.abs(xr) / 28 * 0.5).toFixed(2) + '"/>';
      }
      return '<g transform="translate(' + C + ',' + (CY + 0) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'ecocycle') {    /* 生态中心主义：生态循环 */
      g += '<path d="M0 -60 A60 60 0 1 1 -42 -42" stroke-width="2.6" opacity="0.85" fill="none"/>' +
           '<path d="M-42 -42 l-2 -14 M-42 -42 l14 -2" stroke-width="2.6" opacity="0.85" stroke-linecap="round"/>' +
           '<path d="M0 60 A60 60 0 1 1 42 42" stroke-width="2.6" opacity="0.85" fill="none"/>' +
           '<path d="M42 42 l2 14 M42 42 l-14 2" stroke-width="2.6" opacity="0.85" stroke-linecap="round"/>' +
           '<path d="M0 -18 C16 -6 16 14 0 26 C-16 14 -16 -6 0 -18 Z" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<line x1="0" y1="-10" x2="0" y2="24" stroke-width="1.4" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'swordstar') {   /* 英雄主义：荣耀之剑 */
      g += '<line x1="0" y1="-84" x2="0" y2="46" stroke-width="3.4" opacity="0.9"/>' +
           '<path d="M0 -84 L7 -68 L-7 -68 Z" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<line x1="-26" y1="46" x2="26" y2="46" stroke-width="3.4" opacity="0.9"/>' +
           '<line x1="0" y1="46" x2="0" y2="72" stroke-width="3.4" opacity="0.9"/>' +
           '<circle cx="0" cy="76" r="5" fill="' + col + '" stroke="none"/>' +
           '<path d="M22 -50 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'fan') {         /* 折衷主义：合众之扇 */
      g += '<path d="M0 70 L-70 -20 A88 88 0 0 1 70 -20 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.06"/>';
      for (i = 0; i < 7; i++) {
        a = (-60 + i * 20) * Math.PI / 180;
        g += '<line x1="0" y1="70" x2="' + (Math.sin(a) * 84).toFixed(1) + '" y2="' + (70 - Math.cos(a) * 84).toFixed(1) + '" stroke-width="1.4" opacity="0.5"/>';
      }
      g += '<circle cx="0" cy="70" r="4" fill="' + col + '" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + (CY - 6) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'peony') {       /* 中国特色社会主义：牡丹 */
      for (i = 0; i < 8; i++) {
        a = i * 45 * Math.PI / 180;
        var px = (Math.cos(a) * 34).toFixed(1), py = (Math.sin(a) * 34).toFixed(1);
        g += '<ellipse cx="' + px + '" cy="' + py + '" rx="24" ry="15" transform="rotate(' + (i * 45) + ' ' + px + ' ' + py + ')" stroke-width="1.6" opacity="0.6" fill="none"/>';
      }
      g += '<circle r="26" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<circle r="12" stroke-width="1.6" opacity="0.7"/>' +
           '<circle r="4" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'sprig') {       /* 自然主义：植物标本 */
      g += '<path d="M0 82 C 6 30 -6 -10 0 -78" stroke-width="2.4" opacity="0.85" fill="none"/>' +
           '<path d="M0 30 C-30 22 -34 0 -8 -4 C-2 14 0 22 0 30 Z" stroke-width="1.8" opacity="0.7" fill="' + col + '" fill-opacity="0.12"/>' +
           '<path d="M0 0 C30 -8 34 -30 8 -34 C2 -16 0 -8 0 0 Z" stroke-width="1.8" opacity="0.7" fill="' + col + '" fill-opacity="0.12"/>' +
           '<circle cx="0" cy="-70" r="7" stroke-width="1.8" opacity="0.8"/>' +
           '<circle cx="-14" cy="-52" r="4" fill="' + col + '" stroke="none" opacity="0.7"/>' +
           '<circle cx="14" cy="-58" r="4" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'feather') {     /* 唯美主义：孔雀翎 */
      var px = function (t) { return [(1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * -18 + t * t * 16, (1 - t) * (1 - t) * 96 + 2 * (1 - t) * t * 30 + t * t * -30]; };
      g += '<path d="M0 96 Q-18 30 16 -30" stroke-width="2.6" opacity="0.95"/>';
      for (var t = 0.1; t <= 0.96; t += 0.045) {
        var P = px(t), Q = px(t + 0.01), tx = Q[0] - P[0], ty = Q[1] - P[1], tl = Math.sqrt(tx * tx + ty * ty);
        tx /= tl; ty /= tl;
        var Ln = 8 + 30 * Math.sin(Math.PI * Math.min(1, t * 1.05)) , nx = -ty, ny = tx;
        g += '<path d="M' + P[0].toFixed(1) + ' ' + P[1].toFixed(1) + ' Q' + (P[0] + nx * Ln * 0.6 - tx * Ln * 0.2).toFixed(1) + ' ' + (P[1] + ny * Ln * 0.6 - ty * Ln * 0.2).toFixed(1) + ' ' + (P[0] + nx * Ln - tx * Ln * 0.7).toFixed(1) + ' ' + (P[1] + ny * Ln - ty * Ln * 0.7).toFixed(1) + '" stroke-width="1.3" opacity="0.5"/>' +
             '<path d="M' + P[0].toFixed(1) + ' ' + P[1].toFixed(1) + ' Q' + (P[0] - nx * Ln * 0.6 - tx * Ln * 0.2).toFixed(1) + ' ' + (P[1] - ny * Ln * 0.6 - ty * Ln * 0.2).toFixed(1) + ' ' + (P[0] - nx * Ln + 0 - tx * Ln * 0.7).toFixed(1) + ' ' + (P[1] - ny * Ln - ty * Ln * 0.7).toFixed(1) + '" stroke-width="1.3" opacity="0.5"/>';
      }
      g += '<g transform="translate(18 -50) rotate(14)"><ellipse rx="22" ry="32" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/><ellipse rx="14" ry="21" stroke-width="2" opacity="0.7"/><ellipse rx="7" ry="11" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="0.4"/></g>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'plumb') {       /* 现实主义：铅垂线 */
      g += '<line x1="0" y1="-84" x2="0" y2="44" stroke-width="2" opacity="0.8" stroke-dasharray="2 7"/>' +
           '<path d="M0 44 L-16 66 Q0 88 16 66 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<circle cx="0" cy="-84" r="5" fill="' + col + '" stroke="none" opacity="0.8"/>' +
           '<line x1="-40" y1="84" x2="40" y2="84" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY - 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'mondrian') {    /* 形式主义：新造型网格 */
      g += '<rect x="-72" y="-72" width="144" height="144" stroke-width="3" opacity="0.9"/>' +
           '<line x1="20" y1="-72" x2="20" y2="72" stroke-width="3" opacity="0.9"/>' +
           '<line x1="-72" y1="16" x2="20" y2="16" stroke-width="3" opacity="0.9"/>' +
           '<line x1="-24" y1="16" x2="-24" y2="72" stroke-width="3" opacity="0.9"/>' +
           '<rect x="20" y="-72" width="52" height="40" fill="' + col + '" fill-opacity="0.5" stroke="none"/>' +
           '<rect x="-72" y="-72" width="30" height="30" fill="' + col + '" fill-opacity="0.16" stroke="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'flagA') {       /* 安那其主义：迎风黑旗上的圈A */
      g += '<path d="M-60 -78 Q-14 -98 30 -78 T84 -80 L64 -34 L84 8 Q36 28 -10 8 T-60 10 Z" stroke-width="2" opacity="0.28" transform="translate(7 7)" fill="' + col + '" fill-opacity="0.08"/>' +
           '<line x1="-68" y1="-100" x2="-68" y2="96" stroke-width="4.4" opacity="0.9"/>' +
           '<circle cx="-68" cy="-106" r="5" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<path d="M-68 -86 Q-22 -106 22 -86 T76 -88 L56 -42 L76 0 Q28 20 -18 0 T-68 2 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
           '<circle cx="2" cy="-44" r="29" stroke-width="3.6" opacity="0.95"/>' +
           '<path d="M-14 -20 L2 -66 L18 -20" stroke-width="4.4" opacity="0.95"/>' +
           '<line x1="-30" y1="-34" x2="34" y2="-34" stroke-width="4.4" opacity="0.95"/>' +
           '<circle cx="-34" cy="60" r="2.6" fill="' + col + '" stroke="none" opacity="0.5"/><circle cx="-10" cy="74" r="1.8" fill="' + col + '" stroke="none" opacity="0.4"/><circle cx="26" cy="64" r="3" fill="' + col + '" stroke="none" opacity="0.45"/><circle cx="50" cy="78" r="1.6" fill="' + col + '" stroke="none" opacity="0.35"/>';
      return '<g transform="translate(' + C + ',' + (CY + 2) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'wrench') {      /* 安那其共产主义：扳手（工人自治）压在圈A之上 */
      g += '<circle r="64" stroke-width="2.4" opacity="0.32" stroke-dasharray="3 7"/>' +
           '<g transform="rotate(45)">' +
             '<path d="M-9 -60.4 L-9 -44 A9 9 0 0 0 9 -44 L9 -60.4 A26 26 0 1 1 -9 -60.4 Z" stroke-width="4" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
             '<path d="M-8 -11.3 L-8 59.3 M8 -11.3 L8 59.3" stroke-width="4" opacity="0.95"/>' +
             '<circle cy="74" r="15" stroke-width="4" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/><circle cy="74" r="5.5" stroke-width="2.4" opacity="0.8"/>' +
           '</g>';
      return '<g transform="translate(' + (C + 9.5) + ',' + (CY - 9.5) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'brokencrown') { /* 安那其汉族主义：崩裂之冠（无君） */
      g += '<path d="M-52 40 L-52 -20 L-26 4 L0 -28 L26 4 L52 -20 L52 40 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-52" y1="48" x2="52" y2="48" stroke-width="2.6" opacity="0.8"/>' +
           '<path d="M0 -28 L-6 6 L6 22 L-2 48" stroke-width="2.4" opacity="0.9" fill="none"/>' +
           '<line x1="-30" y1="-24" x2="-30" y2="-40" stroke-width="2" opacity="0.6"/>' +
           '<line x1="30" y1="-24" x2="30" y2="-40" stroke-width="2" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'eagle') {       /* 法西斯主义：鹰徽 */
      g += '<path d="M0 -10 L-70 -40 L-40 -14 L-72 -4 L-30 8 L0 4 Z" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M0 -10 L70 -40 L40 -14 L72 -4 L30 8 L0 4 Z" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M0 -10 L-8 24 L0 40 L8 24 Z" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="0.15"/>' +
           '<circle cx="0" cy="-16" r="6" fill="' + col + '" stroke="none" opacity="0.9"/>' +
           '<path d="M0 -22 L10 -18 L0 -14" fill="' + col + '" stroke="none" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + (CY - 6) + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'imperialorb') { /* 帝国主义：君权宝球 */
      g += '<circle cy="18" r="46" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/>' +
           '<ellipse cy="18" rx="46" ry="16" stroke-width="1.4" opacity="0.5"/>' +
           '<line x1="0" y1="-28" x2="0" y2="64" stroke-width="1.4" opacity="0.5"/>' +
           '<line x1="-46" y1="18" x2="46" y2="18" stroke-width="1.4" opacity="0.4"/>' +
           '<line x1="0" y1="-30" x2="0" y2="-58" stroke-width="3" opacity="0.9"/>' +
           '<line x1="-14" y1="-46" x2="14" y2="-46" stroke-width="3" opacity="0.9"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'abacus') {      /* 功利主义：幸福算盘 */
      g += '<rect x="-66" y="-52" width="132" height="104" rx="6" stroke-width="2.6" opacity="0.9"/>' +
           '<line x1="-66" y1="-16" x2="66" y2="-16" stroke-width="2" opacity="0.6"/>' +
           '<line x1="-66" y1="20" x2="66" y2="20" stroke-width="2" opacity="0.6"/>';
      for (i = 0; i < 4; i++) {
        var bx = -42 + i * 28;
        g += '<line x1="' + bx + '" y1="-52" x2="' + bx + '" y2="52" stroke-width="1.6" opacity="0.5"/>' +
             '<circle cx="' + bx + '" cy="-34" r="7" fill="' + col + '" stroke="none" opacity="0.8"/>' +
             '<circle cx="' + bx + '" cy="4" r="7" fill="' + col + '" stroke="none" opacity="0.8"/>' +
             '<circle cx="' + bx + '" cy="38" r="7" stroke-width="1.6" opacity="0.6"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'shieldlock') {  /* 最小政府主义：守夜之盾，盾上只有一道短杠（职责极简） */
      g += '<path d="M0 -84 L60 -62 L60 -6 C60 40 32 66 0 86 C-32 66 -60 40 -60 -6 L-60 -62 Z" stroke-width="3.2" opacity="0.95" fill="' + col + '" fill-opacity="0.09"/>' +
           '<path d="M0 -66 L44 -50 L44 -6 C44 30 24 50 0 66 C-24 50 -44 30 -44 -6 L-44 -50 Z" stroke-width="1.4" opacity="0.4" stroke-dasharray="3 5"/>' +
           '<line x1="-20" y1="-2" x2="20" y2="-2" stroke-width="6" opacity="0.95"/>';
      return '<g transform="translate(' + C + ',' + (CY + 0) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'coinstack') {   /* 阿戈拉主义：自由市集的钱 */
      for (i = 0; i < 3; i++) {
        var cy = 30 - i * 22;
        g += '<ellipse cy="' + cy + '" rx="42" ry="15" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.08"/>';
      }
      g += '<ellipse cy="-36" rx="42" ry="15" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<text x="0" y="-30" text-anchor="middle" font-size="20" font-family="serif" font-weight="700" fill="' + col + '" stroke="none" opacity="0.9">A</text>' +
           '<line x1="-42" y1="-36" x2="-42" y2="30" stroke-width="2.2" opacity="0.7"/>' +
           '<line x1="42" y1="-36" x2="42" y2="30" stroke-width="2.2" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'voidring') {    /* 虚无主义：残缺之环 */
      g += '<path d="M0 -66 A66 66 0 1 1 -47 -47" stroke-width="3" opacity="0.85" fill="none"/>' +
           '<path d="M0 -66 A66 66 0 0 0 -47 -47" stroke-width="1.4" opacity="0.3" stroke-dasharray="4 9" fill="none"/>' +
           '<circle r="9" fill="' + col + '" stroke="none" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'torch') {       /* 自由意志主义：火炬 */
      g += '<line x1="0" y1="78" x2="0" y2="6" stroke-width="6" opacity="0.7" stroke-linecap="round"/>' +
           '<path d="M0 -66 C22 -44 16 -18 0 -8 C-16 -18 -22 -44 0 -66 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<path d="M0 -46 C10 -34 7 -20 0 -14 C-7 -20 -10 -34 0 -46 Z" fill="' + col + '" stroke="none" opacity="0.4"/>' +
           '<line x1="-16" y1="10" x2="16" y2="10" stroke-width="3" opacity="0.7"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'dove') {        /* 自由主义：展翅高飞的鸟 */
      g += '<path d="M-4 -10 Q-30 -62 -92 -58 Q-60 -36 -52 -14 Q-72 -26 -96 -22 Q-56 6 -4 12 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
           '<path d="M4 -10 Q30 -62 92 -58 Q60 -36 52 -14 Q72 -26 96 -22 Q56 6 4 12 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
           '<path d="M0 -26 Q-10 -8 -6 20 L0 34 L6 20 Q10 -8 0 -26 Z" stroke-width="3" opacity="0.98" fill="' + col + '" fill-opacity="0.3"/>' +
           '<circle cy="-34" r="8" stroke-width="3" opacity="0.98" fill="' + col + '" fill-opacity="0.3"/>' +
           '<path d="M-5 34 L-16 70 M0 34 L0 76 M5 34 L16 70" stroke-width="2.6" opacity="0.8"/>' +
           '<path d="M-64 52 L-84 62 M64 52 L84 62 M-40 74 L-52 90 M40 74 L52 90" stroke-width="1.6" opacity="0.35"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'transcend') {   /* 超人类主义：破环向上 */
      g += '<circle r="52" stroke-width="2.6" opacity="0.85"/>' +
           '<line x1="0" y1="60" x2="0" y2="-70" stroke-width="3" opacity="0.9"/>' +
           '<path d="M0 -70 L-16 -48 M0 -70 L16 -48" stroke-width="3" opacity="0.9" stroke-linecap="round"/>' +
           '<path d="M-40 24 A52 52 0 0 0 40 24" stroke-width="1.4" opacity="0.4" fill="none"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'unitnode') {    /* 方法论个人主义：以个人为单位 */
      g += '<circle r="20" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.5"/>';
      var angs = [-60, 60, 180, 0];
      for (i = 0; i < 4; i++) { a = angs[i] * Math.PI / 180; g += '<circle cx="' + (Math.cos(a) * 58).toFixed(1) + '" cy="' + (Math.sin(a) * 58).toFixed(1) + '" r="10" stroke-width="1.6" opacity="0.5"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'quill') {       /* 古典自由主义：羽毛笔 */
      g += '<path d="M40 -70 C10 -50 -18 -18 -34 26 C-6 20 22 -8 40 -70 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M34 -60 L-30 22" stroke-width="1.4" opacity="0.5"/>' +
           '<line x1="-34" y1="26" x2="-48" y2="52" stroke-width="3" opacity="0.85" stroke-linecap="round"/>' +
           '<line x1="-58" y1="66" x2="30" y2="66" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY - 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'gearcoin') {    /* 国家资本主义：齿轮与钱 */
      g += '<circle cx="-22" cy="14" r="34" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/>' +
           '<rect x="-34" y="2" width="24" height="24" rx="2" stroke-width="1.6" opacity="0.6"/>' +
           '<circle cx="34" cy="-30" r="20" stroke-width="2.4" opacity="0.9"/>' +
           '<circle cx="34" cy="-30" r="8" stroke-width="1.6" opacity="0.6"/>';
      for (i = 0; i < 8; i++) { a = i * 45 * Math.PI / 180; g += '<line x1="' + (34 + Math.cos(a) * 20).toFixed(1) + '" y1="' + (-30 + Math.sin(a) * 20).toFixed(1) + '" x2="' + (34 + Math.cos(a) * 28).toFixed(1) + '" y2="' + (-30 + Math.sin(a) * 28).toFixed(1) + '" stroke-width="3" opacity="0.8"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'padlock') {     /* 加密无政府主义：挂锁 */
      g += '<rect x="-40" y="-12" width="80" height="74" rx="10" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M-24 -12 L-24 -40 Q-24 -62 0 -62 Q24 -62 24 -40 L24 -12" stroke-width="3" opacity="0.85"/>' +
           '<circle cy="18" r="9" stroke-width="2.4" opacity="0.9"/>' +
           '<line x1="0" y1="24" x2="0" y2="44" stroke-width="3" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'ffwd') {        /* 加速主义：快进 */
      g += '<path d="M-64 -44 L-8 0 L-64 44 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<path d="M-8 -44 L48 0 L-8 44 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.14"/>' +
           '<line x1="-72" y1="-64" x2="-24" y2="-64" stroke-width="2" opacity="0.4"/>' +
           '<line x1="-72" y1="64" x2="-24" y2="64" stroke-width="2" opacity="0.4"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'helmet') {      /* 军国主义：军盔 */
      g += '<path d="M-52 20 A52 52 0 0 1 52 20 Z" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<line x1="-60" y1="20" x2="60" y2="20" stroke-width="3" opacity="0.85"/>' +
           '<path d="M0 -52 L0 -78 M-8 -66 L8 -66" stroke-width="3" opacity="0.8" stroke-linecap="round"/>' +
           '<path d="M-30 20 L-30 48 M30 20 L30 48" stroke-width="2.4" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'starcoin') {    /* 客观主义：星币 */
      g += '<circle r="58" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/>' +
           '<circle r="48" stroke-width="1.4" opacity="0.4"/>' +
           '<path d="M0 -34 L10 -11 L35 -11 L15 5 L23 30 L0 15 L-23 30 L-15 5 L-35 -11 L-10 -11 Z" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="0.16"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'heartA') {      /* 酷儿安那其主义：心与A，微微倾斜、火花四溅 */
      g += '<g transform="rotate(-7)">' +
             '<path d="M0 62 C-58 22 -60 -34 -26 -40 C-8 -42 0 -26 0 -26 C0 -26 8 -42 26 -40 C60 -34 58 22 0 62 Z" stroke-width="4" opacity="0.95" fill="' + col + '" fill-opacity="0.16"/>' +
             '<path d="M-16 28 L0 -22 L16 28 M-9 12 L9 12" stroke-width="4.6" opacity="0.95"/>' +
           '</g>' +
           '<path d="M62 -62 L66 -50 L78 -46 L66 -42 L62 -30 L58 -42 L46 -46 L58 -50 Z" stroke-width="2" opacity="0.85" fill="' + col + '" fill-opacity="0.35"/>' +
           '<path d="M-66 -44 L-63 -36 L-55 -33 L-63 -30 L-66 -22 L-69 -30 L-77 -33 L-69 -36 Z" stroke-width="1.8" opacity="0.65" fill="' + col + '" fill-opacity="0.25"/>' +
           '<path d="M-54 72 L-48 80 M-30 82 L-26 92" stroke-width="2.4" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY + 2) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'candles') {     /* 新自由主义：K线上行、藩篱拆除 */
      var cd = [[-64, 20, 26, 0], [-32, 2, 30, 1], [0, 8, 22, 0], [32, -22, 36, 1], [64, -50, 40, 1]];
      for (i = 0; i < 5; i++) { var x = cd[i][0], top = cd[i][1], hh = cd[i][2]; g += '<line x1="' + x + '" y1="' + (top - 14) + '" x2="' + x + '" y2="' + (top + hh + 14) + '" stroke-width="2" opacity="0.6"/><rect x="' + (x - 10) + '" y="' + top + '" width="20" height="' + hh + '" stroke-width="2.6" opacity="0.95" fill="' + col + '" fill-opacity="' + (cd[i][3] ? 0.35 : 0.05) + '"/>'; }
      g += '<line x1="-84" y1="72" x2="84" y2="72" stroke-width="2.4" opacity="0.7"/>' +
           '<path d="M-80 62 L86 -74" stroke-width="2.6" opacity="0.6" stroke-dasharray="6 6"/><path d="M86 -74 L64 -72 M86 -74 L78 -53" stroke-width="2.8" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'abscepter') {   /* 绝对主义：权杖与宝球 */
      g += '<line x1="0" y1="70" x2="0" y2="-40" stroke-width="4" opacity="0.85" stroke-linecap="round"/><circle cy="-52" r="12" stroke-width="2.4" opacity="0.9"/><path d="M-12 -66 L-12 -80 M0 -66 L0 -84 M12 -66 L12 -80" stroke-width="2.4" opacity="0.8"/><circle cy="72" r="14" stroke-width="2.4" opacity="0.85"/><path d="M-14 72 L14 72 M0 58 L0 86" stroke-width="1.4" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'qmark') {       /* 怀疑主义：悬置之问 */
      g += '<path d="M-24 -46 C-24 -74 24 -74 22 -46 C20 -26 -2 -24 -2 -2" stroke-width="4" opacity="0.9" stroke-linecap="round"/><circle cy="30" r="6" fill="' + col + '" stroke="none"/><circle r="66" stroke-width="1.4" opacity="0.3" stroke-dasharray="3 9"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'spontnet') {    /* 哈耶克主义：自发秩序网络 */
      var pts = [[-50, -30], [10, -56], [52, -8], [-24, 30], [36, 44], [-4, 4]];
      g += '<path d="M-50 -30 L-4 4 L10 -56 M-4 4 L52 -8 M-4 4 L-24 30 M-4 4 L36 44" stroke-width="1.4" opacity="0.5"/>';
      for (i = 0; i < pts.length; i++) { g += '<circle cx="' + pts[i][0] + '" cy="' + pts[i][1] + '" r="' + (i === 3 ? 9 : 6) + '" stroke-width="2" opacity="0.85" fill="' + col + '" fill-opacity="0.4"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'prism') {       /* 观点主义：棱镜折射（同一束光，不同视角） */
      g += '<path d="M0 -58 L50 30 L-50 30 Z" stroke-width="3" opacity="0.95" fill="' + col + '" fill-opacity="0.12"/>' +
           '<path d="M-96 8 L-25 -14" stroke-width="3" opacity="0.95"/>' +
           '<path d="M-25 -14 L25 -14" stroke-width="1.6" opacity="0.5" stroke-dasharray="3 4"/>' +
           '<path d="M25 -14 L98 -42 M25 -14 L100 -20 M25 -14 L100 2 M25 -14 L96 24" stroke-width="2.6" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'crownslash') {  /* 安那其君主主义：王冠加斜杠 */
      g += '<path d="M-40 24 L-40 -20 L-20 0 L0 -28 L20 0 L40 -20 L40 24 Z" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.08"/><line x1="-56" y1="46" x2="56" y2="-46" stroke-width="3.4" opacity="0.9" stroke-linecap="round"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'starA') {       /* 安那其毛泽东主义：五角星含A */
      g += '<path d="M0 -84 L21 -26 L82 -26 L32 10 L51 70 L0 34 L-51 70 L-32 10 L-82 -26 L-21 -26 Z" stroke-width="3.6" opacity="0.95" fill="' + col + '" fill-opacity="0.2"/>' +
           '<path d="M-14 22 L0 -20 L14 22 M-8 8 L8 8" stroke-width="4.4" opacity="0.95"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'heartwave') {   /* 情感主义：心与表达波 */
      g += '<path d="M0 40 C-34 16 -36 -18 -16 -20 C-6 -21 0 -12 0 -12 C0 -12 6 -21 16 -20 C36 -18 34 16 0 40 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/><path d="M-52 56 Q-38 46 -26 56 T0 56 T26 56 T52 56" stroke-width="2" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + (CY - 4) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'spiralall') {   /* 泛神论：环中螺（万物即神） */
      g += '<circle r="58" stroke-width="2.4" opacity="0.85"/>';
      var sp = 'M0 0'; for (var t = 0; t < 6.28; t += 0.22) { var rr = 4 + t * 8; sp += ' L' + (Math.cos(t) * rr).toFixed(1) + ' ' + (Math.sin(t) * rr).toFixed(1); }
      g += '<path d="' + sp + '" stroke-width="2" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'deductree') {   /* 演绎主义：公理推出诸结论 */
      g += '<circle cy="-52" r="12" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.4"/>';
      var lx = [-48, 0, 48];
      for (i = 0; i < 3; i++) { g += '<line x1="0" y1="-40" x2="' + lx[i] + '" y2="14" stroke-width="1.6" opacity="0.55"/><circle cx="' + lx[i] + '" cy="26" r="10" stroke-width="2.2" opacity="0.85"/><line x1="' + lx[i] + '" y1="36" x2="' + lx[i] + '" y2="58" stroke-width="1.4" opacity="0.5"/>'; }
      return '<g transform="translate(' + C + ',' + (CY - 4) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'patchwork') {   /* 新反动主义：Patchwork 拼图 */
      g += '<rect x="-56" y="-56" width="52" height="52" stroke-width="2.2" opacity="0.85"/><rect x="4" y="-56" width="52" height="52" stroke-width="2.2" opacity="0.85"/><rect x="-56" y="4" width="52" height="52" stroke-width="2.2" opacity="0.85"/><rect x="4" y="4" width="52" height="52" stroke-width="2.2" opacity="0.85" fill="' + col + '" fill-opacity="0.12"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'relarrows') {   /* 相对主义：双向回旋 */
      g += '<path d="M0 -56 A56 56 0 1 1 -40 -40" stroke-width="2.6" opacity="0.85"/><path d="M0 -56 L-14 -48 M0 -56 L-2 -40" stroke-width="2.6" opacity="0.9"/><path d="M0 56 A56 56 0 1 1 40 40" stroke-width="2.6" opacity="0.85"/><path d="M0 56 L14 48 M0 56 L2 40" stroke-width="2.6" opacity="0.9"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'halospark') {   /* 唯心主义：心念生出世界（光球之下，物只是投影） */
      g += '<circle cy="-52" r="22" stroke-width="3" opacity="0.98" fill="' + col + '" fill-opacity="0.3"/>' +
           '<circle cy="-52" r="36" stroke-width="1.6" opacity="0.55"/><circle cy="-52" r="50" stroke-width="1.2" opacity="0.3" stroke-dasharray="2 6"/>' +
           '<path d="M0 -26 L0 12" stroke-width="2" opacity="0.5" stroke-dasharray="3 5"/>' +
           '<path d="M0 20 L30 38 L30 70 L0 88 L-30 70 L-30 38 Z M0 20 L0 54 L30 38 M0 54 L-30 38 M0 54 L0 88" stroke-width="2" opacity="0.55" stroke-dasharray="4 4" fill="' + col + '" fill-opacity="0.05"/>';
      return '<g transform="translate(' + C + ',' + (CY + 6) + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'geode') {       /* 唯物主义：晶石与地层 */
      g += '<path d="M0 -50 L40 -26 L40 22 L0 46 L-40 22 L-40 -26 Z" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/><path d="M0 -50 L0 46 M-40 -26 L40 22 M40 -26 L-40 22" stroke-width="1.2" opacity="0.4"/><path d="M-52 58 L52 58 M-46 70 L46 70" stroke-width="2" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY - 4) + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'flagwheat') {   /* 民族主义：旗与麦穗 */
      g += '<line x1="-40" y1="-70" x2="-40" y2="70" stroke-width="2.6" opacity="0.85"/><path d="M-40 -66 L44 -66 L28 -40 L44 -14 L-40 -14" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.08"/><path d="M24 60 L24 12 M24 22 Q12 18 8 26 M24 22 Q36 18 40 26 M24 36 Q12 32 8 40 M24 36 Q36 32 40 40" stroke-width="2" opacity="0.8"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'astrolabe') {   /* 理性主义：星盘 */
      g += '<circle r="56" stroke-width="2.6" opacity="0.9"/><circle r="38" stroke-width="1.4" opacity="0.5"/><line x1="-56" y1="14" x2="56" y2="-14" stroke-width="2.4" opacity="0.8"/><circle r="5" fill="' + col + '" stroke="none" opacity="0.8"/><path d="M30 -34 L34 -24 L44 -22 L36 -15 L39 -5 L30 -11 L21 -5 L24 -15 L16 -22 L26 -24 Z" stroke-width="1.6" opacity="0.85" fill="' + col + '" fill-opacity="0.3"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'ideacity') {    /* 乌托邦主义：理想城 */
      g += '<circle r="56" stroke-width="2.4" opacity="0.85"/><circle r="16" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.15"/>';
      for (i = 0; i < 8; i++) { a = i * 45 * Math.PI / 180; g += '<line x1="' + (Math.cos(a) * 16).toFixed(1) + '" y1="' + (Math.sin(a) * 16).toFixed(1) + '" x2="' + (Math.cos(a) * 56).toFixed(1) + '" y2="' + (Math.sin(a) * 56).toFixed(1) + '" stroke-width="1.4" opacity="0.5"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'daofa') {       /* 黄老学说：道生法，上为虚圆，下垂准绳至量尺 */
      g += '<circle cy="-30" r="40" stroke-width="2.6" opacity="0.9"/><circle cy="-30" r="24" stroke-width="1.2" opacity="0.35"/>' +
           '<line x1="0" y1="10" x2="0" y2="44" stroke-width="2" opacity="0.8"/>' +
           '<rect x="-66" y="44" width="132" height="16" rx="2" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.12"/>';
      for (i = 0; i < 13; i++) g += '<line x1="' + (-60 + i * 10) + '" y1="44" x2="' + (-60 + i * 10) + '" y2="' + (i % 3 === 0 ? 54 : 49) + '" stroke-width="1.4" opacity="0.6"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'moonrivers') {  /* 宋明理学：月印万川，一月映于诸水 */
      g += '<circle cy="-52" r="22" stroke-width="2.4" opacity="0.9" fill="' + col + '" fill-opacity="0.2"/>';
      for (i = 0; i < 3; i++) {
        var ry = 4 + i * 24, rx = [-30, 14, -6][i];
        g += '<path d="M-74 ' + ry + ' Q-55 ' + (ry - 7) + ' -37 ' + ry + ' T0 ' + ry + ' T37 ' + ry + ' T74 ' + ry + '" stroke-width="1.8" opacity="' + (0.8 - i * 0.15) + '"/>' +
             '<ellipse cx="' + rx + '" cy="' + (ry + 9) + '" rx="' + (10 - i * 2) + '" ry="3.4" fill="' + col + '" fill-opacity="0.45" stroke="none"/>';
      }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'trumpet') {     /* 新奥尔良爵士：小号 */
      g += '<path d="M-58 -6 L28 -6 C44 -6 56 -20 70 -36 L70 36 C56 20 44 6 28 6 L-58 6" stroke-width="2.6" opacity="0.9" fill="' + col + '" fill-opacity="0.1"/>' +
           '<path d="M-42 6 C-42 34 18 34 18 6" stroke-width="2.4" opacity="0.75"/>' +
           '<path d="M-58 -9 L-58 9 M-70 -5 L-58 -3 M-70 5 L-58 3 M-70 -5 L-70 5" stroke-width="2.2" opacity="0.85"/>';
      for (i = 0; i < 3; i++) g += '<line x1="' + (-24 + i * 14) + '" y1="-6" x2="' + (-24 + i * 14) + '" y2="-28" stroke-width="5" opacity="0.7"/><circle cx="' + (-24 + i * 14) + '" cy="-32" r="4" fill="' + col + '" stroke="none" opacity="0.85"/>';
      g += '<path d="M78 -26 Q88 -32 92 -44 M80 0 L96 0 M78 26 Q88 32 92 44" stroke-width="1.6" opacity="0.45"/>';
      return '<g transform="translate(' + (C - 8) + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'road') {        /* 公路电影：通向地平线的公路与落日 */
      g += '<path d="M-34 -12 A34 34 0 0 1 34 -12" stroke-width="2.4" opacity="0.85" fill="' + col + '" fill-opacity="0.16"/>';
      for (i = 0; i < 7; i++) { a = (200 + i * 23.3) * Math.PI / 180; g += '<line x1="' + (Math.cos(a) * 42).toFixed(1) + '" y1="' + (-12 + Math.sin(a) * 42).toFixed(1) + '" x2="' + (Math.cos(a) * 54).toFixed(1) + '" y2="' + (-12 + Math.sin(a) * 54).toFixed(1) + '" stroke-width="1.6" opacity="0.5"/>'; }
      g += '<line x1="-80" y1="-12" x2="80" y2="-12" stroke-width="2" opacity="0.7"/>' +
           '<path d="M-6 -12 L-66 70 M6 -12 L66 70" stroke-width="2.6" opacity="0.9"/>';
      for (i = 0; i < 4; i++) { var y0 = -4 + i * i * 4 + i * 8, h = 4 + i * 3; g += '<line x1="0" y1="' + y0 + '" x2="0" y2="' + (y0 + h) + '" stroke-width="' + (1.6 + i * 0.8) + '" opacity="0.8"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'dandelion') {   /* 反出生主义：蒲公英，种子散而不落 */
      g += '<path d="M0 -14 C4 20 -6 46 2 76" stroke-width="2.2" opacity="0.75"/><circle cy="-24" r="6" fill="' + col + '" stroke="none" opacity="0.8"/>';
      for (i = 0; i < 22; i++) {
        if (i === 3 || i === 5) continue;
        a = i * (360 / 22) * Math.PI / 180;
        var tx = Math.cos(a) * 42, ty = -24 + Math.sin(a) * 42;
        g += '<line x1="' + (Math.cos(a) * 7).toFixed(1) + '" y1="' + (-24 + Math.sin(a) * 7).toFixed(1) + '" x2="' + tx.toFixed(1) + '" y2="' + ty.toFixed(1) + '" stroke-width="1.1" opacity="0.55"/>' +
             '<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="3.6" stroke-width="1" opacity="0.7"/>';
      }
      g += '<path d="M48 -54 L60 -68 M60 -68 m-5 0 l5 0 l0 5 M70 -40 L82 -54 M82 -54 m-5 0 l5 0 l0 5" stroke-width="1.4" opacity="0.6"/>' +
           '<circle cx="62" cy="-70" r="3.6" stroke-width="1" opacity="0.6"/><circle cx="84" cy="-56" r="3.6" stroke-width="1" opacity="0.5"/>';
      return '<g transform="translate(' + C + ',' + (CY + 8) + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'venn') {        /* 名家：合同异，两圆相交 */
      g += '<path d="M0 -38.2 A46 46 0 0 1 0 38.2 A46 46 0 0 1 0 -38.2 Z" fill="' + col + '" fill-opacity="0.22" stroke="none"/>' +
           '<circle cx="-26" r="46" stroke-width="2.6" opacity="0.9"/><circle cx="26" r="46" stroke-width="2.6" opacity="0.9"/>' +
           '<line x1="-84" y1="64" x2="84" y2="64" stroke-width="1.4" opacity="0.4"/>' +
           '<circle cx="-48" cy="0" r="3.4" fill="' + col + '" stroke="none" opacity="0.7"/><circle cx="48" cy="0" r="3.4" fill="' + col + '" stroke="none" opacity="0.7"/><circle r="3.4" fill="' + col + '" stroke="none" opacity="0.95"/>';
      return '<g transform="translate(' + C + ',' + (CY - 6) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'wuxing') {      /* 阴阳家：五行，相生成环、相胜成星 */
      var pts = [];
      for (i = 0; i < 5; i++) { a = (-90 + i * 72) * Math.PI / 180; pts.push([Math.cos(a) * 56, Math.sin(a) * 56]); }
      for (i = 0; i < 5; i++) {
        var p1 = pts[i], p2 = pts[(i + 1) % 5], p3 = pts[(i + 2) % 5];
        g += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '" stroke-width="2" opacity="0.7"/>' +
             '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p3[0].toFixed(1) + '" y2="' + p3[1].toFixed(1) + '" stroke-width="1.2" opacity="0.4" stroke-dasharray="4 4"/>';
      }
      for (i = 0; i < 5; i++) g += '<circle cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="13" stroke-width="2.4" opacity="0.95" fill="' + col + '" fill-opacity="' + (i === 0 ? 0.45 : 0.14) + '"/>';
      g += '<circle r="78" stroke-width="1" opacity="0.25"/>';
      return '<g transform="translate(' + C + ',' + (CY + 4) + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'zongheng') {    /* 纵横家：六点合纵为竖，一线连横向一强 */
      g += '<line x1="-20" y1="-70" x2="-20" y2="70" stroke-width="2.4" opacity="0.8"/>' +
           '<line x1="-76" y1="0" x2="50" y2="0" stroke-width="2.4" opacity="0.8" stroke-dasharray="10 6"/>' +
           '<circle cx="62" r="13" stroke-width="2.6" opacity="0.95" fill="' + col + '" fill-opacity="0.3"/>';
      for (i = 0; i < 6; i++) { var zy = -60 + i * 24; g += '<circle cx="-20" cy="' + zy + '" r="7" stroke-width="2" opacity="0.9" fill="' + col + '" fill-opacity="' + (zy === -12 || zy === 12 ? 0.2 : 0.6) + '"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' + g + '</g>';
    }
    if (motif === 'slips') {       /* 杂家：一束竹简，诸家合编 */
      for (i = 0; i < 7; i++) {
        var sx = -49 + i * 14, rot = (i - 3) * 2.2;
        g += '<g transform="rotate(' + rot.toFixed(1) + ' ' + sx + ' 70)"><rect x="' + (sx - 6) + '" y="-62" width="12" height="124" rx="2" stroke-width="1.8" opacity="0.85" fill="' + col + '" fill-opacity="' + (0.06 + (i % 3) * 0.06) + '"/>';
        for (var k = 0; k < 4; k++) g += '<line x1="' + sx + '" y1="' + (-44 + k * 12 + (i % 2) * 5) + '" x2="' + sx + '" y2="' + (-38 + k * 12 + (i % 2) * 5) + '" stroke-width="1.6" opacity="0.5"/>';
        g += '</g>';
      }
      g += '<path d="M-62 -26 Q0 -18 62 -26 M-62 34 Q0 42 62 34" stroke-width="2.4" opacity="0.85"/>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round">' + g + '</g>';
    }
    if (motif === 'tally') {       /* 兵家：虎符，两半相合方能发兵 */
      g += '<g transform="translate(0 -7)"><path d="M-58 -2 C-58 -20 -42 -28 -16 -28 L34 -28 C46 -28 52 -40 64 -36 C74 -32 74 -14 68 -2 Z" stroke-width="2.4" opacity="0.95" fill="' + col + '" fill-opacity="0.18"/>' +
           '<path d="M56 -38 L60 -48 L66 -38" stroke-width="2" opacity="0.85"/><circle cx="62" cy="-24" r="2.6" fill="' + col + '" stroke="none"/>' +
           '<path d="M-58 -12 C-72 -14 -78 -26 -72 -38" stroke-width="2.2" opacity="0.8"/>';
      for (i = 0; i < 6; i++) g += '<line x1="' + (-38 + i * 13) + '" y1="-15" x2="' + (-32 + i * 13) + '" y2="-15" stroke-width="1.8" opacity="0.55"/>';
      g += '</g><g transform="translate(0 7)"><path d="M-58 2 L68 2 C72 12 68 22 58 24 L50 24 L50 36 L38 36 L38 24 L-28 24 L-28 36 L-40 36 L-40 24 C-54 24 -58 14 -58 2 Z" stroke-width="2.4" opacity="0.8" fill="' + col + '" fill-opacity="0.08"/>';
      for (i = 0; i < 6; i++) g += '<line x1="' + (-38 + i * 13) + '" y1="13" x2="' + (-32 + i * 13) + '" y2="13" stroke-width="1.8" opacity="0.4"/>';
      g += '</g>';
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    if (motif === 'plow') {        /* 农家：耒耜入土，田垄生苗 */
      g += '<line x1="-52" y1="-76" x2="6" y2="34" stroke-width="4" opacity="0.9"/>' +
           '<line x1="-66" y1="-66" x2="-38" y2="-82" stroke-width="3" opacity="0.8"/>' +
           '<line x1="-12" y1="6" x2="12" y2="-6" stroke-width="2.6" opacity="0.75"/>' +
           '<path d="M6 34 L-2 60 M6 34 L18 56" stroke-width="3" opacity="0.9"/>' +
           '<path d="M-80 62 Q-40 56 0 62 T80 62" stroke-width="2" opacity="0.6"/>';
      for (i = 0; i < 3; i++) { var px = 34 + i * 18, ph = 18 - i * 3; g += '<path d="M' + px + ' 60 L' + px + ' ' + (60 - ph) + ' M' + px + ' ' + (62 - ph) + ' Q' + (px - 10) + ' ' + (56 - ph) + ' ' + (px - 12) + ' ' + (64 - ph) + ' M' + px + ' ' + (64 - ph) + ' Q' + (px + 10) + ' ' + (58 - ph) + ' ' + (px + 12) + ' ' + (66 - ph) + '" stroke-width="1.8" opacity="0.8"/>'; }
      return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
    }
    /* 默认：菱形徽记 + 同心细环 */
    return '<g transform="translate(' + C + ',' + CY + ')" stroke="' + col + '" fill="none">' +
      '<circle r="92" stroke-width="1" opacity="0.25"/>' +
      '<path d="M0,-64 L64,0 L0,64 L-64,0 Z" stroke-width="2" opacity="0.75"/>' +
      '<path d="M0,-34 L34,0 L0,34 L-34,0 Z" fill="' + col + '" fill-opacity="0.18" stroke-width="1.4"/>' +
      '</g>';
  }

  function designIdeologyCover(ideo, withName, light) {
    var th = ideo.theme || {};
    var a1 = th.accent || '#d8b25a';
    var a2 = th.accent2 || '#5a4a2f';
    var W = 400, H = 600;
    var bgTop = mixHex(a2, '#08070b', 0.42);
    var bgBot = mixHex(a2, '#08070b', 0.8);
    var line = mixHex(a1, '#08070b', 0.4);
    var vigCol = '#000', vigOp = 0.62, auraK = 1;
    /* 日间：同一套构图印在浅纸上，主色压暗成墨线，四角只留很淡的褐色晕影 */
    if (light) {
      bgTop = mixHex(a1, '#f8f3e7', 0.9);
      bgBot = mixHex(a2, '#efe6d3', 0.9);
      a1 = readableOnLight(a1);
      line = a1; vigCol = '#5a4630'; vigOp = 0.16; auraK = 0.55;
    }
    var spaced = ideo.name ? ideo.name.split('').join(' ') : '';
    var nameSize = spaced.length > 8 ? 27 : (spaced.length > 6 ? 32 : 38);
    var glow = mixHex(a1, '#000000', 0.1);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
        '<defs>' +
          '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="' + bgTop + '"/><stop offset="1" stop-color="' + bgBot + '"/></linearGradient>' +
          '<radialGradient id="aura" cx="0.5" cy="0.4" r="0.7">' +
            '<stop offset="0" stop-color="' + a1 + '" stop-opacity="' + (0.26 * auraK) + '"/>' +
            '<stop offset="0.55" stop-color="' + a1 + '" stop-opacity="' + (0.07 * auraK) + '"/>' +
            '<stop offset="1" stop-color="' + a1 + '" stop-opacity="0"/></radialGradient>' +
          '<radialGradient id="vig" cx="0.5" cy="0.42" r="0.88">' +
            '<stop offset="0.55" stop-color="#000" stop-opacity="0"/>' +
            '<stop offset="1" stop-color="' + vigCol + '" stop-opacity="' + vigOp + '"/></radialGradient>' +
          '<filter id="soft" x="-60%" y="-60%" width="220%" height="220%">' +
            '<feGaussianBlur stdDeviation="30"/></filter>' +
        '</defs>' +
        '<rect width="' + W + '" height="' + H + '" fill="url(#bg)"/>' +
        /* 横向细线：像纸张/铜版纹理 */
        (function () { var s = ''; for (var y = 26; y < H; y += 7) s += '<rect y="' + y + '" width="' + W + '" height="1" fill="' + line + '" opacity="0.06"/>'; return s; })() +
        '<rect width="' + W + '" height="' + H + '" fill="url(#aura)"/>' +
        '<circle cx="200" cy="256" r="118" fill="' + a1 + '" opacity="' + (light ? 0.07 : 0.14) + '" filter="url(#soft)"/>' +
        /* 徽章环：细双环 + 刻度，托住中央纹样，让封面像一枚徽章 */
        (function () {
          var g = '<g fill="none" stroke="' + a1 + '" transform="translate(200 256)">' +
            '<circle r="152" stroke-width="1" opacity="0.28"/>' +
            '<circle r="140" stroke-width="0.8" opacity="0.16" stroke-dasharray="2 6"/>';
          for (var k = 0; k < 48; k++) {
            var ang = k * 7.5 * Math.PI / 180, big = k % 6 === 0, r1 = 152, r2 = big ? 162 : 158;
            g += '<line x1="' + (Math.cos(ang) * r1).toFixed(1) + '" y1="' + (Math.sin(ang) * r1).toFixed(1) +
                 '" x2="' + (Math.cos(ang) * r2).toFixed(1) + '" y2="' + (Math.sin(ang) * r2).toFixed(1) +
                 '" stroke-width="' + (big ? 1.4 : 0.8) + '" opacity="' + (big ? 0.5 : 0.26) + '"/>';
          }
          return g + '</g>';
        })() +
        motifDeco(th.motif, a1) +
        '<rect width="' + W + '" height="' + H + '" fill="url(#vig)"/>' +
        /* 双层细框 + 四角刻度 */
        '<rect x="16" y="16" width="' + (W - 32) + '" height="' + (H - 32) + '" fill="none" stroke="' + a1 + '" stroke-width="1" opacity="0.4"/>' +
        '<rect x="24" y="24" width="' + (W - 48) + '" height="' + (H - 48) + '" fill="none" stroke="' + a1 + '" stroke-width="1" opacity="0.16"/>' +
        '<path d="M16,44 L16,16 L44,16 M' + (W - 44) + ',16 L' + (W - 16) + ',16 L' + (W - 16) + ',44 M' + (W - 16) + ',' + (H - 44) + ' L' + (W - 16) + ',' + (H - 16) + ' L' + (W - 44) + ',' + (H - 16) + ' M44,' + (H - 16) + ' L16,' + (H - 16) + ' L16,' + (H - 44) + '" fill="none" stroke="' + a1 + '" stroke-width="2.4" opacity="0.85"/>' +
        /* 饰线菱形（withName=false 时不画字，名称交给卡片铭牌，避免重复） */
        '<g stroke="' + a1 + '" fill="none">' +
          '<line x1="112" y1="496" x2="178" y2="496" stroke-width="1" opacity="0.55"/>' +
          '<line x1="222" y1="496" x2="288" y2="496" stroke-width="1" opacity="0.55"/>' +
          '<path d="M200,488 L208,496 L200,504 L192,496 Z" fill="' + a1 + '" stroke="none" opacity="0.9"/>' +
        '</g>' +
        (withName !== false
          ? '<text x="200" y="538" text-anchor="middle" font-family="Noto Serif SC,Source Han Serif SC,STSong,SimSun,serif" font-size="' + nameSize + '" font-weight="700" letter-spacing="4" fill="' + a1 + '">' + spaced + '</text>'
          : '') +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function paintTheme(el, entry) {
    var t = themeColors(entry);
    setAcc(el, t.a1);
    if (t.a2) el.style.setProperty('--ca2', t.a2);
    if (t.hi) el.style.setProperty('--ch', t.hi);
    return el;
  }

  /* ============ 首字母索引 ============ */
  function groupByInitial(list, getInitial) {
    var groups = {};
    list.forEach(function (item) {
      var L = (getInitial(item) || '#').toUpperCase().charAt(0);
      if (!/[A-Z]/.test(L)) L = '#';
      (groups[L] = groups[L] || []).push(item);
    });
    return Object.keys(groups).sort().map(function (L) {
      return { letter: L, items: groups[L].sort(byName) };
    });
  }

  /* 同一字母内按拼音排序 */
  function itemName(x) { return x.ch ? x.ch.name : x.name; }
  function byName(a, b) { return String(itemName(a)).localeCompare(String(itemName(b)), 'zh-Hans-CN'); }
  function renderIndex() {
    var box = $('#galIndex');
    var empty = $('#galEmpty');
    box.innerHTML = '';

    var list, getInitial, renderItem;
    if (state.cat === 'ideology') {
      list = DATA;
      getInitial = function (e) { return e.initial; };
      renderItem = renderIdeologyCard;
    } else {
      list = allCharacters();
      getInitial = function (p) { return p.ch.initial; };
      renderItem = renderCharacterCard;
    }

    empty.hidden = list.length > 0;
    if (!list.length) return;

    var groups = groupByInitial(list, getInitial);
    groups.forEach(function (g) {
      var sec = document.createElement('section');
      sec.className = 'gal-letter-group';
      sec.id = 'galLetter-' + g.letter;
      sec.innerHTML = '<h2 class="gal-letter">' + g.letter + '</h2>' +
        '<div class="gal-grid-inner"></div>';
      var inner = sec.querySelector('.gal-grid-inner');
      g.items.forEach(function (item, i) {
        var fig = renderItem(item);
        fig.style.opacity = '0';
        fig.style.transform = 'translateY(18px)';
        inner.appendChild(fig);
        setTimeout(function () {
          fig.style.transition = 'opacity .6s cubic-bezier(.22,1,.36,1), transform .6s cubic-bezier(.22,1,.36,1)';
          fig.style.opacity = '1';
          fig.style.transform = 'none';
        }, 40 + Math.min(i, 8) * 55);
      });
      box.appendChild(sec);
    });

    // 字母导航
    var nav = document.createElement('nav');
    nav.className = 'gal-letter-nav';
    nav.setAttribute('aria-label', '首字母导航');
    nav.innerHTML = groups.map(function (g) {
      var letter = esc(g.letter);
      return '<button type="button" data-letter-target="galLetter-' + letter + '" aria-label="跳到 ' + letter + ' 开头的项目">' + letter + '</button>';
    }).join('');
    nav.addEventListener('click', function (ev) {
      var button = ev.target.closest('button[data-letter-target]');
      if (!button || !nav.contains(button)) return;
      ev.preventDefault();
      ev.stopPropagation();
      var target = document.getElementById(button.dataset.letterTarget);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    box.insertBefore(nav, box.firstChild);
  }

  /* 卡片：意识形态 */
  /* 卡片是真链接：长按 / 中键 / Ctrl+点击交给浏览器（新标签、复制链接），普通点击走单页逻辑 */
  function plainClick(ev) { return !(ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button); }
  function renderIdeologyCard(ideo) {
    var fig = document.createElement('a');
    fig.className = 'gal-item';
    fig.href = 'gallery.html?cat=ideology&open=' + encodeURIComponent(ideo.id);
    fig.setAttribute('aria-label', ideo.name);
    var cCount = (ideo.characters || []).length, coverL = ideoCoverLight(ideo);
    fig.innerHTML =
      '<div class="gal-thumb' + (coverL ? ' has-light' : '') + '">' + (ideoCover(ideo, false)
        ? '<img class="cv-d" src="' + esc(ideoCover(ideo, false)) + '" alt="' + esc(ideo.name) + '" loading="lazy">' +
          (coverL ? '<img class="cv-l" src="' + esc(coverL) + '" alt="" aria-hidden="true" loading="lazy">' : '')
        : '<span class="gal-thumb-empty">暂无图</span>') +
        (cCount > 1 ? '<span class="gal-thumb-badge">' + cCount + ' 位角色</span>' : '') +
      '</div>' +
      '<span class="gal-name">' + esc(ideo.name) + '</span>';
    paintTheme(fig, ideo);
    fig.addEventListener('click', function (ev) {
      if (!plainClick(ev)) return;
      ev.preventDefault(); openIdeology(ideo);
    });
    return fig;
  }

  /* 卡片：角色 */
  function renderCharacterCard(pair) {
    var fig = document.createElement('a');
    fig.className = 'gal-item';
    fig.href = 'gallery.html?cat=character&open=' + encodeURIComponent(pair.ch.id);
    fig.setAttribute('aria-label', pair.ch.name + '（' + pair.ideo.name + '）');
    fig.innerHTML =
      '<div class="gal-thumb">' + (chCover(pair)
        ? '<img src="' + esc(chCover(pair)) + '" alt="' + esc(pair.ch.name) + '" loading="lazy">'
        : '<span class="gal-thumb-empty">暂无图</span>') +
        '<span class="gal-sub">' + esc(pair.ideo.name) + '</span>' +
      '</div>' +
      '<span class="gal-name">' + esc(pair.ch.name) + '</span>';
    paintTheme(fig, mergedTheme(pair.ch, pair.ideo));
    /* 触屏没有悬停：思潮名常驻在卡图底部（见 gallery.css），一下就进人设 */
    fig.addEventListener('click', function (ev) {
      if (!plainClick(ev)) return;
      ev.preventDefault(); openCharacter(pair);
    });
    return fig;
  }

  /* ============ 意识形态内页（旗下角色） ============ */
  function openIdeology(ideo) {
    var key = layerKey('ideology', ideo.id);
    var restoreY = layerScrolls[key] || 0;               /* 先取该层上次离开位置，防被随后 scrollTo(0) 覆盖 */
    layerScrolls[currentLayer] = window.scrollY || 0;    /* 存离开层的位置 */
    currentLayer = key;
    var box = $('#galDetailBody');
    var chs = ideo.characters || [];

    var chHtml = chs.map(function (c) {
      var cover = c.images && c.images.length ? imgThumb(c.images[0]) : '';
      return (
        '<figure class="ide-ch" data-ch="' + esc(c.id) + '" tabindex="0" role="button" aria-label="' + esc(c.name) + '">' +
          '<div class="ide-ch-thumb">' + (cover
            ? '<img src="' + esc(cover) + '" alt="' + esc(c.name) + '" loading="lazy" decoding="async">'
            : '<span class="gal-thumb-empty">暂无图</span>') +
          '</div>' +
          '<figcaption>' + esc(c.name) + '</figcaption>' +
        '</figure>'
      );
    }).join('');

    box.innerHTML =
      '<nav class="gal-crumbs"><a href="#" id="crumbHome">画廊</a><span class="crumb-sep">›</span><span>' + esc(ideo.name) + '</span></nav>' +
      '<h2 class="gal-detail-name">' + esc(ideo.name) + '</h2>' +
      '<p class="gal-detail-kind">思潮' + (chs.length ? ' · ' + chs.length + ' 位角色' : '') + '</p>' +
      (ideo.desc ? '<div class="ch-body ideo-desc">' + textHtml(ideo.desc) + '</div>' : '') +
      (chs.length
        ? '<div class="ide-ch-grid">' + chHtml + '</div>'
        : '<div class="void-note" style="margin-top:1.2rem"><span class="diamond"></span><span>暂无绑定角色</span></div>') +
      versionFold(ideo.id, 'ideo');

    // 角色卡点击 → 角色相册
    $$('.ide-ch', box).forEach(function (el) {
      el.addEventListener('click', function () {
        var pair = findCharacter(el.dataset.ch);
        if (pair) openCharacter(pair, ideo);
      });
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          var pair = findCharacter(el.dataset.ch);
          if (pair) openCharacter(pair, ideo);
        }
      });
    });
    $('#crumbHome').addEventListener('click', function (e) { e.preventDefault(); closeDetail(); });

    paintStage(mergedTheme(ideo, null), ideoCover(ideo));
    showDetailPage('ideology', ideo.id);
    restoreScroll(restoreY);   /* 首次进入 restoreY=0 自动跳过；返回则回到上次位置 */
  }

  /* ============ 详情整页 显示/隐藏 ============ */
  var suppressPush = false;   /* popstate 还原时不再重复写历史 */

  /* 历史深度：画廊写的每条记录带 d（进入画廊后的第几条）。d>0 时上一条一定是画廊自己的，可以放心 history.back() */
  function histDepth() { var st = history.state; return st && typeof st.d === 'number' ? st.d : 0; }
  /* 从站内其他页（地图 / 关系 / 搜索…）直接打开详情：返回键回原页，并写明去哪 */
  var REF_NAME = (function () {
    try {
      var r = new URL(document.referrer);
      if (r.origin !== location.origin) return '';
      var page = r.pathname.split('/').pop() || 'index.html';
      if (page === 'gallery.html') return '';
      return { 'index.html': '首页', 'map.html': '地图', 'relations.html': '关系', 'search.html': '搜索', 'cp.html': 'CP乱炖', 'cp-view.html': 'CP乱炖' }[page] || '上一页';
    } catch (e) { return ''; }
  })();
  function backLabel() {
    var t = $('#detailBack .detail-back-text'), b = $('#detailBack');
    var txt = (histDepth() === 0 && REF_NAME) ? '返回' + REF_NAME : '返回';
    if (t) t.textContent = txt;
    if (b) b.setAttribute('aria-label', txt);
  }

  /* 返回键：画廊内部走浏览器历史（浏览位置都在）；从站内别的页深链进来就退回那一页；
     直接打开链接、无处可退时关掉详情，并替换当前记录，不再新增一条造成后退回环 */
  function backOut() {
    if (histDepth() > 0 || (REF_NAME && history.length > 1)) {
      history.back();
      return;
    }
    closeDetail(true);
    try {
      var u = new URL(window.location.href);
      u.searchParams.delete('open');
      history.replaceState({ gal: null, d: 0 }, '', u);
    } catch (e) {}
  }

  /* 返回键显示/隐藏 + 滚动进度保存恢复
     最简方案：每个"层"（列表 / 每个意识形态内页 / 每个角色页）各自存自己的滚动位置。
     离开某层时存，回到某层时取。互相不干扰，也与浏览器历史解耦。 */
  var layerScrolls = {};        /* { 层key: 该层离开时的scrollY } */
  var currentLayer = null;      /* 当前所在层；稍后在 init 里按 listKey() 初始化 */
  function listKey() { return 'list:' + state.cat; }
  function layerKey(kind, id) { return (kind === 'character' ? 'char:' : 'ideo:') + id; }
  /* 列表可见时（非详情层），切换分类后同步 currentLayer */
  function syncListLayer() {
    if ($('#galDetailPage').hidden) currentLayer = listKey();
  }
  window.addEventListener('scroll', function () {
    if (!currentLayer) return;
    layerScrolls[currentLayer] = window.scrollY || 0;
    /* 列表的位置另存一份到本次会话：中途刷新也能回到刚才看到的地方 */
    if (currentLayer.indexOf('list:') === 0) { try { sessionStorage.setItem('gal-y:' + currentLayer, String(window.scrollY || 0)); } catch (e) {} }
  }, { passive: true });

  function showBackBtn(on) {
    var b = $('#detailBack');
    if (b) b.hidden = !on;
    if (on) backLabel();
  }

  /* 恢复滚动：一次性，等一帧布局稳定后滚到位即可，绝不循环（循环会在滚不到
     目标时反复干扰用户操作）。滚不动就是内容不够长，钳到最大本身就是正确结果。 */
  function restoreScroll(target) {
    if (!target) return;
    setTimeout(function () { window.scrollTo({ top: target, behavior: 'auto' }); }, 60);
  }

  var replaceNext = false;   /* 从地点志浮层点进角色：用新角色替换浮层那条记录，不先退再进 */
  function pushDetail(kind, id) {
    var u = new URL(window.location.href);
    u.searchParams.set('cat', kind || state.cat);
    if (id) u.searchParams.set('open', id); else u.searchParams.delete('open');
    var rep = replaceNext; replaceNext = false;
    history[rep ? 'replaceState' : 'pushState']({ gal: kind, id: id, d: rep ? histDepth() : histDepth() + 1 }, '', u);
  }

  function showDetailPage(kind, id) {
    var pg = $('#galDetailPage');
    $$('.gal-toolbar, #galIndex, #galEmpty', document).forEach(function (el) {
      el.hidden = true;
    });
    var head = $('.page-head');
    if (head) head.style.display = 'none';
    pg.hidden = false;
    pg.classList.add('show');
    showBackBtn(true);
    var topBtn = $('#galleryToTop');
    if (topBtn) topBtn.hidden = true;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (!suppressPush) {
      try { pushDetail(kind, id); } catch (e) {}
    }
  }

  function closeDetail(noPush) {
    var pg = $('#galDetailPage');
    pg.classList.remove('show');
    pg.hidden = true;
    showBackBtn(false);
    $$('.gal-toolbar').forEach(function (el) { el.hidden = false; });
    var head = $('.page-head');
    if (head) head.style.display = '';
    var index = $('#galIndex');
    if (index) index.hidden = false;
    renderIndex();   // 重新显示列表并渲染
    currentLayer = listKey();
    var target = layerScrolls[currentLayer] || 0;
    restoreScroll(target);
    if (!noPush && !suppressPush) {
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete('open');
        history.pushState({ gal: null, d: histDepth() + 1 }, '', u);
      } catch (e) {}
    }
  }

  /* 按 URL 还原页面（首次进入 & 前进/后退共用）。恢复滚动已由 open* 内部完成 */
  function resolveFromUrl() {
    var qs = new URLSearchParams(window.location.search);
    var qOpen = qs.get('open');
    if (qOpen) {
      var ideo = findIdeology(qOpen);
      if (ideo) { openIdeology(ideo); return; }
      var pair = findCharacter(qOpen);
      if (pair) { openCharacter(pair); return; }
    }
    if (!$('#galDetailPage').hidden) closeDetail(true);
  }

  /* 浏览器前进/后退：按 URL 重新渲染对应页面 */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   /* 原生恢复与渲染时序打架，接管 */
  window.addEventListener('popstate', function () {
    /* 地点志浮层开着时，返回键只关浮层，不动底下的页面 */
    if (lvBackPending) { lvBackPending = false; return; }
    if (closeLocView(true)) return;
    suppressPush = true;
    try { resolveFromUrl(); } finally { suppressPush = false; }
    backLabel();
  });

  /* ============ 角色界面：原图 + 后续文本 ============ */
  var album = { idx: 0 };

  /* 还没写人设的角色：右栏给一块克制的占位（所属意识形态 + 一句释义 + 整理中），避免大片空白 */
  function pendingHtml(pair, e) {
    if (e.bio || (e.info && e.info.length) || e.desc || e.text) return '';
    var ideo = pair.ideo || {};
    var first = String(ideo.desc || '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ');
    var cut = first.length > 96 ? first.slice(0, 96).replace(/[，、；：\s]+$/, '') + '…' : first;
    return '<div class="ch-pending">' +
      '<dl class="ch-facts"><div class="fact-row"><dt>思潮</dt><dd>' + esc(ideo.name || '') + '</dd></div></dl>' +
      (cut ? '<p class="ch-pending-def">' + esc(cut) + '</p>' : '') +
      '<p class="ch-pending-note"><span class="diamond"></span>人设整理中</p>' +
    '</div>';
  }
  function openCharacter(pair, fromIdeo) {
    var key = layerKey('character', pair.ch.id);
    var restoreY = layerScrolls[key] || 0;               /* 先取该层上次离开位置 */
    layerScrolls[currentLayer] = window.scrollY || 0;
    currentLayer = key;
    album.idx = 0;
    renderAlbum(pair, fromIdeo);
    paintStage(mergedTheme(pair.ch, pair.ideo), chCover(pair) || imgFull(pair.ch.images && pair.ch.images[0]));
    showDetailPage('character', pair.ch.id);
    restoreScroll(restoreY);
  }

  /* 正文：空行分段，段内换行保留 */
  function textHtml(t) {
    return String(t).split(/\n\s*\n/).map(function (para) {
      return '<p>' + esc(para).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  /* 角色页下方板块：杂图（统一比例对齐，带序号与从文件名取的标题，点击用站内灯箱看大图） */
  function charMisc(e) {
    if (!e.misc || !e.misc.length) return '';
    return '<section class="ch-misc">' +
      '<h3 class="ch-sec-title">杂图</h3>' +
      '<div class="ch-misc-grid">' + e.misc.map(function (u, idx) {
        var title = miscTitle(u);
        var no = (idx + 1 < 10 ? '0' : '') + (idx + 1);
        return '<button type="button" class="ch-misc-item" data-full="' + esc(u) + '" aria-label="' + esc(title) + '">' +
                 '<span class="ch-misc-no">' + no + '</span>' +
                 '<img src="' + esc(u) + '" alt="' + esc(title) + '" loading="lazy" decoding="async">' +
                 '<span class="ch-misc-cap">' + esc(title) + '</span>' +
               '</button>';
      }).join('') + '</div>' +
    '</section>';
  }

  /* 从文件名取标题：去路径与扩展名，取最后一段（如 …_表情包横屏Q版 → 表情包横屏Q版） */
  function miscTitle(u) {
    var base = String(u).split('/').pop().replace(/\.[^.]+$/, '');
    var parts = base.split('_');
    return parts.length > 1 ? parts[parts.length - 1] : base;
  }

  /* ===== 历史版本 / 其他版本：可折叠、点开才加载、带标注 ===== */
  var _verBound = false;
  function ensureVerHandlers() {
    if (_verBound) return; _verBound = true;
    document.addEventListener('toggle', function (ev) {
      var d = ev.target;
      if (!d || !d.classList || !d.classList.contains('ver-fold') || !d.open) return;
      var grid = d.querySelector('.ver-fold-grid');
      if (!grid || grid.getAttribute('data-built')) return;
      var scope = d.getAttribute('data-ver-scope'), id = d.getAttribute('data-ver-id');
      var src = (window.VERSION_DATA || {})[scope === 'char' ? 'chars' : 'ideologies'] || {};
      var list = src[id] || [];
      grid.innerHTML = list.map(function (v) {
        return '<button type="button" class="ver-item" data-full="' + esc(v.url) + '" data-label="' + esc(v.label) + '" data-note="' + esc(v.note || '') + '" aria-label="' + esc(v.label) + '">' +
                 '<span class="ver-tag">' + esc(v.label) + '</span>' +
                 '<img src="' + esc(v.url) + '" alt="' + esc(v.label) + '" loading="lazy" decoding="async">' +
               '</button>';
      }).join('');
      grid.setAttribute('data-built', '1');
    }, true);
    document.addEventListener('click', function (ev) {
      var it = ev.target && ev.target.closest ? ev.target.closest('.ver-item') : null;
      if (it) { ev.preventDefault(); openVerView(it.getAttribute('data-full'), it.getAttribute('data-label'), it.getAttribute('data-note')); }
    });
  }

  /* 版本图查看：页面内小窗口（非全屏），下方留 标注+说明 区域 */
  function ensureVerView() {
    var vv = document.getElementById('galVerView');
    if (vv) return vv;
    vv = document.createElement('div');
    vv.id = 'galVerView';
    vv.className = 'ver-view';
    vv.hidden = true;
    vv.innerHTML = '<div class="ver-view-card" role="dialog" aria-modal="true">' +
      '<div class="ver-view-head"><span class="ver-view-tag"></span><button type="button" class="ver-view-x" id="verViewX" aria-label="关闭">×</button></div>' +
      '<div class="ver-view-body">' +
        '<div class="ver-view-img"><img alt=""></div>' +
        '<aside class="ver-view-side"><h4 class="ver-view-side-h">站主说</h4><p class="ver-view-note"></p></aside>' +
      '</div>' +
      '</div>';
    document.body.appendChild(vv);
    vv.addEventListener('click', function (ev) { if (ev.target === vv) closeVerView(); });
    vv.querySelector('#verViewX').addEventListener('click', closeVerView);
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !vv.hidden) closeVerView(); });
    return vv;
  }
  function openVerView(url, label, note) {
    if (!url) return;
    var vv = ensureVerView();
    var pg = document.getElementById('galDetailPage');
    if (pg) { var cs = getComputedStyle(pg); var cad = cs.getPropertyValue('--ca-d').trim(), cal = cs.getPropertyValue('--ca-l').trim(); var ca2 = cs.getPropertyValue('--ca2').trim(); if (cad) vv.style.setProperty('--ca-d', cad); if (cal) vv.style.setProperty('--ca-l', cal); if (ca2) vv.style.setProperty('--ca2', ca2); var chh = cs.getPropertyValue('--ch').trim(); if (chh) vv.style.setProperty('--ch', chh); }
    vv.querySelector('img').src = url;
    vv.querySelector('.ver-view-tag').textContent = label || '';
    var side = vv.querySelector('.ver-view-side');
    vv.querySelector('.ver-view-note').textContent = note || '';
    side.style.display = note ? '' : 'none';
    vv.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeVerView() {
    var vv = document.getElementById('galVerView');
    if (vv) { vv.hidden = true; document.body.style.overflow = ''; }
  }
  function versionFold(id, scope) {
    var src = (window.VERSION_DATA || {})[scope === 'char' ? 'chars' : 'ideologies'] || {};
    var list = src[id];
    if (!list || !list.length) return '';
    ensureVerHandlers();
    return '<details class="ver-fold" data-ver-scope="' + scope + '" data-ver-id="' + esc(id) + '">' +
      '<summary class="ver-fold-sum">历史版本 · 其他版本<span class="ver-fold-n">' + list.length + '</span></summary>' +
      '<div class="ver-fold-grid"></div></details>';
  }

  /* 站内灯箱：全屏看大图，点图 / Esc 关闭（不跳新标签） */
  function ensureLightbox() {
    var lb = document.getElementById('galLightbox');
    if (lb) return lb;
    lb = document.createElement('div');
    lb.id = 'galLightbox';
    lb.className = 'gal-lightbox';
    lb.hidden = true;
    lb.innerHTML = '<img alt="查看大图">';
    document.body.appendChild(lb);
    lb.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !lb.hidden) closeLightbox();
    });
    return lb;
  }
  function openLightbox(src) {
    if (!src) return;
    var lb = ensureLightbox();
    lb.querySelector('img').src = src;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    var lb = document.getElementById('galLightbox');
    if (lb) { lb.hidden = true; document.body.style.overflow = ''; }
  }

  function renderAlbum(pair, fromIdeo) {
    var e = pair.ch;
    var ideo = fromIdeo || pair.ideo;
    var imgs = e.images || [];
    var total = imgs.length;
    var cur = total ? imgs[album.idx] : null;
    /* 角色界面显示原图：长按保存 / 右键新窗口拿到的就是它 */
    var src = cur ? imgFull(cur) : '';
    var caption = (cur && typeof cur === 'object' && cur.caption) ? cur.caption : '';

    var counter = total > 1
      ? '<div class="gal-album-nav">' +
          '<button type="button" class="alb-btn" id="albPrev"' + (album.idx === 0 ? ' disabled' : '') + '>‹</button>' +
          '<span class="alb-count">' + (album.idx + 1) + ' / ' + total + '</span>' +
          '<button type="button" class="alb-btn" id="albNext"' + (album.idx === total - 1 ? ' disabled' : '') + '>›</button>' +
        '</div>'
      : '';

    $('#galDetailBody').innerHTML =
      '<nav class="gal-crumbs"><a href="#" id="crumbHome">画廊</a>' +
        '<span class="crumb-sep">›</span><a href="#" id="crumbIdeo">' + esc(ideo.name) + '</a>' +
        '<span class="crumb-sep">›</span><span>' + esc(e.name) + '</span></nav>' +

      '<div class="ch-layout">' +

        /* 左：立绘（原图，等比完整显示，不裁切） */
        '<div class="ch-visual">' +
          '<figure class="ch-figure">' + (src
            ? '<img class="ch-fullimg" src="' + esc(src) + '" alt="' + esc(e.name) + '" decoding="async">'
            : '<div class="void-note"><span class="diamond"></span><span>暂无图</span></div>') +
            (caption ? '<figcaption class="ch-cap">' + esc(caption) + '</figcaption>' : '') +
          '</figure>' +
          counter +
        '</div>' +

        /* 右：名字 + 介绍 */
        '<div class="ch-info">' +
          '<header class="ch-head">' +
            '<h2 class="ch-name" style="--name-ch:' + Math.max(4, e.name.length + 1) + '">' + esc(e.name) + '</h2>' +
          '</header>' +
          (e.bio ? '<div class="ch-bio">' + textHtml(e.bio) + '</div>' : '') +
          (e.info && e.info.length ? '<dl class="ch-facts">' + e.info.map(function (f) { return '<div class="fact-row"><dt>' + esc(f.k) + '</dt><dd>' + linkifyPlaces(f.v) + '</dd></div>'; }).join('') + '</dl>' : '') +
          (e.desc ? '<div class="ch-body ch-body-note">' + textHtml(e.desc) + '</div>' : '') +
          (e.text ? '<div class="ch-body">' + textHtml(e.text) + '</div>' : '') +
          pendingHtml(pair, e) +
        '</div>' +

      '</div>' +

      charMisc(e) + versionFold(e.id, 'char');

    $('#crumbHome').addEventListener('click', function (ev) { ev.preventDefault(); closeDetail(); });
    $('#crumbIdeo').addEventListener('click', function (ev) { ev.preventDefault(); openIdeology(ideo); });

    $$('.ch-misc-item', $('#galDetailBody')).forEach(function (el) {
      el.addEventListener('click', function () { openLightbox(el.getAttribute('data-full')); });
    });

    $$('.loc-link', $('#galDetailBody')).forEach(function (el) {
      el.addEventListener('click', function (ev) {
        if (!plainClick(ev)) return;
        ev.preventDefault(); openLocView(el.getAttribute('data-loc'), e.id);
      });
    });

    if (total > 1) {
      $('#albPrev').addEventListener('click', function () {
        if (album.idx > 0) { album.idx--; renderAlbum(pair, ideo); fitChInfo(); }
      });
      $('#albNext').addEventListener('click', function () {
        if (album.idx < total - 1) { album.idx++; renderAlbum(pair, ideo); fitChInfo(); }
      });
    }

    fitChInfo();   /* 文本量自适应初调 */
  }

  /* ===== 地点志：把 属地/身份 里的地名做成可点击链接，点开看介绍 ===== */
  function linkifyPlaces(v) {
    return String(v).split('·').map(function (part) {
      var name = part.trim();
      var key = name;
      if (typeof LOCATION_DATA !== 'undefined' && !LOCATION_DATA[key] && typeof LOCATION_ALIAS !== 'undefined' && LOCATION_ALIAS[key]) key = LOCATION_ALIAS[key];
      if (typeof LOCATION_DATA !== 'undefined' && LOCATION_DATA[key]) {
        return '<a class="loc-link" href="map.html?place=' + encodeURIComponent(key) + '" data-loc="' + esc(key) + '">' + esc(name) + '</a>';
      }
      return esc(part);
    }).join(' · ');
  }
  /* 地点志弹层：相册风，底纸按地点换（css/papers.css + js/papers.js，与人物关系页同一套纸）。
     相关角色贴成拍立得，底部去人物关系页与地图。
     预留：LOCATION_DATA[name].image（地点配图）、.scene（小场景页面链接）有值时自动显示。 */
  /* 职位：身份里去掉地名（地点志正式名、别名，以及属地里写到的段），只留职位，避免照片下有的写地点、有的写职位 */
  function charRole(c) {
    var L = typeof LOCATION_DATA !== 'undefined' ? LOCATION_DATA : {}, A = typeof LOCATION_ALIAS !== 'undefined' ? LOCATION_ALIAS : {};
    var get = function (k) { return ((c.info || []).filter(function (it) { return it.k === k; })[0] || {}).v || ''; };
    var homes = get('属地').split(/\s*[·・]\s*/);
    return get('身份').split(/\s*[·・]\s*/).filter(function (t) { return t && !L[t] && !A[t] && homes.indexOf(t) < 0; }).join(' · ');
  }
  function locPeople(name) {
    var out = [];
    if (typeof GALLERY_DATA === 'undefined') return out;
    GALLERY_DATA.forEach(function (ideo) {
      (ideo.characters || []).forEach(function (c) {
        var home = (c.info || []).filter(function (i) { return i.k === '属地'; })[0];
        if (!home) return;
        var hit = String(home.v).split('·').some(function (t) {
          t = t.trim();
          var key = (typeof LOCATION_DATA !== 'undefined' && LOCATION_DATA[t]) ? t : (typeof LOCATION_ALIAS !== 'undefined' ? LOCATION_ALIAS[t] : '');
          return key === name;
        });
        if (hit) out.push({ c: c, ideo: ideo });
      });
    });
    return out;
  }
  /* 地点志打开时锁住背后的页面：iOS 上只设 overflow:hidden 挡不住，手指碰到遮罩会滑动背景，之后滑动也一直跟着背景走 */
  var locLockY = null;
  function lockPage() {
    if (locLockY !== null) return;
    locLockY = window.scrollY || 0;
    var b = document.body.style;
    b.position = 'fixed'; b.top = -locLockY + 'px'; b.left = '0'; b.right = '0'; b.width = '100%'; b.overflow = 'hidden';
  }
  function unlockPage() {
    if (locLockY === null) return;
    var y = locLockY, b = document.body.style;
    locLockY = null;
    b.position = ''; b.top = ''; b.left = ''; b.right = ''; b.width = ''; b.overflow = '';
    var h = document.documentElement.style; h.scrollBehavior = 'auto'; // 页面设了平滑滚动，这里要瞬间回到原位
    window.scrollTo(0, y);
    h.scrollBehavior = '';
  }
  /* 浮层打开时写一条历史记录：手机返回键 / 侧滑只关浮层。
     fromPop=true 表示由返回键触发或马上要被别的记录替换，不再 history.back() */
  var lvBackPending = false;
  function closeLocView(fromPop) {
    var el = document.getElementById('locView');
    if (!el || !el.classList.contains('show')) return false;
    el.classList.remove('show');
    unlockPage();
    document.removeEventListener('keydown', locKey, true);
    if (!fromPop && history.state && history.state.lv) { lvBackPending = true; history.back(); }
    return true;
  }
  function locKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeLocView(); } }
  var locFrom = '';   // 从哪个角色的属地点进来：去人物关系页时顺带选中这个人
  function openLocView(name, fromId) {
    if (fromId !== undefined) locFrom = fromId || '';
    var L = (typeof LOCATION_DATA !== 'undefined') ? LOCATION_DATA : {};
    var d = L[name];
    if (!d) return;
    var el = document.getElementById('locView');
    if (!el) {
      el = document.createElement('div'); el.id = 'locView'; el.className = 'loc-view';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'locViewName');
      document.body.appendChild(el);
      // 手指落在卡片外的遮罩上不滚动任何东西
      el.addEventListener('touchmove', function (ev) { if (!ev.target.closest('.loc-view-card')) ev.preventDefault(); }, { passive: false });
      el.addEventListener('click', function (ev) {
        if (ev.target === el || ev.target.closest('.loc-view-x')) { closeLocView(); return; }
        var go = ev.target.closest('[data-loc]');
        if (go) { ev.preventDefault(); openLocView(go.getAttribute('data-loc')); return; }
        var ch = ev.target.closest('[data-open-ch]');
        if (ch) {
          ev.preventDefault();
          var pair = findCharacter(ch.getAttribute('data-open-ch'));
          var hadLv = !!(history.state && history.state.lv);
          closeLocView(true);
          if (pair) { replaceNext = hadLv; openCharacter(pair); }
          else if (hadLv) { lvBackPending = true; history.back(); }
        }
      });
    }
    var chain = [], seen = {}, p = d.parent;
    while (p && !seen[p]) { seen[p] = 1; chain.unshift(p); p = L[p] && L[p].parent; }
    var kids = Object.keys(L).filter(function (n) { return L[n].parent === name; });
    var people = locPeople(name);
    var q = 'release=23&place=' + encodeURIComponent(name);
    var relQ = q + (locFrom ? '&c=' + encodeURIComponent(locFrom) : '');
    var paras = String(d.desc || '').split(/\n\n+/).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
    var paper = typeof placePaper === 'function' ? placePaper(name) : 'vellum';
    el.innerHTML =
      '<article class="loc-view-card paper" data-paper="' + esc(paper) + '">' +
        '<button class="loc-view-x" type="button" aria-label="关闭">×</button>' +
        '<header class="loc-view-head">' +
          '<p class="loc-view-kicker"><span class="loc-view-kind">' + esc(d.kind || '地点') + '</span><span class="loc-view-tag">地点志</span></p>' +
          '<h3 class="loc-view-name" id="locViewName">' + esc(name) + '</h3>' +
          (chain.length ? '<nav class="loc-view-trail" aria-label="所属层级">' + chain.map(function (n) { return '<a href="#" data-loc="' + esc(n) + '">' + esc(n) + '</a>'; }).join('<i>›</i>') + '<i>›</i><span>' + esc(name) + '</span></nav>' : '') +
        '</header>' +
        (d.image ? '<figure class="loc-view-media"><img src="' + esc(d.image) + '" alt="' + esc(name) + '" loading="lazy"></figure>' : '') +
        '<div class="loc-view-desc">' + paras + '</div>' +
        (kids.length ? '<section class="loc-view-sec"><h4>下辖地点</h4><div class="loc-view-chips">' + kids.map(function (n) { return '<a href="#" data-loc="' + esc(n) + '"><b>' + esc(n) + '</b><small>' + esc(L[n].kind || '') + '</small></a>'; }).join('') + '</div></section>' : '') +
        (people.length ? '<section class="loc-view-sec"><h4>相关角色 <small>' + people.length + '</small></h4><div class="loc-view-people' + (people.length > 8 ? ' dense' : '') + '">' + people.map(function (x, i) {
          var im = x.c.images && x.c.images[0], th = im ? (typeof im === 'string' ? im : im.thumb) : '';
          var role = charRole(x.c);
          return '<a href="gallery.html?cat=character&open=' + encodeURIComponent(x.c.id) + '" data-open-ch="' + esc(x.c.id) + '" style="--pa:' + esc(mergedTheme(x.c, x.ideo).theme.accent || '#b08a4a') + ';--r:' + (((i * 37) % 7) - 3) * .7 + 'deg"' + (x.c.id === locFrom ? ' class="me"' : '') + '><span class="av">' + (th ? '<img src="' + esc(th) + '" alt="" loading="lazy">' : esc(x.c.name.slice(0, 1))) + '</span><b>' + esc(x.c.name.split(/[·・]/)[0]) + '</b><small>' + esc(role || x.ideo.name) + '</small></a>';
        }).join('') + '</div></section>' : '<section class="loc-view-sec"><h4>相关角色</h4><p class="loc-view-empty">这里还没有住进角色。</p></section>') +
        (d.scene ? '<section class="loc-view-sec"><h4>场景</h4><a class="loc-view-scene" href="' + esc(d.scene) + '">进入地点场景 →</a></section>' : '') +
        '<footer class="loc-view-actions"><a class="primary" href="relations.html?' + relQ + '">人物关系</a><a href="map.html?' + q + '">在地图上看</a></footer>' +
      '</article>';
    var src = document.getElementById('galDetailPage');
    if (src) { var cs = getComputedStyle(src), ca = cs.getPropertyValue('--ca').trim(); if (ca) { el.style.setProperty('--ca', ca); el.style.setProperty('--ca-d', ca); } }
    // 有场景图时：整层背景换成这张图的虚化版，卡片变半透明
    el.classList.toggle('has-bg', !!d.image);
    el.style.setProperty('--lv-bg', d.image ? 'url("' + new URL(d.image, location.href).href + '")' : 'none');  // 转绝对地址：变量里的相对 url 会按 css/ 目录解析
    lockPage();
    el.classList.add('show');
    el.scrollTop = 0;
    var card = el.querySelector('.loc-view-card'); if (card) card.scrollTop = 0;
    document.addEventListener('keydown', locKey, true);
    if (!(history.state && history.state.lv)) {
      try { history.pushState(Object.assign({}, history.state || {}, { lv: 1, d: histDepth() + 1 }), '', location.href); } catch (e2) {}
    }
    var x = el.querySelector('.loc-view-x'); if (x) x.focus({ preventScroll: true });
  }

  /* ===== 角色页右栏文本自适应 =====
     目标：右栏内容高度 ≤ 立绘高度（左右分栏时）。
     文本放不下就按比例缩字号（只缩不放），保底 0.72rem；
     图片加载后会再校一次（立绘高度此时才真实）。 */
  var CH_FS_MIN = 11.5;   /* px，最低保底字号 */
  function fitChInfo() {
    var layout = document.querySelector('.ch-layout');
    var info = document.querySelector('.ch-info');
    var visual = document.querySelector('.ch-visual');
    if (!layout || !info || !visual) return;
    /* 手机窄屏(<560px)左右栏仍并排，同样适用；无立绘时跳过 */
    var fig = visual.querySelector('.ch-figure');
    var img = fig && fig.querySelector('.ch-fullimg');
    if (!img) return;

    /* 变量设在右栏容器上：作者的话 / 人物介绍等所有 .ch-body 一起继承 */
    info.style.removeProperty('--body-fs');

    var tryFit = function () {
      var figH = fig.getBoundingClientRect().height;
      if (!figH || !info.scrollHeight) return;
      if (info.scrollHeight <= figH + 2) return;   /* 放得下，用默认字号 */
      var rootFs = parseFloat(getComputedStyle(document.documentElement).fontSize);
      var fs = parseFloat(getComputedStyle(info).getPropertyValue('--body-fs')) || rootFs * 0.93;
      /* 迭代逼近：缩字→重量→再缩（段距/行高非线性，一轮比例算不准），最多 12 轮 */
      for (var i = 0; i < 12; i++) {
        var ratio = figH / info.scrollHeight;
        if (ratio >= 1) break;
        fs = Math.max(CH_FS_MIN, Math.floor(fs * ratio * 20) / 20);
        info.style.setProperty('--body-fs', fs.toFixed(2) + 'px');
        if (info.scrollHeight <= figH + 2) break;  /* 放下了 */
        if (fs <= CH_FS_MIN) break;                /* 到保底：交给页面纵向滚动 */
      }
    };

    /* 立绘已缓存时高度即刻可用；否则加载完再校 */
    if (img.complete && img.naturalHeight) requestAnimationFrame(tryFit);
    else img.addEventListener('load', tryFit, { once: true });
    requestAnimationFrame(function () { requestAnimationFrame(tryFit); });
  }

  /* ============ 分类切换 ============ */
  function setCat(cat) {
    state.cat = cat;
    renderIndex();
    syncListLayer();
  }

  /* ============ 启动 ============ */
  function init() {
    $$('[data-gal-cat]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        $$('[data-gal-cat]').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        setCat(chip.dataset.galCat);
        /* 页签写进网址：可分享，刷新后停在同一页签 */
        try { var u = new URL(location.href); u.searchParams.set('cat', chip.dataset.galCat); u.searchParams.delete('open'); history.replaceState(history.state, '', u); } catch (e) {}
      });
    });
    document.addEventListener('keydown', function (e) {
      if ($('#galDetailPage').hidden) return;
      if (e.key === 'Escape') closeDetail();
      if (e.key === 'ArrowLeft') { var b1 = $('#albPrev'); if (b1 && !b1.disabled) b1.click(); }
      if (e.key === 'ArrowRight') { var b2 = $('#albNext'); if (b2 && !b2.disabled) b2.click(); }
    });

    /* 返回键（全局唯一实例，页面加载时绑定一次） */
    var backBtn = $('#detailBack');
    if (backBtn) backBtn.addEventListener('click', function () { backOut(); });

    /* 列表滚动后显示右下角「返回页首」，方便重新选首字母 */
    var topBtn = $('#galleryToTop');
    if (topBtn) {
      var syncTopBtn = function () {
        var inList = $('#galDetailPage').hidden;
        var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
        topBtn.hidden = !inList || scrollY < 120;
      };
      window.addEventListener('scroll', syncTopBtn, { passive: true });
      window.addEventListener('resize', syncTopBtn);
      topBtn.addEventListener('click', function () {
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
      syncTopBtn();
    }

    /* ---- 深链 / 初始状态：gallery.html?cat=&open=<id> ---- */
    var qs = new URLSearchParams(window.location.search);
    var qCat = qs.get('cat');

    if (qCat === 'character' || qCat === 'ideology') {
      state.cat = qCat;
      $$('[data-gal-cat]').forEach(function (c) {
        c.setAttribute('aria-pressed', c.dataset.galCat === qCat ? 'true' : 'false');
      });
    }

    /* 给当前记录打上深度 0；刷新时若停在已关掉的浮层记录上，去掉浮层标记 */
    try {
      var st0 = history.state || {};
      if (typeof st0.d !== 'number' || st0.lv) history.replaceState(Object.assign({}, st0, { d: typeof st0.d === 'number' ? st0.d : 0, lv: 0 }), '', location.href);
    } catch (e) {}

    renderIndex();
    syncListLayer();
    suppressPush = true;   // 首次进入按 URL 还原，不重复写历史
    try { resolveFromUrl(); } finally { suppressPush = false; }
    if ($('#galDetailPage').hidden) {
      var y0 = 0; try { y0 = +sessionStorage.getItem('gal-y:' + listKey()) || 0; } catch (e) {}
      restoreScroll(y0);
    }
    /* 页头高度给字母条吸顶用（手机页头两行，高度随换行变化） */
    var hdr = document.querySelector('.site-header');
    if (hdr) {
      var setH = function () { document.documentElement.style.setProperty('--hdr-h', Math.round(hdr.getBoundingClientRect().height) + 'px'); };
      setH();
      if (window.ResizeObserver) new ResizeObserver(setH).observe(hdr); else window.addEventListener('resize', setH);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
