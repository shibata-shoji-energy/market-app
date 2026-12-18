/* スマホ版 電力市場（市場実績・稼働案件実績）
   データは非公開の場所（shibata-shoji-energy/market-data）から、スマホに登録した読み取り専用の合い鍵で読む。
   この画面のファイルには数字を入れない。 */
'use strict';
const REPO = 'shibata-shoji-energy/market-data', BR = 'main';
const MKS = [['p1', '一次調整力'], ['p3', '三次調整力②'], ['jepx', '卸電力']];
const W = ['日', '月', '火', '水', '木', '金', '土'];
const AN = a => a;   /* エリアの表示名：データの名前（東京）のまま表示する（2026-12-18 ご指示で「関東」をやめた） */
const S = { tab: 'm', mk: 'p1', area: '東北', gran: 'day', day: null, mon: null, hour: 18, mday: null,
  plant: null, pview: 'cal', pmon: null, pday: null, sheet: null, refOn: true, q: '', busy: '' };
let IDX = null, PLANT = null, CALOK = false;
const MEM = {};

/* ---------- 読み込み ---------- */
const tok = () => localStorage.getItem('mx_token') || '';
async function ghRaw(path) {
  const r = await fetch('https://api.github.com/repos/' + REPO + '/contents/data/' + path + '?ref=' + BR, {
    headers: { Authorization: 'Bearer ' + tok(), Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' },
    cache: 'no-store' });
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return r.text();
}
async function cacheGet(key) { try { const c = await caches.open('mx-data'); const r = await c.match(key); return r ? r.text() : null; } catch (e) { return null; } }
async function cachePut(key, txt) { try { const c = await caches.open('mx-data'); await c.put(key, new Response(txt)); } catch (e) { } }
async function cacheClearOld(ver) {
  try { const c = await caches.open('mx-data'); for (const k of await c.keys()) { if (!k.url.includes('v=' + encodeURIComponent(ver)) && !k.url.endsWith('/index.json')) await c.delete(k); } } catch (e) { }
}
/* index.json は毎回取りに行く（電波が無ければ前回の控え）。ほかは index の更新日時ごとに控えを持つ */
async function getText(path) {
  const ver = IDX ? IDX.updated : '';
  const key = 'https://mx.local/' + path + (path === 'index.json' ? '' : '?v=' + encodeURIComponent(ver));
  if (MEM[key]) return MEM[key];
  if (path !== 'index.json') { const c = await cacheGet(key); if (c) { MEM[key] = c; return c; } }
  try { const t = await ghRaw(path); MEM[key] = t; cachePut(key, t); return t; }
  catch (e) { const c = await cacheGet(key); if (c) { MEM[key] = c; return c; } throw e; }
}
const getJSON = async p => JSON.parse(await getText(p));
async function loadIndex() {
  IDX = await getJSON('index.json');
  cacheClearOld(IDX.updated);
}
async function loadCal() {
  if (CALOK) return;
  const [js, css] = await Promise.all([getText('cal.js'), getText('cal.css')]);
  document.getElementById('calcss').textContent = css;
  const s = document.createElement('script'); s.textContent = js; document.body.appendChild(s);
  CALOK = typeof mxCalSheet === 'function';
}

/* ---------- 表示の部品 ---------- */
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const f = (v, d) => v == null || !isFinite(v) ? '—' : v.toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d });
const yen = v => v == null ? '—' : (Math.round(v) || 0).toLocaleString('ja-JP').replace('-', '−');
const md = d => (+d.slice(5, 7)) + '/' + (+d.slice(8));
const dlong = d => (+d.slice(5, 7)) + '月' + (+d.slice(8)) + '日（' + W[new Date(d + 'T00:00:00').getDay()] + '）';
const mlong = ym => ym.slice(0, 4) + '年' + (+ym.slice(5)) + '月';
const addDay = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const addMon = (ym, n) => { let y = +ym.slice(0, 4), m = +ym.slice(5) + n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + String(m).padStart(2, '0'); };
const dim = ym => new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate();
const IC = {
  l: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  r: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  dn: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  mk: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20V4M4 20h16M7 15l4-5 4 3 5-7"/></svg>',
  pl: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="5" y="7" width="14" height="13"/><path d="M9 7V4h6v3M9 13h6"/></svg>',
  gear: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  up: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg>'
};
const tabbar = () => '<nav class="tabbar"><button data-a="tab" data-v="m" class="' + (S.tab === 'm' ? 'on' : '') + '">' + IC.mk + '市場</button>'
  + '<button data-a="tab" data-v="p" class="' + (S.tab === 'p' ? 'on' : '') + '">' + IC.pl + '稼働案件</button></nav>';
const gearBtn = () => '<button class="gear" data-a="settings" aria-label="設定">' + IC.gear + '</button>';

