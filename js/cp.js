/* ============================================================
   CP乱炖 · 内容展示
   只展示站主放的官方帖（js/cp-data.js，与 cp-view.html、搜索页共用），按图 / 文 / 图文筛选。
   站点没有后端，投稿功能已撤下；以后要开放投稿，需要外部表单或后端。
   ============================================================ */
(function () {
  'use strict';

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var state = {
    posts: (typeof CP_SEED_POSTS !== 'undefined' ? CP_SEED_POSTS : []).map(function (p) {
      return { id: p.id, official: !!p.official, title: p.title, body: p.body || '', images: (p.images || []).slice(), created: p.created || 0 };
    }),
    filter: 'all'   // all | image | text | mixed
  };

  /* ---------- 工具 ---------- */
  function typeOf(post) {
    var hasImg = post.images && post.images.length > 0;
    var hasTxt = !!(post.body && post.body.trim());
    if (hasImg && hasTxt) return 'mixed';
    if (hasImg) return 'image';
    return 'text';
  }
  var TYPE_LABEL = { image: '图', text: '文', mixed: '图文' };

  function fmtDate(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 列表渲染 ---------- */
  function visiblePosts() {
    var list = state.posts.filter(function (p) {
      if (state.filter === 'all') return true;
      return typeOf(p) === state.filter;
    });
    list.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
    return list;
  }

  function render() {
    var grid = $('#cpGrid');
    var empty = $('#cpEmpty');
    if (!grid) return;
    var list = visiblePosts();
    grid.innerHTML = '';
    empty.hidden = list.length > 0;

    list.forEach(function (p) {
      var t = typeOf(p);
      var card = document.createElement('article');
      card.className = 'cp-card';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', p.title);

      var coverHtml;
      if (p.images && p.images.length) {
        coverHtml = '<div class="cp-card-cover"><img src="' + p.images[0] + '" alt="" loading="lazy">' +
          (p.images.length > 1 ? '<span class="cp-count cp-card-count">' + p.images.length + ' 图</span>' : '') + '</div>';
      } else if (p.body && p.body.trim()) {
        coverHtml = '<div class="cp-card-cover text-cover"><p class="text-excerpt">' + esc(p.body.trim().slice(0, 120)) + '</p></div>';
      } else {
        coverHtml = '<div class="cp-card-cover"><span class="no-visual">CP乱炖</span></div>';
      }

      card.innerHTML =
        coverHtml +
        '<span class="cp-card-type">' + TYPE_LABEL[t] + '</span>' +
        '<div class="cp-card-body">' +
          '<h3 class="cp-card-title">' + esc(p.title) + '</h3>' +
          (t !== 'image' && p.body
            ? '<p class="cp-card-excerpt">' + esc(p.body.trim().slice(0, 60)) + '</p>'
            : '') +
          '<div class="cp-card-meta">' +
            '<span class="meta-item">' + (p.official ? '官方' : fmtDate(p.created)) + '</span>' +
            '<span class="meta-grow"></span>' +
          '</div>' +
        '</div>';

      function open() { openPostWindow(p); }
      card.addEventListener('click', open);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
      grid.appendChild(card);
    });
  }

  /* ---------- 打开帖子：同一标签跳到 cp-view.html（有真 URL，后退键能回到列表） ---------- */
  function openPostWindow(p) {
    location.href = 'cp-view.html?post=' + encodeURIComponent(p.id);
  }

  /* ---------- 筛选 ---------- */
  function initToolbar() {
    $$('[data-cp-filter]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.filter = chip.dataset.cpFilter;
        $$('[data-cp-filter]').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        render();
      });
    });
  }

  /* ---------- 启动 ---------- */
  initToolbar();
  render();
})();
