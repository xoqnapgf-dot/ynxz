/* ============================================================
   意拟小站 · 站内搜索
   检索本站自身内容：画廊（思潮释义、角色人设与资料）/ 地点志 / CP乱炖（官方帖 + 本机投稿）/ 讨论区
   数据源：js/gallery-data.js、js/locations-data.js、js/cp-data.js，以及各板块共用的 localStorage 键
   ============================================================ */
(function () {
  'use strict';

  var SOURCES = [
    {
      scope: 'cp',
      label: 'CP乱炖',
      color: '#cf6a6a',
      url: 'cp.html',
      read: function () {
        /* 官方帖（js/cp-data.js）+ 本机投稿（localStorage） */
        var arr = (typeof CP_SEED_POSTS !== 'undefined') ? CP_SEED_POSTS.slice() : [];
        try {
          var raw = localStorage.getItem('ynxz_cp_posts_v1');
          var user = raw ? JSON.parse(raw) : [];
          if (Array.isArray(user)) arr = arr.concat(user);
        } catch (e) {}
        return arr.map(function (p) {
          return {
            id: p.id,
            title: p.title || '',
            sub: p.official ? '官方' : '',
            body: p.body || '',
            images: p.images || [],
            created: p.created || 0,
            url: 'cp-view.html?post=' + encodeURIComponent(p.id)
          };
        });
      }
    },
    {
      scope: 'forum',
      label: '讨论区',
      color: '#6a93cf',
      url: 'forum.html',
      read: function () {
        try {
          var raw = localStorage.getItem('ynxz_forum_posts_v1');
          var arr = raw ? JSON.parse(raw) : [];
          return arr.map(function (p) {
            return {
              id: p.id,
              title: p.title || '',
              body: p.body || '',
              images: [],
              created: p.created,
              url: 'forum.html'
            };
          });
        } catch (e) { return []; }
      }
    },
    {
      scope: 'gallery',
      label: '画廊',
      color: '#d8b25a',
      url: 'gallery.html',
      read: function () {
        /* 画廊为静态数据（js/gallery-data.js）：意识形态 + 其下角色 */
        var DATA = (typeof GALLERY_DATA !== 'undefined') ? GALLERY_DATA : [];
        var out = [];
        DATA.forEach(function (ideo) {
          out.push({
            id: ideo.id,
            kind: 'ideology',
            title: ideo.name,
            body: ideo.desc || '',
            images: ideo.cover ? [ideo.cover] : [],
            created: 0,
            url: 'gallery.html?cat=ideology&open=' + encodeURIComponent(ideo.id)
          });
          (ideo.characters || []).forEach(function (c) {
            out.push({
              id: c.id,
              kind: 'character',
              title: c.name,
              sub: ideo.name,
              /* 人设正文在 bio，身份 / 属地在 info；思潮名也算进去，搜「安那其」能找到角色 */
              body: [ideo.name, (c.info || []).map(function (x) { return x.k + '：' + x.v; }).join('　'), c.bio, c.desc, c.text]
                .filter(Boolean).join('　').replace(/\n+/g, ' '),
              images: (c.images || []).map(function (im) {
                return typeof im === 'string' ? im : (im.thumb || im.full);
              }),
              created: 0,
              url: 'gallery.html?cat=character&open=' + encodeURIComponent(c.id)
            });
          });
        });
        return out;
      }
    },
    {
      scope: 'place',
      label: '地点志',
      color: '#5fae9a',
      url: 'map.html',
      read: function () {
        var L = (typeof LOCATION_DATA !== 'undefined') ? LOCATION_DATA : {};
        return Object.keys(L).map(function (n) {
          return {
            id: n,
            title: n,
            sub: L[n].kind || '',
            body: L[n].desc || '',
            images: L[n].image ? [L[n].image] : [],
            created: 0,
            url: 'map.html?place=' + encodeURIComponent(n)
          };
        });
      }
    }
  ];

  var state = { scope: 'all' };

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 高亮命中词 */
  function highlight(text, kw) {
    var safe = esc(text);
    if (!kw) return safe;
    var ekw = esc(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(ekw, 'gi'), function (m) {
      return '<mark>' + m + '</mark>';
    });
  }

  function fmtDate(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function searchAll(q) {
    var kw = q.trim().toLowerCase();
    var results = [];
    SOURCES.forEach(function (src) {
      if (state.scope !== 'all' && state.scope !== src.scope) return;
      src.read().forEach(function (item) {
        var titleHit = item.title.toLowerCase().indexOf(kw) !== -1;
        var bodyHit = item.body.toLowerCase().indexOf(kw) !== -1;
        if (!titleHit && !bodyHit) return;
        // 摘录：优先正文命中处前后文，否则正文开头
        var excerpt = '';
        if (bodyHit) {
          var idx = item.body.toLowerCase().indexOf(kw);
          var start = Math.max(0, idx - 24);
          excerpt = (start > 0 ? '…' : '') + item.body.slice(start, idx + kw.length + 40) + '…';
        } else {
          excerpt = item.body.slice(0, 80) + (item.body.length > 80 ? '…' : '');
        }
        results.push({
          source: src,
          item: item,
          titleHit: titleHit,
          excerpt: excerpt,
          created: item.created || 0
        });
      });
    });
    /* 标题命中排前面，其余按发布时间 */
    results.sort(function (a, b) { return (b.titleHit - a.titleHit) || (b.created - a.created); });
    return results;
  }

  function render(q) {
    var box = $('#searchResults');
    var kw = q.trim();
    if (!kw) {
      box.innerHTML = '<div class="search-hint">输入关键词，检索本站内容</div>';
      return;
    }
    var results = searchAll(kw);
    if (!results.length) {
      box.innerHTML = '<div class="void-note"><span class="diamond"></span><span>未找到相关内容</span></div>';
      return;
    }
    box.innerHTML = results.map(function (r) {
      var thumb = r.item.images && r.item.images.length
        ? '<div class="sr-thumb"><img src="' + r.item.images[0] + '" alt="" loading="lazy"></div>'
        : '';
      return (
        '<a class="sr-item" href="' + (r.item.url || r.source.url) + '" style="--src-color:' + r.source.color + '">' +
          thumb +
          '<div class="sr-main">' +
            '<div class="sr-head">' +
              '<span class="sr-source">' + r.source.label + (r.item.sub ? ' · ' + esc(r.item.sub) : '') + '</span>' +
              '<h3 class="sr-title">' + highlight(r.item.title, kw) + '</h3>' +
            '</div>' +
            (r.excerpt ? '<p class="sr-excerpt">' + highlight(r.excerpt, kw) + '</p>' : '') +
            (r.item.created ? '<div class="sr-meta"><span>' + fmtDate(r.item.created) + '</span></div>' : '') +
          '</div>' +
        '</a>'
      );
    }).join('') +
    '<p class="search-hint">共 ' + results.length + ' 条结果</p>';
  }

  function init() {
    var form = $('#siteSearchForm');
    var input = $('#siteSearchInput');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (q) writeUrl(q);
      render(q);
    });

    $$('.scope-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.scope = chip.dataset.scope;
        $$('.scope-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        var q = input.value;
        writeUrl(q);
        if (q) render(q);
      });
    });

    // 从 URL 读取初始关键词（主页搜索条跳转过来）
    var params = new URLSearchParams(window.location.search);
    var q = (params.get('q') || '').trim();
    var sc = params.get('scope');
    if (sc && $('.scope-chip[data-scope="' + sc + '"]')) {
      state.scope = sc;
      $$('.scope-chip').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.scope === sc ? 'true' : 'false'); });
    }
    if (q) {
      input.value = q;
    }
    render(q);
    /* 触屏上不自动聚焦，免得一打开就弹键盘挡住结果 */
    if (!q && !(window.matchMedia && window.matchMedia('(hover: none)').matches)) input.focus();
  }

  /* 关键词和范围写进网址：能分享，刷新后结果不变 */
  function writeUrl(q) {
    try {
      var u = new URL(location.href);
      if (q && q.trim()) u.searchParams.set('q', q.trim()); else u.searchParams.delete('q');
      if (state.scope !== 'all') u.searchParams.set('scope', state.scope); else u.searchParams.delete('scope');
      history.replaceState(null, '', u);
    } catch (err) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