/* ---------- 市場実績 ---------- */
function mkInfo() { return IDX.markets[S.mk]; }
function clampMarket() {
  const r = mkInfo();
  if (!S.day || S.day > r.last || S.day < r.first) S.day = r.last;
  if (!S.mon || r.months.indexOf(S.mon) < 0) S.mon = r.last.slice(0, 7);
}
async function marketData() {
  clampMarket();
  const ym = S.gran === 'day' ? S.day.slice(0, 7) : S.mon;
  const need = [S.mk + '/' + ym + '.json', S.mk + '/months.json'];
  if (S.gran === 'day' && S.day.slice(8) === '01') { const pm = addMon(ym, -1); if (mkInfo().months.indexOf(pm) >= 0) need.push(S.mk + '/' + pm + '.json'); }
  const J = await Promise.all(need.map(p => getJSON('market/' + p)));
  return { F: J[0], M: J[1], P: J[2] || J[0] };
}
function renderMarket(D) {
  const mk = S.mk, jp = mk === 'jepx', area = S.area, mon = S.gran === 'mon', r = mkInfo();
  const unit = jp ? '円/kWh' : '円/ΔkW・30分', tu = jp ? '円/kWh' : '円/ΔkW';
  let rec, prev, period, prevOk, canPrev, canNext;
  if (!mon) {
    rec = D.F.a[area][S.day];
    const pd = addDay(S.day, -1); prev = (D.F.a[area][pd]) || (D.P.a[area] && D.P.a[area][pd]);
    period = dlong(S.day); canPrev = S.day > r.first; canNext = S.day < r.last;
  } else {
    rec = D.M.a[area][S.mon]; prev = D.M.a[area][addMon(S.mon, -1)];
    period = mlong(S.mon); canPrev = r.months.indexOf(S.mon) > 0; canNext = S.mon < r.months[r.months.length - 1];
  }
  rec = rec || {};
  const dv = rec.px != null && prev && prev.px != null ? rec.px - prev.px : null;
  const avgLabel = (jp ? 'エリアプライス ' : '') + (mon ? '月平均' : (jp ? '平均' : '平均単価'));
  const third = jp ? ['約定量', rec.q == null ? '—' : f(rec.q / 1000, 0) + '<small>GWh</small>'] : ['落札率', rec.cr == null ? '—' : f(rec.cr, 0) + '<small>%</small>'];
  /* グラフ */
  let bars = '', ticks = '', sel1 = '', sel2 = '', cls = '';
  if (!mon) {
    const H = rec.h || [], mx = Math.max(0.01, ...H.filter(v => v != null));
    H.forEach((v, h) => { bars += '<button data-a="hour" data-v="' + h + '" class="' + (h === S.hour ? 'on' : '') + '" aria-label="' + h + '時台 ' + (v == null ? 'なし' : f(v, 2)) + '"><i style="height:' + (v == null ? 0 : Math.round(v / (mx * 1.05) * 100)) + '%"></i></button>'; });
    ['0時', '3時', '6時', '9時', '12時', '15時', '18時', '21時'].forEach(t => { ticks += '<div class="t" style="flex:3 1 0">' + t + '</div>'; });
    const k = rec.k || [], h = S.hour, tt = i => { const m = i * 30; return Math.floor(m / 60) + ':' + (m % 60 ? '30' : '00'); };
    const kv = v => v == null ? (jp ? '—' : '約定なし') : f(v, 2);
    sel1 = h + '時台（' + (2 * h + 1) + '・' + (2 * h + 2) + 'コマ）'; sel2 = tt(2 * h) + '〜 ' + kv(k[2 * h]) + '<br>' + tt(2 * h + 1) + '〜 ' + kv(k[2 * h + 1]);
  } else {
    cls = ' m'; const nd = dim(S.mon), A = D.F.a[area], vals = [];
    for (let d = 1; d <= nd; d++) { const dd = S.mon + '-' + String(d).padStart(2, '0'); vals.push(A[dd] ? A[dd].px : null); }
    const mx = Math.max(0.01, ...vals.filter(v => v != null));
    const days = D.F.days; if (!S.mday || S.mday.slice(0, 7) !== S.mon || !A[S.mday]) S.mday = days[days.length - 1];
    vals.forEach((v, i) => { const dd = S.mon + '-' + String(i + 1).padStart(2, '0'); bars += '<button data-a="mday" data-v="' + dd + '" class="' + (dd === S.mday ? 'on' : '') + '" aria-label="' + (i + 1) + '日 ' + (v == null ? 'データなし' : f(v, 2)) + '"><i style="height:' + (v == null ? 0 : Math.round(v / (mx * 1.05) * 100)) + '%"></i></button>'; });
    for (let d = 1; d <= nd; d++) { const lab = d === 1 || d % 5 === 0; ticks += '<div class="' + (lab ? 't' : '') + '" style="flex:1 1 0;min-width:0">' + (lab ? d : '') + '</div>'; }
    const sr = S.mday && A[S.mday]; sel1 = S.mday ? dlong(S.mday) : ''; sel2 = sr ? '平均 ' + f(sr.px, 2) : '';
  }
  /* 主な指標 */
  let rows;
  if (!jp) {
    const rc = rec.ratio == null ? '' : (rec.ratio >= 1 ? 'neg' : 'pos');
    rows = [['募集量（コマ平均）', f(rec.bo, 1) + ' MW'], ['応札量（コマ平均）', f(rec.bid, 1) + ' MW'], ['落札量（コマ平均）', f(rec.aw, 1) + ' MW'],
      ['落札率', f(rec.cr, 1) + '%'], ['入札倍率', f(rec.ratio, 2) + ' 倍', rc], ['不足率', f(rec.shr, 1) + '%'], ['約定ゼロのコマ', (rec.zero == null ? '—' : rec.zero) + ' / ' + (rec.n || '—')]];
  } else {
    const g = v => v == null ? '—' : f(v / 1000, 0) + ' GWh';
    rows = [['システムプライス 平均', f(rec.sys, 2) + ' 円/kWh'], ['エリアプライス 平均', f(rec.px, 2) + ' 円/kWh'],
      ['約定量（全国・合計）', g(rec.q)], ['売り入札量（全国・合計）', g(rec.sell)], ['買い入札量（全国・合計）', g(rec.buy)]];
  }
  const tnote = jp ? 'JEPXは量をエリア別に公表していないため、量は全国の合計。'
    : '量は1コマあたりの平均（時間で足し合わせない）。入札倍率は 応札量÷募集量（赤：競争が強い、青：弱い）。' + (mk === 'p3' ? '三次調整力②は上限価格なし。' : '');
  return '<header class="hd"><div class="hdrow"><h1>市場実績</h1><div class="hdr">データ ' + md(r.last) + ' まで' + gearBtn() + '</div></div>'
    + '<div class="mtabs">' + MKS.map(([k, n]) => '<button class="mtab' + (k === mk ? ' on' : '') + '" data-a="mk" data-v="' + k + '">' + n + '</button>').join('') + '</div></header>'
    + '<main class="body"><div class="pad">'
    + '<div class="areas">' + IDX.areas.map(a => '<button class="pill' + (a === area ? ' on' : '') + '" data-a="area" data-v="' + a + '">' + AN(a) + '</button>').join('') + '</div>'
    + '<div class="row"><div class="seg" style="width:140px;flex-shrink:0"><button class="' + (!mon ? 'on' : '') + '" data-a="gran" data-v="day">日別</button><button class="' + (mon ? 'on' : '') + '" data-a="gran" data-v="mon">月別</button></div>'
    + '<div class="nav"><button data-a="per" data-v="-1" aria-label="前へ"' + (canPrev ? '' : ' disabled') + '>' + IC.l + '</button><b>' + period + '</b><button data-a="per" data-v="1" aria-label="次へ"' + (canNext ? '' : ' disabled') + '>' + IC.r + '</button></div></div>'
    + '<div class="card sum"><div class="lbl">' + esc(AN(area)) + '　' + MKS.find(x => x[0] === mk)[1] + '　' + avgLabel + '（' + unit + '）</div>'
    + '<div class="big"><b>' + f(rec.px, 2) + '</b><span class="' + (dv == null ? '' : dv >= 0 ? 'pos' : 'neg') + '" style="font-size:13px">' + (mon ? '前月から ' : '前日から ') + (dv == null ? '—' : (dv >= 0 ? '+' : '−') + f(Math.abs(dv), 2)) + '</span></div></div>'
    + '<div class="tiles"><div class="card tile"><div class="lbl">' + (mk === 'p3' ? '最高（上限なし）' : '最高') + '</div><b>' + f(rec.hi, 2) + '<small>' + tu + '</small></b></div>'
    + '<div class="card tile"><div class="lbl">最低</div><b>' + f(rec.lo, 2) + '<small>' + tu + '</small></b></div>'
    + '<div class="card tile"><div class="lbl">' + third[0] + '</div><b>' + third[1] + '</b></div></div>'
    + '<div class="card chart"><div class="lbl" style="display:flex;justify-content:space-between"><span>' + (mon ? '日ごとの平均単価' : '時間ごとの単価') + '</span><span>棒を押すと数字が出ます</span></div>'
    + '<div class="chsel"><b>' + sel1 + '</b><span>' + sel2 + '</span></div>'
    + '<div class="bars' + cls + '">' + bars + '</div><div class="ticks">' + ticks + '</div></div>'
    + '<h2 class="sec">' + (mon ? mlong(S.mon) : (+S.day.slice(5, 7)) + '月' + (+S.day.slice(8)) + '日') + 'の主な指標（' + esc(AN(area)) + '）</h2>'
    + '<div class="tw"><table class="t"><colgroup><col style="width:58%"><col style="width:42%"></colgroup><tr><th>指標</th><th>値</th></tr>'
    + rows.map(x => '<tr><td>' + x[0] + '</td><td class="n ' + (x[2] || '') + '">' + x[1] + '</td></tr>').join('') + '</table></div>'
    + '<div class="note">' + tnote + '</div>'
    + '</div></main>';
}

