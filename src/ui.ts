// 四个页面的 DOM 渲染与交互
import { DESIGNS, MONTH_DAYS, PAPERS, PIGMENTS, RACK_CAPACITY } from './data';
import {
  Batch, benchBatch, buyPaper, buyPigment, createBatch, dayStr, deliver, designOf,
  moveToBench, moveToRack, paperOf, pigmentOf, pigmentNeed, predictExpansion,
  state, toggleAssign, toggleHire, weatherLabel,
} from './state';

function el(html: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

export function toast(msg: string): void {
  const t = document.getElementById('toast')!;
  t.textContent = msg;
  t.style.opacity = '1';
  setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

// —— 顶栏 ——
export function renderHeader(onWork: () => void): void {
  const h = document.getElementById('header')!;
  h.innerHTML = '';
  h.append(
    el(`<span class="title">腊月年画坊</span>`),
    el(`<span class="stat">腊月${dayStr(Math.min(state.day, MONTH_DAYS))} / 廿八</span>`),
    el(`<span class="stat">${weatherLabel(state.humidity)} · 湿度 ${(state.humidity * 100) | 0}%</span>`),
    el(`<span class="stat">铜钱 ${state.money} 文</span>`),
  );
  const btn = el(`<button id="work-btn" ${state.busy || state.over ? 'disabled' : ''}>${state.over ? '已封版' : state.busy ? '印刷中…' : '开工一天'}</button>`) as HTMLButtonElement;
  btn.onclick = onWork;
  h.append(btn);
}

// —— 订单页 ——
export function renderOrders(refresh: () => void): void {
  const page = document.getElementById('page-orders')!;
  page.innerHTML = '';

  const stockPanel = el(`<div class="panel"><b>成品库存</b> <span style="font-size:13px;color:#6d5c40">(上品全价 / 次品半价 / 废品只能烧火)</span><div class="card-row" style="margin-top:8px"></div></div>`);
  const row = stockPanel.querySelector('.card-row')!;
  for (const d of DESIGNS) {
    const st = state.stock[d.id] ?? { shang: 0, ci: 0, fei: 0 };
    row.append(el(`<div class="card" style="width:200px"><h3>${d.name}</h3>
      <div class="nums">上品 ${st.shang} · 次品 ${st.ci} · 废品 ${st.fei}</div></div>`));
  }
  page.append(stockPanel);

  page.append(el(`<div class="section-title">货郎的订单</div>`));
  const wrap = el(`<div class="card-row"></div>`);
  const orders = state.orders.filter(o => !o.failed || state.day <= o.deadline + 1);
  if (orders.length === 0) wrap.append(el(`<div class="panel">还没有货郎上门,过了初一会陆续来。</div>`));
  for (const o of orders) {
    const d = designOf(o.designId);
    const st = state.stock[o.designId] ?? { shang: 0, ci: 0, fei: 0 };
    const canDeliver = !o.done && !o.failed && (st.shang + st.ci) > 0;
    const card = el(`<div class="card">
      <h3>${esc(o.source)}</h3>
      <div class="sub">${d.name} · ${d.plates.length} 版套色</div>
      <div class="nums">
        要 ${o.qty} 张,已交 ${o.delivered}<br/>
        期限:腊月${dayStr(o.deadline)} ${o.done ? '· <b class="pos">已交齐</b>' : o.failed ? '· <b class="neg">已误期</b>' : ''}<br/>
        价:上品 ${o.priceShang} 文 / 次品 ${o.priceCi} 文
      </div>
    </div>`);
    if (!o.done && !o.failed) {
      const btn = el(`<button class="act" ${canDeliver ? '' : 'disabled'}>交货</button>`) as HTMLButtonElement;
      btn.onclick = () => { deliver(o.id); refresh(); };
      card.append(btn);
    }
    wrap.append(card);
  }
  page.append(wrap);
}

// —— 印案页(控制区) ——
export function renderBenchControls(refresh: () => void): void {
  const box = document.getElementById('bench-controls')!;
  box.innerHTML = '';
  const b = benchBatch();
  if (!b) { renderNewBatchForm(box, refresh); return; }

  const design = designOf(b.designId);
  const paper = paperOf(b.paperId);
  const head = el(`<div><b>${design.name}</b> · ${paper.name} · 共 ${b.count} 张 ·
    第 ${b.plateIdx + 1}/${design.plates.length} 版(${pigmentOf(design.plates[b.plateIdx]).name})
    · 已印 ${b.progress} 张 ${b.note ? `· <span class="neg">${b.note}</span>` : ''}</div>`);
  box.append(head);

  if (b.grades) {
    box.append(el(`<div style="margin-top:8px">这一茬印完了:上品 ${b.grades.shang} · 次品 ${b.grades.ci} · 废品 ${b.grades.fei}。开新批吧。</div>`));
    const btn = el(`<button class="act">揭下成品,清空印案</button>`) as HTMLButtonElement;
    btn.onclick = () => { state.batches = state.batches.filter(x => x.id !== b.id); refresh(); };
    box.append(btn);
    return;
  }

  // —— 刷色 / 压力 / 规矩 ——
  const exp = predictExpansion(b);
  const sl = el(`<div style="margin-top:8px"></div>`);
  box.append(sl);
  const mkSlider = (label: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, fmt: (v: number) => string) => {
    const row = el(`<div class="slider-row"><label>${label}</label>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${get()}">
      <span class="val">${fmt(get())}</span></div>`);
    const input = row.querySelector('input')!;
    const val = row.querySelector('.val')!;
    input.addEventListener('input', () => {
      set(parseFloat(input.value));
      val.textContent = fmt(parseFloat(input.value));
      predSpan.textContent = predText();
      refreshScene();
    });
    sl.append(row);
    return row;
  };
  const predText = () => {
    if (b.mKey === null) return '墨线版是基准,不用调规矩。';
    const e = predictExpansion(b);
    return `按现在的纸性,预计纸会胀出 横 ${e.dW.toFixed(1)}mm · 纵 ${e.dH.toFixed(1)}mm —— 规矩照着这个数调,潮天纸还会变。`;
  };
  mkSlider('刷色量', 0.6, 1.6, 0.05, () => b.settings.ink, v => b.settings.ink = v,
    v => v < 0.9 ? `${v.toFixed(2)} 偏少` : v > 1.15 ? `${v.toFixed(2)} 偏多` : `${v.toFixed(2)} 正好`);
  mkSlider('压力', 0.6, 1.5, 0.05, () => b.settings.pressure, v => b.settings.pressure = v,
    v => v < 0.85 ? `${v.toFixed(2)} 偏轻` : v > 1.25 ? `${v.toFixed(2)} 太重` : `${v.toFixed(2)} 适中`);
  mkSlider('规矩·横', -3, 3, 0.1, () => b.settings.guideX, v => b.settings.guideX = v, v => `${v.toFixed(1)}mm`);
  mkSlider('规矩·纵', -3, 3, 0.1, () => b.settings.guideY, v => b.settings.guideY = v, v => `${v.toFixed(1)}mm`);

  const predSpan = el(`<div style="font-size:13px;color:#6d5c40;margin:4px 0">${predText()}</div>`);
  box.append(predSpan);
  const autoBtn = el(`<button class="act small ghost" ${b.mKey === null ? 'disabled' : ''}>按预测调规矩</button>`) as HTMLButtonElement;
  autoBtn.onclick = () => {
    const e = predictExpansion(b);
    b.settings.guideX = Math.round(e.dW * 10) / 10;
    b.settings.guideY = Math.round(e.dH * 10) / 10;
    refresh();
  };
  box.append(autoBtn);

  // —— 伙计派活 ——
  const crewBox = el(`<div style="margin-top:10px"><b>派活:</b> </div>`);
  const hired = state.workers.filter(w => w.hired);
  if (hired.length === 0) crewBox.append(el(`<span style="font-size:13px">没雇伙计,去账房雇人。</span>`));
  for (const w of hired) {
    const on = w.assignedTo === b.id;
    const chip = el(`<span class="worker-chip ${on ? 'on' : ''}">${w.name}
      <span style="font-size:12px">手艺${(w.skill * 100) | 0} · ${w.speed}张/天</span></span>`);
    chip.onclick = () => { toggleAssign(w.id); refresh(); };
    crewBox.append(chip);
  }
  const crew = hired.filter(w => w.assignedTo === b.id);
  const need = pigmentNeed(b, Math.min(b.count - b.progress, crew.reduce((s, w) => s + w.speed, 0) || 1));
  crewBox.append(el(`<div style="font-size:13px;color:#6d5c40;margin-top:4px">
    ${crew.length > 0 ? `一天能印 ${crew.reduce((s, w) => s + w.speed, 0)} 张,这一版约需 ${pigmentOf(need.pigmentId).name} ${Math.ceil(need.grams)} 克(库存 ${Math.floor(state.pigmentStock[need.pigmentId] ?? 0)} 克)` : '点上名的伙计才会上案。'}
  </div>`));
  box.append(crewBox);

  // 下架
  if (b.progress === 0) {
    const off = el(`<button class="act small ghost" style="margin-top:8px">这摞先下架晾着</button>`) as HTMLButtonElement;
    off.onclick = () => {
      const err = moveToRack(b.id);
      if (err) toast(err);
      refresh();
    };
    box.append(off);
  }
}

function renderNewBatchForm(box: HTMLElement, refresh: () => void): void {
  box.append(el(`<div><b>开一批新活</b> <span style="font-size:13px;color:#6d5c40">纸一上案就算用掉了</span></div>`));
  const form = el(`<div></div>`);
  const designSel = el(`<select>${DESIGNS.map(d => `<option value="${d.id}">${d.name}(${d.plates.length}版)</option>`).join('')}</select>`) as HTMLSelectElement;
  const paperSel = el(`<select>${PAPERS.map(p => `<option value="${p.id}">${p.name}(存${state.paperStock[p.id] ?? 0}张)</option>`).join('')}</select>`) as HTMLSelectElement;
  const countInput = el(`<input type="number" min="50" max="600" step="10" value="200" style="width:80px">`) as HTMLInputElement;
  form.append(
    el(`<div class="form-row"><label>画样</label></div>`),
    designSel,
    el(`<div class="form-row"><label>纸</label></div>`),
    paperSel,
    el(`<div class="form-row"><label>张数</label></div>`),
    countInput,
  );
  // 重新排版面:简单起见串行排列
  form.style.display = 'flex';
  form.style.alignItems = 'center';
  form.style.gap = '8px';
  form.style.flexWrap = 'wrap';
  form.querySelectorAll('.form-row').forEach(n => ((n as HTMLElement).style.margin = '0'));
  const desc = el(`<div style="font-size:13px;color:#6d5c40;margin-top:6px"></div>`);
  const updateDesc = () => {
    const d = designOf(designSel.value);
    const p = paperOf(paperSel.value);
    desc.textContent = `${d.desc} ${p.desc}`;
  };
  designSel.onchange = updateDesc;
  paperSel.onchange = updateDesc;
  updateDesc();
  const go = el(`<button class="act">上案开批</button>`) as HTMLButtonElement;
  go.onclick = () => {
    const err = createBatch(designSel.value, paperSel.value, Math.max(50, Math.min(600, +countInput.value || 0)));
    if (err) toast(err); else refresh();
  };
  form.append(go);
  box.append(form, desc);
}

// —— 晾纸架页 ——
export function renderRack(refresh: () => void): void {
  const page = document.getElementById('page-rack')!;
  page.innerHTML = '';
  const racks = state.batches.filter(b => b.location === 'rack');
  const done = state.batches.filter(b => b.location === 'done');
  page.append(el(`<div class="section-title">晾纸架(${racks.length}/${RACK_CAPACITY})</div>`));
  const wrap = el(`<div class="card-row"></div>`);
  if (racks.length === 0) wrap.append(el(`<div class="panel">架上空着。印完一版的纸会自动上案对面的架子晾着。</div>`));
  for (const b of racks) {
    const d = designOf(b.designId);
    const p = paperOf(b.paperId);
    const wet = Math.min(1, Math.max(0, (b.moisture - 0.05) / 0.12));
    const nextPlate = b.plateIdx < d.plates.length ? pigmentOf(d.plates[b.plateIdx]).name : '—';
    const card = el(`<div class="card">
      <h3>${d.name} · ${b.count}张</h3>
      <div class="sub">${p.name} · 已印 ${b.plateIdx}/${d.plates.length} 版 · 下一版:${nextPlate}</div>
      <div class="nums">含水 ${(b.moisture * 100).toFixed(1)}%</div>
      <div class="bar ${wet > 0.5 ? '' : 'dry'}"><i style="width:${(wet * 100).toFixed(0)}%"></i></div>
    </div>`);
    const up = el(`<button class="act small">上案接着印</button>`) as HTMLButtonElement;
    up.onclick = () => {
      const err = moveToBench(b.id);
      if (err) toast(err); else refresh();
    };
    card.append(up);
    wrap.append(card);
  }
  page.append(wrap);

  if (done.length > 0) {
    page.append(el(`<div class="section-title">印完的茬</div>`));
    const wrap2 = el(`<div class="card-row"></div>`);
    for (const b of done) {
      const d = designOf(b.designId);
      wrap2.append(el(`<div class="card"><h3>${d.name}</h3>
        <div class="nums">上品 ${b.grades!.shang} · 次品 ${b.grades!.ci} · 废品 ${b.grades!.fei}</div>
        <div class="sub">已入成品库,去订单页交货。</div></div>`));
    }
    page.append(wrap2);
  }
}

// —— 账房页 ——
export function renderLedger(refresh: () => void): void {
  const page = document.getElementById('page-ledger')!;
  page.innerHTML = '';

  // 物料
  const mat = el(`<div class="panel"><b>物料</b><div class="card-row" style="margin-top:8px"></div></div>`);
  const matRow = mat.querySelector('.card-row')!;
  for (const p of PAPERS) {
    const card = el(`<div class="card" style="width:220px"><h3>${p.name}</h3>
      <div class="nums">存 ${state.paperStock[p.id] ?? 0} 张 · ${p.cost} 文/张</div></div>`);
    const buy = el(`<button class="act small">买 100 张(${p.cost * 100}文)</button>`) as HTMLButtonElement;
    buy.onclick = () => { buyPaper(p.id, 100); refresh(); };
    card.append(buy);
    matRow.append(card);
  }
  for (const p of PIGMENTS) {
    const card = el(`<div class="card" style="width:200px"><h3>${p.name}</h3>
      <div class="nums">存 ${Math.floor(state.pigmentStock[p.id] ?? 0)} 克 · ${p.costPerLiang} 文/两</div></div>`);
    const buy = el(`<button class="act small">买 5 两(${p.costPerLiang * 5}文)</button>`) as HTMLButtonElement;
    buy.onclick = () => { buyPigment(p.id, 5); refresh(); };
    card.append(buy);
    matRow.append(card);
  }
  page.append(mat);

  // 伙计
  const wk = el(`<div class="panel"><b>伙计</b><div class="card-row" style="margin-top:8px"></div></div>`);
  const wkRow = wk.querySelector('.card-row')!;
  for (const w of state.workers) {
    const card = el(`<div class="card" style="width:230px"><h3>${w.name} ${w.hired ? '<span class="pos">· 在坊</span>' : ''}</h3>
      <div class="sub">${w.desc}</div>
      <div class="nums">手艺 ${(w.skill * 100) | 0} · ${w.speed} 张/天 · 工钱 ${w.wage} 文/天</div></div>`);
    const btn = el(`<button class="act small ${w.hired ? 'ghost' : ''}">${w.hired ? '辞退' : `雇(定钱${w.wage}文)`}</button>`) as HTMLButtonElement;
    btn.onclick = () => { toggleHire(w.id); refresh(); };
    card.append(btn);
    wkRow.append(card);
  }
  page.append(wk);

  // 流水
  const rows = state.ledger.slice(0, 30).map(e =>
    `<tr><td>腊月${dayStr(e.day)}</td><td>${esc(e.text)}</td>
     <td class="num ${e.delta >= 0 ? 'pos' : 'neg'}">${e.delta >= 0 ? '+' : ''}${e.delta}</td></tr>`).join('');
  page.append(el(`<div class="panel"><b>流水账</b> <span style="float:right">余 <b>${state.money}</b> 文</span>
    <table class="ledger" style="margin-top:8px"><tr><th>日子</th><th>事项</th><th style="text-align:right">收支(文)</th></tr>${rows}</table></div>`));

  // 作坊日志
  const logPanel = el(`<div class="panel"><b>坊里的事</b><div style="margin-top:6px"></div></div>`);
  const logBox = logPanel.querySelector('div')!;
  for (const line of state.log.slice(0, 15)) logBox.append(el(`<div class="log-line">${esc(line)}</div>`));
  page.append(logPanel);
}

// —— 结算 ——
export function renderGameOver(): void {
  const div = document.getElementById('gameover')!;
  const income = state.ledger.filter(e => e.delta > 0).reduce((s, e) => s + e.delta, 0);
  const expense = -state.ledger.filter(e => e.delta < 0).reduce((s, e) => s + e.delta, 0);
  const profit = state.money - 1500;
  const fulfilled = state.orders.filter(o => o.done).length;
  const verdict = profit > 1500 ? '年货大卖,过了个肥年!' : profit > 0 ? '小有盈余,来年再挣。' : '赔了本,开春得给人打短工了。';
  div.innerHTML = `<div class="panel"><h2 style="color:var(--red-dark)">腊月廿八 · 封版结算</h2>
    <div class="nums" style="font-size:16px;line-height:2">
      订单交齐 ${fulfilled} / ${state.orders.length} 笔<br/>
      进项 ${income} 文 · 花销 ${expense} 文<br/>
      余钱 <b>${state.money}</b> 文(净${profit >= 0 ? '赚' : '赔'} ${Math.abs(profit)} 文)<br/><br/>
      <b>${verdict}</b>
    </div></div>`;
  div.classList.remove('hidden');
}

// 由 main.ts 注入,用于滑块联动 Phaser 画面
let sceneRefresher: () => void = () => {};
export function bindSceneRefresh(fn: () => void): void { sceneRefresher = fn; }
function refreshScene(): void { sceneRefresher(); }
