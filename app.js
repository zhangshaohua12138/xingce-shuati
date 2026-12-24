/* 行测真题刷题 · 知几（移动端 Web App）
 * 数据来源: https://github.com/ERRRC/xingcezhenti
 * 题库：27,000+ 道真题（2016-2026），本地 chunk 按需加载
 */
(function () {
  'use strict';

  // ==================== 基础工具 ====================
  var viewEl = document.getElementById('view');
  var tabbar = document.getElementById('tabbar');
  var badgeEl = document.getElementById('wrongBadge');
  var toastEl = document.getElementById('toast');

  function $(sel, root) { return (root || document).querySelector(sel); }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.hidden = true; }, ms || 1800);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pickN(arr, n) { return shuffle(arr).slice(0, n); }

  function lsGet(key, def) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : def;
    } catch (e) { return def; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {
      // 存储满时清空最近记录重试一次
      try { localStorage.removeItem('xctb_hist_v1'); localStorage.setItem(key, JSON.stringify(val)); } catch (e2) {}
    }
  }

  var K = {
    wrong: 'xctb_wrong_v1',
    hist: 'xctb_hist_v1',
    stats: 'xctb_stats_v1',
    recent: 'xctb_recent_v1'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (sameDay) return '今天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m > 0 ? m + '分' + ('0' + s).slice(-2) + '秒' : s + '秒';
  }

  // 图片多镜像容错：jsDelivr 主站失败自动切换备用节点
  var IMG_HOSTS = [
    'https://cdn.jsdelivr.net/gh/ERRRC/xingcezhenti@main/',
    'https://gcore.jsdelivr.net/gh/ERRRC/xingcezhenti@main/',
    'https://fastly.jsdelivr.net/gh/ERRRC/xingcezhenti@main/',
    'https://raw.githubusercontent.com/ERRRC/xingcezhenti/main/'
  ];
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    var src = img.getAttribute('src') || '';
    var idx = parseInt(img.getAttribute('data-host-idx') || '0', 10);
    for (var h = idx + 1; h < IMG_HOSTS.length; h++) {
      var host = IMG_HOSTS[h];
      var i = src.indexOf('/gh/ERRRC/xingcezhenti@main/');
      var rest = null;
      if (i >= 0) rest = src.slice(i + '/gh/ERRRC/xingcezhenti@main/'.length);
      else if (src.indexOf('raw.githubusercontent.com/ERRRC/xingcezhenti/main/') >= 0) {
        rest = src.split('raw.githubusercontent.com/ERRRC/xingcezhenti/main/')[1];
      }
      if (rest) {
        img.setAttribute('data-host-idx', String(h));
        img.setAttribute('src', host + rest);
        return;
      }
    }
  }, true);

  // ==================== 数据层 ====================
  var DATA = { index: null, cache: {}, pending: {} };
  var DATA_BASE = 'data/';

  function loadIndex() {
    if (DATA.index) return Promise.resolve(DATA.index);
    if (DATA.pending.index) return DATA.pending.index;
    DATA.pending.index = fetch(DATA_BASE + 'index.json').then(function (r) {
      if (!r.ok) throw new Error('题库索引加载失败(' + r.status + ')');
      return r.json();
    }).then(function (json) {
      DATA.index = json;
      return json;
    });
    return DATA.pending.index;
  }

  function loadChunk(file) {
    if (DATA.cache[file]) return Promise.resolve(DATA.cache[file]);
    if (DATA.pending[file]) return DATA.pending[file];
    DATA.pending[file] = fetch(DATA_BASE + file).then(function (r) {
      if (!r.ok) throw new Error('题目加载失败(' + r.status + ')');
      return r.json();
    }).then(function (json) {
      DATA.cache[file] = json;
      return json;
    });
    return DATA.pending[file];
  }

  function moduleName(mid) {
    var m = (DATA.index.modules || []).filter(function (x) { return x.id === mid; })[0];
    return m ? m.name : '行测';
  }
  function moduleColor(mid) {
    var colors = { '1': '#e5484d', '2': '#f59e0b', '3': '#3f6df6', '4': '#12a06a', '5': '#7c5cff', '6': '#0ea5e9' };
    return colors[mid] || '#3f6df6';
  }
  function paperLabel(pid) {
    var p = (DATA.index.papers || [])[pid];
    if (!p) return '';
    var parts = [];
    if (p.y) parts.push(p.y + '年');
    if (p.r) parts.push(p.r);
    return parts.join(' ');
  }

  // chunk item -> 运行期题目对象
  function toQuestion(item, chunk, mid) {
    var mat = (item.m != null && chunk.mats) ? chunk.mats[item.m] : '';
    var opts = (item.o || []).map(function (html, i) {
      return { k: (item.k && item.k[i]) || String.fromCharCode(65 + i), html: html };
    });
    return {
      id: String(item.i),
      mid: mid,
      subtype: item.s || '',
      stem: item.q || '',
      mat: mat || '',
      opts: opts,
      answer: (item.a || '').toUpperCase(),
      analysis: item.an || '',
      paper: paperLabel(item.p),
      paperTitle: (DATA.index.papers[item.p] || {}).t || ''
    };
  }

  function recentIds() { return lsGet(K.recent, []); }
  function pushRecent(ids) {
    var r = recentIds().concat(ids);
    if (r.length > 400) r = r.slice(r.length - 400);
    lsSet(K.recent, r);
  }

  // 按模块/子类抽题：逐块加载，够用即止
  function pickByModule(mid, sub, count) {
    count = count || 10;
    var chunks = (DATA.index.chunks || []).filter(function (c) {
      return c.m === mid && (!sub || c.s === sub);
    });
    if (!chunks.length) return Promise.resolve([]);

    var order = shuffle(chunks).slice(0, 4);
    var pool = [];
    var recent = recentIds();
    var seen = {};

    function collect(data, mid2) {
      (data.items || []).forEach(function (it) {
        var q = toQuestion(it, data, mid2);
        if (seen[q.id]) return;
        seen[q.id] = 1;
        pool.push(q);
      });
    }

    function step(i) {
      if (i >= order.length) return Promise.resolve();
      var need = count * 2;
      var freshCount = pool.filter(function (q) { return recent.indexOf(q.id) < 0; }).length;
      if (freshCount >= need) return Promise.resolve();
      var c = order[i];
      return loadChunk(c.f).then(function (data) {
        collect(data, c.m);
        return step(i + 1);
      });
    }

    return step(0).then(function () {
      var fresh = [], old = [];
      pool.forEach(function (q) { (recent.indexOf(q.id) >= 0 ? old : fresh).push(q); });
      var out = pickN(fresh, count);
      if (out.length < count) out = out.concat(pickN(old, count - out.length));
      return out;
    });
  }

  // 随机组卷：按行测题型比例抽 10 题
  var PAPER_PLAN = [
    { m: '1', n: 1 }, { m: '2', n: 2 }, { m: '3', n: 2 },
    { m: '4', n: 1 }, { m: '5', n: 2 }, { m: '6', n: 2 }
  ];

  function pickRandomPaper(count) {
    count = count || 10;
    var plan = PAPER_PLAN.slice();
    var total = plan.reduce(function (s, x) { return s + x.n; }, 0);
    if (total !== count) {
      // 按比例缩放
      plan.forEach(function (x) { x.n = Math.max(1, Math.round(x.n * count / total)); });
    }
    var tasks = plan.map(function (p) {
      return pickByModule(p.m, '', p.n).then(function (list) { return list.slice(0, p.n); });
    });
    return Promise.all(tasks).then(function (groups) {
      var out = [];
      groups.forEach(function (g) { out = out.concat(g); });
      return shuffle(out).slice(0, count);
    });
  }

  // ==================== 统计 & 错题 ====================
  function getStats() {
    return lsGet(K.stats, { total: 0, correct: 0, byModule: {}, days: {} });
  }
  function recordAnswer(mid, correct) {
    var s = getStats();
    s.total += 1;
    if (correct) s.correct += 1;
    s.byModule[mid] = s.byModule[mid] || { t: 0, c: 0 };
    s.byModule[mid].t += 1;
    if (correct) s.byModule[mid].c += 1;
    var dk = todayKey();
    s.days[dk] = s.days[dk] || { t: 0, c: 0 };
    s.days[dk].t += 1;
    if (correct) s.days[dk].c += 1;
    lsSet(K.stats, s);
  }

  function getWrong() { return lsGet(K.wrong, []); }
  function wrongKey(q) { return q.mid + ':' + q.id; }

  function addWrong(q, userAnswer) {
    var list = getWrong();
    var key = wrongKey(q);
    var found = null;
    for (var i = 0; i < list.length; i++) if (list[i].key === key) { found = list[i]; break; }
    if (found) {
      found.times = (found.times || 1) + 1;
      found.ts = Date.now();
      found.ua = userAnswer;
    } else {
      list.unshift({
        key: key, ts: Date.now(), times: 1, ua: userAnswer,
        item: {
          id: q.id, mid: q.mid, subtype: q.subtype, stem: q.stem, mat: q.mat,
          opts: q.opts, answer: q.answer, analysis: q.analysis,
          paper: q.paper, paperTitle: q.paperTitle
        }
      });
    }
    if (list.length > 400) list = list.slice(0, 400);
    lsSet(K.wrong, list);
    updateBadge();
  }

  function removeWrong(key) {
    var list = getWrong().filter(function (x) { return x.key !== key; });
    lsSet(K.wrong, list);
    updateBadge();
  }

  function updateBadge() {
    var n = getWrong().length;
    if (n > 0) { badgeEl.hidden = false; badgeEl.textContent = n > 99 ? '99+' : String(n); }
    else badgeEl.hidden = true;
  }

  function addHistory(rec) {
    var h = lsGet(K.hist, []);
    h.unshift(rec);
    if (h.length > 60) h = h.slice(0, 60);
    lsSet(K.hist, h);
  }

  // ==================== 视图渲染 ====================
  var currentSession = null;

  function setTab(name) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === name);
    });
    document.body.classList.toggle('no-tab', name === 'quiz');
    tabbar.style.display = (name === 'quiz') ? 'none' : '';
  }

  function go(hash) { location.hash = hash; }

  // ---------- 首页 ----------
  function todayText(stats) {
    var d = new Date();
    var k = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    var t = (stats.days || {})[k];
    if (!t || !t.t) return '今天还没有练习，先来一组 10 题吧';
    return '今日已练 ' + t.t + ' 题 · 正确率 ' + Math.round(t.c / t.t * 100) + '%';
  }

  function renderHome() {
    setTab('home');
    var idx = DATA.index;
    var total = idx.count || 0;
    var mods = idx.modules || [];
    var years = (idx.papers || []).map(function (p) { return p.y; }).filter(Boolean).sort();
    var y0 = years[0] || '', y1 = years[years.length - 1] || '';
    var stats = getStats();
    var wrongCount = getWrong().length;

    var html = ''
      + '<div class="hero">'
      + '  <p class="by">知几 · 开源行测刷题</p>'
      + '  <h2>行测真题刷题</h2>'
      + '  <p>2016—2026 国考 / 省考 / 联考 / 选调真题</p>'
      + '  <div class="hero-stats">'
      + '    <div><b>' + total.toLocaleString() + '</b><span>题库总量</span></div>'
      + '    <div><b>' + (y0 ? (y0 + '-' + y1) : '') + '</b><span>覆盖年份</span></div>'
      + '    <div><b>' + (stats.total ? Math.round(stats.correct / stats.total * 100) + '%' : '—') + '</b><span>累计正确率</span></div>'
      + '  </div>'
      + '  <p class="today">' + todayText(stats) + '</p>'
      + '</div>'
      + '<div class="section">'
      + '  <div class="section-head"><h3>开始刷题</h3><span>每轮 10 题</span></div>'
      + '  <div class="mode-grid">'
      + '    <div class="mode-card" data-act="paper">'
      + '      <span class="emoji">🎲</span><b>随机组卷</b>'
      + '      <small>按题型比例抽 10 题</small>'
      + '    </div>'
      + '    <div class="mode-card" data-act="wrong-retry">'
      + '      <span class="emoji">🔁</span><b>错题重练</b>'
      + '      <small>' + (wrongCount ? '错题本 ' + wrongCount + ' 题，随时重做' : '错题本还是空的') + '</small>'
      + '    </div>'
      + '  </div>'
      + '</div>'
      + '<div class="section">'
      + '  <div class="section-head"><h3>按类型刷题</h3><span>选模块后开始</span></div>'
      + '  <div class="module-list">';

    mods.forEach(function (m) {
      var subs = (m.subs || []).slice(0, 3).map(function (s) { return s.name; }).join(' · ');
      html += ''
        + '<div class="module-item" data-act="module" data-mid="' + m.id + '">'
        + '  <div class="module-ico" style="background:' + moduleColor(m.id) + '">' + m.name.slice(0, 1) + '</div>'
        + '  <div class="info"><b>' + m.name + '</b><small>' + subs + '</small></div>'
        + '  <span class="tag gray">' + m.count + ' 题</span>'
        + '  <svg class="chev st" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'
        + '</div>';
    });

    html += ''
      + '  </div>'
      + '</div>'
      + '<p class="hint">题库与解析来自 GitHub 开源项目 ERRRC/xingcezhenti，题干、选项与解析均为真题原文；图形推理、资料分析等题目的图片来自网络 CDN，首次加载需联网。</p>';

    viewEl.innerHTML = html;
    viewEl.scrollTop = 0;

    viewEl.querySelectorAll('[data-act]').forEach(function (el) {
      el.addEventListener('click', function () {
        var act = el.getAttribute('data-act');
        if (act === 'paper') startPaper();
        else if (act === 'module') go('#/module/' + el.getAttribute('data-mid'));
        else if (act === 'wrong-retry') startWrongRetry();
      });
    });
  }

  // ---------- 模块 / 子类选择 ----------
  function renderModule(mid) {
    setTab('home');
    var mod = (DATA.index.modules || []).filter(function (m) { return m.id === mid; })[0];
    if (!mod) { go('#/home'); return; }

    var html = ''
      + '<div class="topbar">'
      + '  <button class="back-btn" data-act="back"><svg viewBox="0 0 24 24" class="st"><path d="M15 5l-7 7 7 7"/></svg>返回</button>'
      + '  <h1>' + mod.name + '</h1><span class="spacer"></span>'
      + '  <span class="tag gray">' + mod.count + ' 题</span>'
      + '</div>'
      + '<div class="section" style="margin-top:8px">'
      + '  <div class="section-head"><h3>选择题型</h3><span>不选则为全部</span></div>'
      + '  <div class="chips" id="chips">'
      + '    <div class="chip active" data-sub="">全部<small>' + mod.count + '</small></div>';

    (mod.subs || []).forEach(function (s) {
      html += '<div class="chip" data-sub="' + s.name + '">' + s.name + '<small>' + s.count + '</small></div>';
    });

    html += ''
      + '  </div>'
      + '</div>'
      + '<div class="section">'
      + '  <div class="mode-grid">'
      + '    <div class="mode-card" data-act="start" data-count="10"><span class="emoji">✏️</span><b>练 10 题</b><small>快速一组，约 8 分钟</small></div>'
      + '    <div class="mode-card" data-act="start" data-count="20"><span class="emoji">📚</span><b>练 20 题</b><small>专项强化，约 15 分钟</small></div>'
      + '  </div>'
      + '</div>'
      + '<p class="hint">同一题型下会从不同年份、不同省份的真题中随机抽题，已做过的题目会被优先避开。</p>';

    viewEl.innerHTML = html;
    viewEl.scrollTop = 0;

    var activeSub = '';
    viewEl.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        viewEl.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
        activeSub = c.getAttribute('data-sub') || '';
      });
    });
    viewEl.querySelectorAll('[data-act="back"]').forEach(function (b) {
      b.addEventListener('click', function () { go('#/home'); });
    });
    viewEl.querySelectorAll('[data-act="start"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = parseInt(b.getAttribute('data-count'), 10) || 10;
        startModule(mid, activeSub, n);
      });
    });
  }

  // ---------- 启动一轮练习 ----------
  function showLoading(text) {
    viewEl.innerHTML = '<div class="loading"><div class="spinner"></div><div>' + (text || '正在准备题目…') + '</div></div>';
  }

  function startModule(mid, sub, count) {
    setTab('quiz');
    showLoading();
    pickByModule(mid, sub, count).then(function (list) {
      if (!list.length) { toast('该题型暂时没有题目'); go('#/home'); return; }
      beginSession(list, {
        mode: 'module',
        title: moduleName(mid) + (sub ? ' · ' + sub : ''),
        mid: mid,
        sub: sub || ''
      });
    }).catch(function (e) {
      viewEl.innerHTML = '<div class="empty"><div class="ico">😥</div><p>' + e.message + '</p><small>请检查网络后重试</small></div>';
    });
  }

  function startPaper() {
    setTab('quiz');
    showLoading('正在随机组卷…');
    pickRandomPaper(10).then(function (list) {
      if (!list.length) { toast('题目加载失败'); go('#/home'); return; }
      beginSession(list, { mode: 'paper', title: '随机组卷' });
    }).catch(function (e) {
      viewEl.innerHTML = '<div class="empty"><div class="ico">😥</div><p>' + e.message + '</p><small>请检查网络后重试</small></div>';
    });
  }

  function startWrongRetry() {
    var list = getWrong();
    if (!list.length) { toast('错题本还是空的，先去刷题吧'); return; }
    var picked = pickN(list, Math.min(10, list.length));
    var qs = picked.map(function (w) {
      var it = w.item;
      return {
        id: it.id, mid: it.mid, subtype: it.subtype, stem: it.stem, mat: it.mat,
        opts: it.opts, answer: it.answer, analysis: it.analysis,
        paper: it.paper, paperTitle: it.paperTitle
      };
    });
    beginSession(qs, { mode: 'wrong', title: '错题重练' });
  }

  function beginSession(questions, meta) {
    currentSession = {
      qs: questions,
      idx: 0,
      answers: [],
      meta: meta,
      startAt: Date.now(),
      answered: false,
      picked: []
    };
    pushRecent(questions.map(function (q) { return q.id; }));
    renderQuiz();
  }

  // ---------- 答题页 ----------
  function renderQuiz() {
    var s = currentSession;
    if (!s) { go('#/home'); return; }
    var q = s.qs[s.idx];
    var total = s.qs.length;
    var multi = q.answer.length > 1;
    var done = s.answered;

    var html = ''
      + '<div class="quiz-head">'
      + '  <button class="icon-btn" data-act="exit"><svg viewBox="0 0 24 24" class="st"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'
      + '  <div class="progress"><i style="width:' + Math.round((s.idx) / total * 100) + '%"></i></div>'
      + '  <div class="counter">' + (s.idx + 1) + '/' + total + '</div>'
      + '</div>'
      + '<div class="q-meta">'
      + '  <span class="tag">' + moduleName(q.mid) + (q.subtype ? ' · ' + q.subtype : '') + '</span>'
      + (q.paper ? '<span class="tag gray">' + q.paper + '</span>' : '')
      + (multi ? '<span class="tag multi">多选题</span>' : '')
      + '</div>';

    if (q.mat) {
      var matLong = stripTags(q.mat).length > 200 || q.mat.indexOf('<img') >= 0;
      html += '<div class="material-box">'
        + '<div class="material' + (!s.matOpen && matLong ? ' collapsed' : '') + '">'
        + '<h4>材料</h4>' + q.mat + '</div>'
        + (matLong ? '<button class="fold" data-act="fold">' + (s.matOpen ? '收起材料' : '展开全部材料') + '</button>' : '')
        + '</div>';
    }

    html += '<div class="q-stem">' + q.stem + '</div>';
    html += '<div class="opts" id="opts">';
    q.opts.forEach(function (o) {
      var cls = 'opt';
      if (done) {
        cls += ' locked';
        if (q.answer.indexOf(o.k) >= 0) cls += ' correct';
        else if (s.picked.indexOf(o.k) >= 0) cls += ' wrong';
      } else if (s.picked.indexOf(o.k) >= 0) {
        cls += ' picked';
      }
      html += '<div class="' + cls + '" data-k="' + o.k + '">'
        + '<div class="key">' + o.k + '</div><div class="txt">' + o.html + '</div></div>';
    });
    html += '</div>';

    if (done) {
      var ok = isCorrect(q, s.picked);
      html += '<div class="feedback">'
        + '<div class="fb-head ' + (ok ? 'ok' : 'bad') + '"><span class="dot"></span>' + (ok ? '回答正确' : '回答错误') + '</div>'
        + '<div class="analysis">'
        + '<div class="answer-line"><span>正确答案 <b>' + q.answer.split('').join(' ') + '</b></span>'
        + '<span>你的答案 <b>' + (s.picked.length ? s.picked.join(' ') : '未作答') + '</b></span></div>'
        + '<h5>解析</h5>' + (q.analysis || '<p>本题暂无解析。</p>')
        + '</div></div>';
    }

    var last = (s.idx === total - 1);
    var btn = '';
    if (done) {
      btn = '<button class="btn" data-act="next">' + (last ? '查看结果' : '下一题') + '</button>';
    } else if (multi) {
      btn = '<button class="btn" data-act="submit"' + (s.picked.length ? '' : ' disabled') + '>确认答案</button>';
    } else {
      btn = '<button class="btn ghost" data-act="next">跳过本题</button>';
    }

    html += '<div style="height:96px"></div>';
    html += '<div class="action-bar">' + btn + '</div>';
    viewEl.innerHTML = html;
    window.scrollTo(0, 0);

    // 交互
    viewEl.querySelectorAll('.opt').forEach(function (el) {
      el.addEventListener('click', function () {
        if (s.answered) return;
        var k = el.getAttribute('data-k');
        if (multi) {
          var i = s.picked.indexOf(k);
          if (i >= 0) s.picked.splice(i, 1); else s.picked.push(k);
          renderQuiz();
        } else {
          s.picked = [k];
          submitAnswer();
        }
      });
    });
    viewEl.querySelectorAll('[data-act]').forEach(function (el) {
      var act = el.getAttribute('data-act');
      if (act === 'exit') el.addEventListener('click', function () { confirmExit(); });
      if (act === 'fold') el.addEventListener('click', function () { s.matOpen = !s.matOpen; renderQuiz(); });
      if (act === 'submit') el.addEventListener('click', function () { submitAnswer(); });
      if (act === 'next') el.addEventListener('click', function () { nextQuestion(); });
    });
  }

  function isCorrect(q, picked) {
    if (!picked || !picked.length) return false;
    var a = q.answer.split('').sort().join('');
    var b = picked.slice().sort().join('');
    return a === b;
  }

  function submitAnswer() {
    var s = currentSession;
    if (!s || s.answered) return;
    var q = s.qs[s.idx];
    if (!s.picked.length) { toast('请先选择答案'); return; }
    s.answered = true;
    var ok = isCorrect(q, s.picked);
    s.answers.push({ q: q, picked: s.picked.slice(), ok: ok });
    recordAnswer(q.mid, ok);
    if (!ok) {
      addWrong(q, s.picked.join(''));
    } else if (s.meta.mode === 'wrong') {
      removeWrong(wrongKey(q));
      toast('已答对，自动移出错题本');
    }
    renderQuiz();
    // 滚动到解析
    setTimeout(function () {
      var fb = document.querySelector('.feedback');
      if (fb) {
        var top = fb.getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    }, 60);
  }

  function nextQuestion() {
    var s = currentSession;
    if (!s) return;
    if (s.idx < s.qs.length - 1) {
      s.idx += 1;
      s.answered = false;
      s.picked = [];
      s.matOpen = false;
      renderQuiz();
    } else {
      finishSession();
    }
  }

  function confirmExit() {
    var s = currentSession;
    if (!s) { go('#/home'); return; }
    if (s.answers.length && s.answers.length < s.qs.length) {
      if (!window.confirm('当前练习还没做完，确定退出吗？已答题目会记入统计。')) return;
    }
    currentSession = null;
    go('#/home');
  }

  function finishSession() {
    var s = currentSession;
    var total = s.qs.length;
    var correct = s.answers.filter(function (a) { return a.ok; }).length;
    var used = (Date.now() - s.startAt) / 1000;
    addHistory({
      ts: Date.now(), mode: s.meta.mode, title: s.meta.title,
      total: total, correct: correct, used: Math.round(used)
    });
    renderResult(s, correct, total, used);
  }

  // ---------- 结果页 ----------
  function renderResult(s, correct, total, used) {
    setTab('home');
    var wrong = total - correct;
    var rate = Math.round(correct / total * 100);
    var r = 80, C = 2 * Math.PI * r;
    var p = correct / total;

    var verdict = rate === 100 ? '全对，状态在线！'
      : rate >= 80 ? '发挥不错，继续保持'
      : rate >= 60 ? '基本掌握，错题要复盘'
      : '还有提升空间，建议看解析';

    var html = ''
      + '<div class="topbar"><h1>本轮成绩</h1><span class="spacer"></span>'
      + '<span class="tag gray">' + s.meta.title + '</span></div>'
      + '<div class="result-card">'
      + '  <div class="donut">'
      + '    <svg width="190" height="190" viewBox="0 0 190 190">'
      + '      <circle cx="95" cy="95" r="' + r + '" fill="none" stroke="#eef1f7" stroke-width="18"/>'
      + (correct > 0 ? '<circle cx="95" cy="95" r="' + r + '" fill="none" stroke="#12a06a" stroke-width="18" stroke-linecap="round" stroke-dasharray="' + (C * p) + ' ' + C + '"/>' : '')
      + (wrong > 0 ? '<circle cx="95" cy="95" r="' + r + '" fill="none" stroke="#e5484d" stroke-width="18" stroke-linecap="round" stroke-dasharray="' + (C * (1 - p)) + ' ' + C + '" stroke-dashoffset="' + (-C * p) + '"/>' : '')
      + '    </svg>'
      + '    <div class="center"><b>' + rate + '%</b><span>正确率</span></div>'
      + '  </div>'
      + '  <div class="legend">'
      + '    <div><i style="background:#12a06a"></i>答对 <b>' + correct + '</b></div>'
      + '    <div><i style="background:#e5484d"></i>答错 <b>' + wrong + '</b></div>'
      + '  </div>'
      + '  <div class="result-meta">'
      + '    <div><b>' + total + '</b><span>总题数</span></div>'
      + '    <div><b>' + fmtDuration(used) + '</b><span>用时</span></div>'
      + '    <div><b>' + (total ? (used / total).toFixed(1) + 's' : '—') + '</b><span>平均每题</span></div>'
      + '  </div>'
      + '  <div class="verdict">' + verdict + '</div>'
      + '</div>'
      + '<div class="section">'
      + '  <div class="section-head"><h3>答题详情</h3><span>点击查看解析</span></div>'
      + '  <div class="rows">';

    s.qs.forEach(function (q, i) {
      var ans = s.answers[i];
      var ok = ans && ans.ok;
      html += '<div class="row" data-i="' + i + '">'
        + '<div class="idx ' + (ok ? 'ok' : 'bad') + '">' + (i + 1) + '</div>'
        + '<div class="body"><div class="t">' + stripTags(q.stem).slice(0, 60) + '</div>'
        + '<div class="meta"><em>' + moduleName(q.mid) + (q.subtype ? ' · ' + q.subtype : '') + '</em>'
        + '<span>' + (ok ? '答对' : '答错') + '</span>'
        + '<span>正确答案 ' + q.answer + '</span></div></div>'
        + '</div>';
    });

    html += '  </div></div>'
      + '<div class="section"><div class="btn-row">'
      + '  <button class="btn ghost" data-act="home">返回首页</button>'
      + '  <button class="btn" data-act="again">再来一组</button>'
      + '</div></div>'
      + '<div style="height:20px"></div>';

    viewEl.innerHTML = html;
    window.scrollTo(0, 0);

    viewEl.querySelectorAll('.row').forEach(function (row) {
      row.addEventListener('click', function () {
        var i = parseInt(row.getAttribute('data-i'), 10);
        var q = s.qs[i];
        var ans = s.answers[i];
        showQuestionModal(q, ans ? ans.picked : []);
      });
    });
    viewEl.querySelectorAll('[data-act]').forEach(function (el) {
      var act = el.getAttribute('data-act');
      if (act === 'home') el.addEventListener('click', function () { currentSession = null; go('#/home'); });
      if (act === 'again') el.addEventListener('click', function () {
        var mode = s.meta.mode, mid = s.meta.mid;
        currentSession = null;
        if (mode === 'paper') startPaper();
        else if (mode === 'wrong') startWrongRetry();
        else startModule(mid, s.meta.sub || '', s.qs.length);
      });
    });
  }

  function stripTags(html) {
    var tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    return (tmp.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // ---------- 题目详情弹层（结果页 / 错题本共用） ----------
  function showQuestionModal(q, picked) {
    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:200;background:#f4f5f9;overflow:auto;'
      + 'padding:calc(12px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));';
    var html = '<div class="topbar" style="padding-top:0">'
      + '<button class="back-btn" data-close><svg viewBox="0 0 24 24" class="st"><path d="M15 5l-7 7 7 7"/></svg>返回</button>'
      + '<span class="spacer"></span><span class="tag gray">' + moduleName(q.mid) + '</span></div>';
    if (q.mat) {
      var ml = stripTags(q.mat).length > 200 || q.mat.indexOf('<img') >= 0;
      html += '<div class="material-box"><div class="material' + (ml ? ' collapsed' : '') + '">'
        + '<h4>材料</h4>' + q.mat + '</div>'
        + (ml ? '<button class="fold" data-fold>展开全部材料</button>' : '') + '</div>';
    }
    html += '<div class="q-stem">' + q.stem + '</div><div class="opts">';
    q.opts.forEach(function (o) {
      var cls = 'opt locked';
      if (q.answer.indexOf(o.k) >= 0) cls += ' correct';
      else if (picked.indexOf(o.k) >= 0) cls += ' wrong';
      html += '<div class="' + cls + '"><div class="key">' + o.k + '</div><div class="txt">' + o.html + '</div></div>';
    });
    html += '</div><div class="feedback"><div class="analysis">'
      + '<div class="answer-line"><span>正确答案 <b>' + q.answer.split('').join(' ') + '</b></span>'
      + (picked && picked.length ? '<span>你的答案 <b>' + picked.join(' ') + '</b></span>' : '')
      + '</div><h5>解析</h5>' + (q.analysis || '<p>本题暂无解析。</p>') + '</div></div>';
    overlay.innerHTML = html;
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    function close() {
      document.body.style.overflow = '';
      overlay.remove();
    }
    overlay.querySelector('[data-close]').addEventListener('click', close);
    var foldBtn = overlay.querySelector('[data-fold]');
    if (foldBtn) {
      foldBtn.addEventListener('click', function () {
        var box = overlay.querySelector('.material');
        var collapsed = box.classList.toggle('collapsed');
        foldBtn.textContent = collapsed ? '展开全部材料' : '收起材料';
      });
    }
  }

  // ---------- 错题本 ----------
  function renderWrong() {
    setTab('wrong');
    var list = getWrong();
    var html = ''
      + '<div class="topbar"><h1>错题本</h1><span class="spacer"></span>'
      + (list.length ? '<span class="tag gray">' + list.length + ' 题</span>' : '')
      + '</div>';

    if (!list.length) {
      html += '<div class="empty"><div class="ico">📕</div><p>还没有错题</p>'
        + '<small>答错的题会自动收进这里，随时回看题目、答案和解析</small></div>'
        + '<div class="section"><button class="btn ghost" data-act="go-home">去刷题</button></div>';
    } else {
      html += '<div class="section" style="margin-top:6px">'
        + '<div class="btn-row">'
        + '  <button class="btn" data-act="retry">错题重练（' + Math.min(10, list.length) + ' 题）</button>'
        + '</div></div>'
        + '<div class="section"><div class="section-head"><h3>全部错题</h3>'
        + '<span>按时间倒序</span></div><div class="rows">';
      list.forEach(function (w, i) {
        var it = w.item;
        html += '<div class="row" data-key="' + w.key + '">'
          + '<div class="idx bad">' + (i + 1) + '</div>'
          + '<div class="body"><div class="t">' + stripTags(it.stem).slice(0, 70) + '</div>'
          + '<div class="meta"><em>' + moduleName(it.mid) + (it.subtype ? ' · ' + it.subtype : '') + '</em>'
          + '<span>' + fmtTime(w.ts) + '</span>'
          + (w.times > 1 ? '<span>错 ' + w.times + ' 次</span>' : '')
          + '<span>答案 ' + it.answer + '</span></div></div>'
          + '</div>';
      });
      html += '</div></div>'
        + '<div class="section"><button class="btn danger" data-act="clear">清空错题本</button></div>';
    }

    html += '<p class="hint">错题本保存在本机浏览器中，换设备或清理缓存后不会同步。</p>';
    viewEl.innerHTML = html;
    window.scrollTo(0, 0);

    viewEl.querySelectorAll('.row').forEach(function (row) {
      row.addEventListener('click', function () {
        var key = row.getAttribute('data-key');
        var w = getWrong().filter(function (x) { return x.key === key; })[0];
        if (!w) return;
        showQuestionModal(w.item, w.ua ? w.ua.split('') : []);
      });
    });
    viewEl.querySelectorAll('[data-act]').forEach(function (el) {
      var act = el.getAttribute('data-act');
      if (act === 'go-home') el.addEventListener('click', function () { go('#/home'); });
      if (act === 'retry') el.addEventListener('click', function () { startWrongRetry(); });
      if (act === 'clear') el.addEventListener('click', function () {
        if (window.confirm('确定清空全部 ' + list.length + ' 道错题吗？此操作不可恢复。')) {
          lsSet(K.wrong, []);
          updateBadge();
          renderWrong();
          toast('错题本已清空');
        }
      });
    });
  }

  // ---------- 记录 / 统计 ----------
  function renderStats() {
    setTab('stats');
    var s = getStats();
    var hist = lsGet(K.hist, []);
    var rate = s.total ? Math.round(s.correct / s.total * 100) : 0;
    var days = Object.keys(s.days || {}).sort().reverse();
    var today = s.days[todayKey()] || { t: 0, c: 0 };

    var html = ''
      + '<div class="topbar"><h1>我的记录</h1><span class="spacer"></span></div>'
      + '<div class="stat-grid">'
      + '  <div class="stat-box"><b>' + s.total + '</b><span>累计答题</span></div>'
      + '  <div class="stat-box"><b>' + rate + '%</b><span>总正确率</span></div>'
      + '  <div class="stat-box"><b>' + today.t + '</b><span>今日答题</span></div>'
      + '</div>';

    var mods = (DATA.index.modules || []);
    var hasModule = mods.some(function (m) { return (s.byModule[m.id] || {}).t; });
    if (hasModule) {
      html += '<div class="bar-list"><div class="section-head"><h3>各模块正确率</h3></div>';
      mods.forEach(function (m) {
        var b = s.byModule[m.id];
        if (!b || !b.t) return;
        var pct = Math.round(b.c / b.t * 100);
        html += '<div class="bar-item">'
          + '<div class="l"><span>' + m.name + '</span><span><b>' + pct + '%</b> · ' + b.t + ' 题</span></div>'
          + '<div class="bar-track"><i style="width:' + pct + '%"></i></div>'
          + '</div>';
      });
      html += '</div>';
    }

    html += '<div class="section"><div class="section-head"><h3>练习记录</h3><span>' + hist.length + ' 次</span></div>';
    if (!hist.length) {
      html += '<div class="empty" style="padding:36px 20px"><div class="ico">🗂</div><p>还没有练习记录</p></div>';
    } else {
      html += '<div class="rows">';
      hist.forEach(function (h) {
        var pct = h.total ? Math.round(h.correct / h.total * 100) : 0;
        html += '<div class="row" style="cursor:default">'
          + '<div class="idx ' + (pct >= 60 ? 'ok' : 'bad') + '">' + pct + '</div>'
          + '<div class="body"><div class="t">' + h.title + '</div>'
          + '<div class="meta"><span>' + fmtTime(h.ts) + '</span>'
          + '<span>答对 ' + h.correct + '/' + h.total + '</span>'
          + '<span>' + fmtDuration(h.used) + '</span></div></div>'
          + '</div>';
      });
      html += '</div>';
    }
    html += '</div>'
      + '<p class="hint">题库共 ' + (DATA.index.count || 0) + ' 题，来自 GitHub 开源项目 ERRRC/xingcezhenti（2016—2026 年行测真题）。</p>';

    viewEl.innerHTML = html;
    window.scrollTo(0, 0);
  }

  // ==================== 路由 ====================
  function route() {
    var hash = location.hash || '#/home';
    var parts = hash.replace(/^#\/?/, '').split('/');

    if (!DATA.index) {
      viewEl.innerHTML = '<div class="loading"><div class="spinner"></div><div>正在加载题库…</div></div>';
      loadIndex().then(function () {
        updateBadge();
        route();
      }).catch(function (e) {
        viewEl.innerHTML = '<div class="empty"><div class="ico">😥</div><p>题库加载失败</p><small>' + e.message + '</small></div>';
      });
      return;
    }

    switch (parts[0]) {
      case 'home': renderHome(); break;
      case 'module': renderModule(parts[1]); break;
      case 'quiz': if (currentSession) renderQuiz(); else renderHome(); break;
      case 'wrong': renderWrong(); break;
      case 'stats': renderStats(); break;
      default: renderHome();
    }
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('load', function () { updateBadge(); route(); });
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    updateBadge();
    route();
  }
})();