/* ---------- 稼働案件実績 ---------- */
const net = a => a ? (a[0] || 0) + (a[1] || 0) - (a[2] || 0) + (a[3] || 0) - (a[4] || 0) : null;
const uptoT = (c, d) => { const n = c && c.upto && c.upto[d]; if (n == null) return null; const m = n * 30; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const uptoLab = (c, d) => { const t = uptoT(c, d); return t == null ? '' : t + (c.est ? '時点' : 'まで'); };
const uptoShort = (c, d) => { const t = uptoT(c, d); if (t == null) return '';
  return c.est ? md(d) + ' は ' + t + ' 時点のデータです（日報をその日のうちにダウンロード）。' : md(d) + ' は ' + t + ' までのデータです（1日分そろっていません）。'; };
const pcase = () => PLANT && S.plant != null ? PLANT.cases.find(c => c.name === S.plant) : null;
function pdays(c) { return Object.keys(c.dayAmt).sort(); }
function renderPlant() {
  const c = pcase(), has = !!c;
  let lastAll = (IDX.plants || []).map(p => p.last).filter(Boolean).sort().pop() || IDX.updated.slice(0, 10);
  const ds = has ? pdays(c) : [];
  if (has) { if (!S.pday || !c.dayAmt[S.pday]) S.pday = ds[ds.length - 1]; if (!S.pmon) S.pmon = S.pday.slice(0, 7); }
  const ym = has ? S.pmon : lastAll.slice(0, 7);
  const hd = '<header class="hd"><div class="hdrow"><h1>稼働案件実績</h1><div class="hdr">' + (has ? md(ds[ds.length - 1]) + (uptoLab(c, ds[ds.length - 1]) ? ' ' + uptoLab(c, ds[ds.length - 1]) : ' まで') : '') + gearBtn() + '</div></div>'
    + '<button class="psel" data-a="psheet" aria-label="案件を選ぶ"><span style="display:flex;flex-direction:column;gap:1px"><b>' + (has ? esc(c.name) : '案件を選んでください') + '</b><span>'
    + (has ? 'エリア：' + esc(AN(c.area)) + '　/　AG：' + esc(c.ag || '—') : '押すと案件の一覧が出ます') + '</span></span><span style="color:#1f4e79;display:flex">' + IC.dn + '</span></button></header>';
  let body = '';
  if (has) body += '<div class="seg"><button class="' + (S.pview === 'cal' ? 'on' : '') + '" data-a="pview" data-v="cal">カレンダー</button><button class="' + (S.pview === 'day' ? 'on' : '') + '" data-a="pview" data-v="day">日別</button></div>';
  const head = has && c.est ? '収支（ΔkWのみ・円）' : '収支（円）';
  const sumIn = L => L.reduce((t, d) => t + (net(c.dayAmt[d]) || 0), 0);
  const ptbl = d => '<div class="tw"><table class="t"><colgroup><col style="width:58%"><col style="width:42%"></colgroup><tr><th>期間</th><th>' + head + '</th></tr>'
    + '<tr><td>選択日（' + md(d) + '）</td><td class="n ' + (net(c.dayAmt[d]) < 0 ? 'neg' : '') + '">' + yen(net(c.dayAmt[d])) + '</td></tr>'
    + '<tr><td>選択月合計</td><td class="n">' + yen(sumIn(ds.filter(x => x.slice(0, 7) === d.slice(0, 7)))) + '</td></tr>'
    + '<tr class="tot"><td>全期間</td><td class="n">' + yen(sumIn(ds)) + '</td></tr></table></div>';
  if (!has || S.pview === 'cal') {
    const first = has ? ds[0].slice(0, 7) : ym, last = has ? ds[ds.length - 1].slice(0, 7) : ym;
    const nd = dim(ym), w0 = new Date(+ym.slice(0, 4), +ym.slice(5) - 1, 1).getDay();
    let cells = '';
    for (let i = 0; i < w0; i++) cells += '<div class="cd out"></div>';
    for (let k = 1; k <= nd; k++) {
      const d = ym + '-' + String(k).padStart(2, '0'), a = has ? c.dayAmt[d] : null, wd = (w0 + k - 1) % 7, v = net(a);
      cells += '<button class="cd' + (a ? '' : ' nod') + (has && d === S.pday ? ' on' : '') + '"' + (a ? ' data-a="pday" data-v="' + d + '"' : ' disabled') + ' aria-label="' + (+ym.slice(5)) + '月' + k + '日 ' + (a ? yen(v) + '円' : 'データなし') + '">'
        + '<span class="d ' + (wd === 0 ? 'sun' : wd === 6 ? 'sat' : '') + '">' + k + '</span><span class="a ' + (v < 0 ? 'neg' : '') + '">' + (a ? yen(v) : '') + '</span><span class="u">' + (a ? uptoLab(c, d) : '') + '</span></button>';
    }
    body += '<div class="card cal"><div class="calh"><button data-a="pmon" data-v="-1" aria-label="前の月"' + (has && ym > first ? '' : ' disabled') + '>' + IC.l + '</button><b>' + mlong(ym) + '</b>'
      + '<button data-a="pmon" data-v="1" aria-label="次の月"' + (has && ym < last ? '' : ' disabled') + '>' + IC.r + '</button></div>'
      + '<div class="wk"><span class="sun">日</span><span>月</span><span>火</span><span>水</span><span>木</span><span>金</span><span class="sat">土</span></div>'
      + '<div class="cg">' + cells + '</div></div>';
    if (!has) body += '<div class="note" style="text-align:center;font-size:13px;padding:8px 0">上の「案件を選ぶ」から案件を選ぶと、金額が入ります</div>';
    else {
      const sd = S.pday.slice(0, 7) === ym ? S.pday : null;
      if (sd) body += ptbl(sd);
      const pn = ds.filter(d => d.slice(0, 7) === ym && uptoT(c, d)).map(d => uptoShort(c, d));
      if (pn.length) body += '<div class="warn">※ ' + pn.join('<br>※ ') + '</div>';
      body += '<button class="btn" data-a="share"' + (sd ? '' : ' disabled') + '>' + IC.up + '収支カレンダーを書き出し・共有</button>';
    }
  } else {
    const d = S.pday, i = ds.indexOf(d), a = c.dayAmt[d], v = net(a);
    const ng = x => x == null ? null : -x;
    body += '<div class="nav" style="flex-grow:0"><button data-a="pstep" data-v="-1" aria-label="前の日"' + (i > 0 ? '' : ' disabled') + '>' + IC.l + '</button><b style="font-size:15px">' + dlong(d) + '</b><button data-a="pstep" data-v="1" aria-label="次の日"' + (i < ds.length - 1 ? '' : ' disabled') + '>' + IC.r + '</button></div>'
      + '<div class="card daybig"><div class="lbl">この日の' + (c.est ? '収支（ΔkWのみ）' : '収支') + (uptoLab(c, d) ? '<span style="color:#c00000">（' + uptoLab(c, d) + '）</span>' : '') + '</div><b class="' + (v < 0 ? 'neg' : '') + '">' + yen(v) + '<small>円</small></b></div>'
      + '<div class="tw"><table class="t"><colgroup><col style="width:58%"><col style="width:42%"></colgroup><tr><th>内訳</th><th>金額（円）</th></tr>'
      + [['EPRX ΔkW', a[0]], ['EPRX kWh精算', a[1]], ['JEPX 売電', a[3]], ['JEPX 買電', ng(a[2]), 1], ['ペナルティ', ng(a[4]), 1]].map(x => '<tr><td>' + x[0] + '</td><td class="n ' + (x[2] && x[1] ? 'neg' : '') + '">' + yen(x[1]) + '</td></tr>').join('')
      + '<tr class="tot"><td>収支</td><td class="n ' + (v < 0 ? 'neg' : '') + '">' + yen(v) + '</td></tr></table></div>'
      + ptbl(d);
    if (c.est) body += '<div class="note">卸電力（JEPX）の売買・kWh精算・ペナルティは元データに無いため「—」。収支はΔkWの約定金額だけ（アグリゲーターの報告と同じ数字）。</div>';
    if (uptoT(c, d)) body += '<div class="warn">※ ' + uptoShort(c, d) + '</div>';
  }
  return hd + '<main class="body"><div class="pad">' + body + '</div></main>';
}
function plantSheet() {
  const q = S.q.trim();
  const L = (IDX.plants || []).filter(p => !q || p.name.indexOf(q) >= 0);
  const mon = p => { const c = PLANT.cases.find(x => x.name === p.name), ym = p.last ? p.last.slice(0, 7) : ''; return c ? Object.keys(c.dayAmt).filter(d => d.slice(0, 7) === ym).reduce((t, d) => t + (net(c.dayAmt[d]) || 0), 0) : null; };
  return '<div class="scrim" data-a="close"><div class="sheetx" data-stop="1"><div class="top"><h2>案件を選ぶ</h2><button class="close" data-a="close">閉じる</button></div>'
    + '<label class="field">案件名で探す<input id="pq" type="search" placeholder="例：鶴岡" value="' + esc(S.q) + '"></label>'
    + '<div class="plist">' + L.map(p => '<button class="pitem' + (p.name === S.plant ? ' on' : '') + '" data-a="pick" data-v="' + esc(p.name) + '"><span style="display:flex;flex-direction:column"><b>' + esc(p.name) + '</b><span>エリア：' + esc(AN(p.area)) + '　/　AG：' + esc(p.ag || '—') + '</span></span>'
      + '<span style="display:flex;flex-direction:column;text-align:right"><span style="font-size:12px;color:#5a6675">' + (p.last ? (+p.last.slice(5, 7)) + '月' : '') + '</span><span style="font-size:15px;font-weight:500">' + yen(mon(p)) + '円</span></span></button>').join('')
    + (L.length ? '' : '<div class="note">見つかりません</div>') + '</div><div class="note">案件が増えると、この一覧に並びます</div></div></div>';
}
function shareSheet() {
  const c = pcase(), d = S.pday, refOff = c.est ? !S.refOn : false;
  return '<div class="scrim" data-a="close"><div class="sheetx" data-stop="1"><div class="top"><h2>収支カレンダーを書き出し・共有</h2><button class="close" data-a="close">閉じる</button></div>'
    + '<div class="note" style="font-size:13px">PC版の日報「① 収益カレンダー（表紙）」と同じA4横1ページのPDFです（対象日：' + md(d) + '）。</div>'
    + (c.est ? '<div class="field">卸電力（JEPX）の運用の想定値<div class="seg"><button class="' + (!S.refOn ? 'on' : '') + '" data-a="ref" data-v="0" style="font-size:12px">反映しない（AG報告と同じ）</button><button class="' + (S.refOn ? 'on' : '') + '" data-a="ref" data-v="1" style="font-size:12px">反映する（参考値あり）</button></div></div>'
      + (!S.refOn ? '<div class="warn">※ 卸電力（JEPX）の収支は含みません。収支は需給調整（ΔkW）の約定金額だけです（アグリゲーターの報告と同じ数字）。</div>' : '') : '')
    + '<div class="prev" id="prev"><div class="inner" id="prevIn"></div></div>'
    + '<div class="field">ファイル名<div class="fname">' + esc(CALOK ? mxCalName(c, d, refOff) : '') + '.pdf</div></div>'
    + '<button class="btn" data-a="doshare">' + IC.up + '共有する（LINE・メールなど）</button>'
    + '<button class="btn2" data-a="dosave">PDFを保存</button></div></div>';
}
function settingsSheet() {
  return '<div class="scrim" data-a="close"><div class="sheetx" data-stop="1"><div class="top"><h2>設定</h2><button class="close" data-a="close">閉じる</button></div>'
    + '<div class="note">データの更新：' + (IDX ? esc(IDX.updated) : '—') + '</div>'
    + '<button class="btn" data-a="reload">最新のデータを読み直す</button>'
    + '<label class="field">合い鍵（読み取り専用のトークン）を入れ直す<input id="tokin" type="password" autocomplete="off" placeholder="github_pat_…"></label>'
    + '<button class="btn2" data-a="savetok">合い鍵を保存</button>'
    + '<button class="btn2" data-a="deltok" style="border-color:#c62828;color:#c62828">このスマホから合い鍵を消す</button></div></div>';
}
function setupView(err) {
  return '<header class="hd"><div class="hdrow"><h1>はじめに</h1></div></header><main class="body"><div class="pad">'
    + '<div class="card sum" style="gap:8px"><b style="font-size:15px">合い鍵（読み取り専用のトークン）を登録してください</b>'
    + '<div class="note" style="font-size:13px">市場・案件の数字は非公開の場所にあります。管理者から受け取った合い鍵を下に貼り付けて「保存して始める」を押してください。合い鍵はこのスマホの中だけに保存されます。</div></div>'
    + '<label class="field">合い鍵<input id="tokin" type="password" autocomplete="off" placeholder="github_pat_…"></label>'
    + (err ? '<div class="warn">' + esc(err) + '</div>' : '')
    + '<button class="btn" data-a="savetok">保存して始める</button></div></main>';
}

/* ---------- 画面を描く ---------- */
const app = document.getElementById('app');
/* 画面の高さに合わせる（iPhoneのホーム画面から開いたときは、上の時計の帯の下から使う） */
function fitH() {
  let h = window.innerHeight;
  app.style.height = h + 'px';
}
fitH(); window.addEventListener('resize', fitH); window.addEventListener('orientationchange', () => setTimeout(fitH, 300));
let drawing = 0;
async function draw() {
  const my = ++drawing;
  if (!tok()) { app.innerHTML = setupView(); return; }
  try {
    if (!IDX) { app.innerHTML = '<div class="msg">読み込み中…</div>'; await loadIndex(); }
    let html;
    if (S.tab === 'm') html = renderMarket(await marketData()) + tabbar();
    else { if (!PLANT) PLANT = await getJSON('plant.json'); html = renderPlant() + tabbar(); }
    if (S.sheet === 'plant') html += plantSheet();
    if (S.sheet === 'share') html += shareSheet();
    if (S.sheet === 'settings') html += settingsSheet();
    if (S.busy) html += '<div class="busy">' + esc(S.busy) + '</div>';
    if (my !== drawing) return;
    const st = app.querySelector('.body'), top = st ? st.scrollTop : 0;
    app.innerHTML = html;
    if (window.scrollY || document.documentElement.scrollTop) window.scrollTo(0, 0);
    const nb = app.querySelector('.body'); if (nb && keepScroll) nb.scrollTop = top; keepScroll = false;
    if (swipeDir && nb) { const pd = nb.querySelector('.pad'); if (pd) pd.classList.add(swipeDir === 'l' ? 'inl' : 'inr'); swipeDir = ''; }
    if (S.sheet === 'share') drawPreview();
    const pq = document.getElementById('pq'); if (pq && pqFocus) { pq.focus(); pq.setSelectionRange(pq.value.length, pq.value.length); }
  } catch (e) {
    if (e.status === 401 || e.status === 403 || e.status === 404) { app.innerHTML = setupView('合い鍵でデータを開けませんでした（' + e.status + '）。合い鍵が正しいか、期限が切れていないか確認してください。'); return; }
    app.innerHTML = '<div class="msg">データを読み込めませんでした。<br>電波の良い所で、もう一度開いてください。<br><small>' + esc(e.message) + '</small><br><br><button class="btn2" data-a="reload" style="width:auto;padding:0 20px">もう一度</button></div>';
  }
}
let keepScroll = false, pqFocus = false;
async function drawPreview() {
  const c = pcase(); if (!c) return;
  try { await loadCal(); } catch (e) { return; }
  const box = document.getElementById('prev'), inn = document.getElementById('prevIn'); if (!box || !inn) return;
  inn.innerHTML = ''; inn.style.width = '1062px';
  const sh = mxCalSheet(c, S.pday, c.est ? !S.refOn : false); inn.appendChild(sh);
  const sc = box.clientWidth / 1062; inn.style.transform = 'scale(' + sc + ')';
  box.style.height = Math.min(Math.round(sh.offsetHeight * sc) + 2, Math.round(box.clientWidth * 210 / 297)) + 'px';
  const fn = app.querySelector('.fname'); if (fn) fn.textContent = mxCalName(c, S.pday, c.est ? !S.refOn : false) + '.pdf';
}
async function makePdf() {
  const c = pcase(); await loadCal();
  if (!window.html2canvas || !window.jspdf) throw new Error('PDFの部品を読み込めませんでした（電波を確認してください）');
  let st = document.getElementById('pdfstage'); if (!st) { st = document.createElement('div'); st.id = 'pdfstage'; document.body.appendChild(st); }
  st.innerHTML = ''; const refOff = c.est ? !S.refOn : false; const sh = mxCalSheet(c, S.pday, refOff); st.appendChild(sh);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const cv = await html2canvas(sh, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let w = 281, h = w * cv.height / cv.width; if (h > 194) { h = 194; w = h * cv.width / cv.height; }
  pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 8, 8, w, h);
  st.innerHTML = '';
  const name = mxCalName(c, S.pday, refOff) + '.pdf';
  return new File([pdf.output('blob')], name, { type: 'application/pdf' });
}
function saveFile(file) {
  const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

/* ---------- 操作 ---------- */
app.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  if (b.classList.contains('scrim') && ev.target.closest('[data-stop]')) return;
  const a = b.dataset.a, v = b.dataset.v;
  switch (a) {
    case 'tab': S.tab = v; S.sheet = null; break;
    case 'mk': S.mk = v; break;
    case 'area': S.area = v; keepScroll = true; break;
    case 'gran': S.gran = v; if (v === 'mon') S.mon = S.day.slice(0, 7); else if (S.mon && S.day.slice(0, 7) !== S.mon) { const r = mkInfo(); S.day = S.mon + '-' + String(dim(S.mon)).padStart(2, '0'); if (S.day > r.last) S.day = r.last; } break;
    case 'per': { const n = +v, r = mkInfo();
      if (S.gran === 'day') { const d = addDay(S.day, n); if (d >= r.first && d <= r.last) S.day = d; }
      else { const i = r.months.indexOf(S.mon) + n; if (i >= 0 && i < r.months.length) S.mon = r.months[i]; S.mday = null; } keepScroll = true; break; }
    case 'hour': S.hour = +v; keepScroll = true; break;
    case 'mday': S.mday = v; keepScroll = true; break;
    case 'psheet': S.sheet = 'plant'; S.q = ''; break;
    case 'pick': S.plant = v; S.pday = null; S.pmon = null; S.pview = 'cal'; S.sheet = null; S.refOn = true; break;
    case 'pview': S.pview = v; if (v === 'cal') S.pmon = S.pday.slice(0, 7); break;
    case 'pday': S.pday = v; keepScroll = true; break;
    case 'pmon': { S.pmon = addMon(S.pmon, +v); const ds = pdays(pcase()).filter(d => d.slice(0, 7) === S.pmon); if (ds.length) S.pday = ds[ds.length - 1]; keepScroll = true; break; }
    case 'pstep': { const ds = pdays(pcase()), i = ds.indexOf(S.pday) + (+v); if (i >= 0 && i < ds.length) { S.pday = ds[i]; S.pmon = S.pday.slice(0, 7); } keepScroll = true; break; }
    case 'share': S.sheet = 'share'; break;
    case 'ref': S.refOn = v === '1'; break;
    case 'close': if (ev.target !== b && b.classList.contains('scrim')) return; S.sheet = null; break;
    case 'settings': S.sheet = 'settings'; break;
    case 'reload': for (const k in MEM) delete MEM[k]; IDX = null; PLANT = null; CALOK = false; S.sheet = null; break;
    case 'savetok': { const t = (document.getElementById('tokin') || {}).value || ''; if (!t.trim()) return; localStorage.setItem('mx_token', t.trim()); for (const k in MEM) delete MEM[k]; IDX = null; PLANT = null; S.sheet = null; break; }
    case 'deltok': localStorage.removeItem('mx_token'); try { await caches.delete('mx-data'); } catch (e) { } for (const k in MEM) delete MEM[k]; IDX = null; PLANT = null; S.sheet = null; break;
    case 'doshare': case 'dosave': {
      S.busy = 'PDFを作っています…'; draw();
      try {
        const file = await makePdf(); S.busy = ''; await draw();
        if (a === 'doshare' && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: file.name.replace(/\.pdf$/, '') }); } catch (e) { if (e.name !== 'AbortError') saveFile(file); }
        } else saveFile(file);
      } catch (e) { S.busy = ''; await draw(); alert(e.message); }
      return; }
    default: return;
  }
  draw();
});
window.addEventListener('focusout', () => setTimeout(() => window.scrollTo(0, 0), 50));
app.addEventListener('input', ev => { if (ev.target.id === 'pq') { S.q = ev.target.value; pqFocus = true; draw().then(() => { pqFocus = false; }); } });
window.addEventListener('resize', () => { if (S.sheet === 'share') drawPreview(); });
/* ---------- 指の操作（2026-12-11）----------
   ・どの画面でも、いちばん上を表示しているときに下へ引っ張って離すと、最新のデータを読み直す
   ・稼働案件の日別：左へ払うと次の日、右へ払うと前の日 */
const PULL = 70;
let T = null, ptrEl = null, refreshing = false;
function ptrShow(dy, txt) {
  const bd = app.querySelector('.body'); if (!bd) return;
  if (!ptrEl || !ptrEl.isConnected) { ptrEl = document.createElement('div'); ptrEl.className = 'ptr'; bd.parentNode.insertBefore(ptrEl, bd); }
  ptrEl.style.height = Math.max(0, dy) + 'px'; ptrEl.textContent = txt || '';
}
function ptrHide() { if (ptrEl) { ptrEl.remove(); ptrEl = null; } }
async function pullRefresh() {
  refreshing = true; ptrShow(44, '最新のデータを確かめています…');
  const before = IDX ? IDX.updated : '';
  for (const k in MEM) delete MEM[k];
  try { await loadIndex(); PLANT = null; } catch (e) { IDX = null; PLANT = null; }
  await draw();
  const now = IDX ? IDX.updated : '';
  ptrShow(44, now ? (now !== before ? '更新しました（' + now + '）' : '最新です（' + now + '）') : '');
  setTimeout(() => { ptrHide(); refreshing = false; }, 1200);
}
app.addEventListener('touchstart', ev => {
  if (refreshing || S.sheet || S.busy || ev.touches.length !== 1) { T = null; return; }
  const bd = ev.target.closest('.body'), t = ev.touches[0];
  T = { x: t.clientX, y: t.clientY, t: Date.now(), top: !!bd && bd.scrollTop <= 0, dir: null, dy: 0,
    swipe: !!bd && S.tab === 'p' && S.pview === 'day' && !!pcase() };
}, { passive: true });
app.addEventListener('touchmove', ev => {
  if (!T) return;
  const t = ev.touches[0], dx = t.clientX - T.x, dy = t.clientY - T.y;
  if (!T.dir && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) T.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
  if (T.dir === 'v' && T.top && dy > 0) {
    ev.preventDefault(); T.dy = dy;
    const h = Math.min(dy * 0.5, 90);
    ptrShow(h, h >= PULL * 0.5 + 10 ? '離すと最新のデータを読み直します' : '下に引っ張ると更新');
  } else if (T.dir === 'v' && T.dy) { T.dy = 0; ptrHide(); }
}, { passive: false });
app.addEventListener('touchend', ev => {
  if (!T) return;
  const t = ev.changedTouches[0], dx = t.clientX - T.x, dy = t.clientY - T.y, s = T; T = null;
  if (s.dir === 'v' && s.top && s.dy) { if (Math.min(s.dy * 0.5, 90) >= PULL * 0.5 + 10) pullRefresh(); else ptrHide(); return; }
  if (s.dir === 'h' && s.swipe && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - s.t < 800) {
    const ds = pdays(pcase()), i = ds.indexOf(S.pday) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < ds.length) { S.pday = ds[i]; S.pmon = S.pday.slice(0, 7); keepScroll = true; swipeDir = dx < 0 ? 'l' : 'r'; draw(); }
  }
}, { passive: true });
app.addEventListener('touchcancel', () => { if (T && T.dy && !refreshing) ptrHide(); T = null; });
let swipeDir = '';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
draw();
