// 经营逻辑:游戏状态、日循环、批次流转、账目
import { DESIGNS, MONTH_DAYS, ORDER_DEFS, OrderDef, PAPERS, PIGMENTS, RACK_CAPACITY, START_MONEY, WORKER_POOL, WorkerDef } from './data';
import { dryOvernight, expansionMm, gradeSheet, mEq, SheetRecord, waterUptake } from './sim/physics';
import { runPass } from './sim/runSim';

export interface WorkerState extends WorkerDef {
  hired: boolean;
  assignedTo: number | null; // batch id
}

export interface Batch {
  id: number;
  designId: string;
  paperId: string;
  count: number;
  plateIdx: number;       // 下一块要印的版
  progress: number;       // 本版已印张数
  moisture: number;       // 平均含水率
  mKey: number | null;    // 墨线版印刷时的含水率
  sheets: SheetRecord[];  // 每张纸每版的记录
  location: 'rack' | 'bench' | 'done';
  settings: { ink: number; pressure: number; guideX: number; guideY: number };
  grades: { shang: number; ci: number; fei: number } | null;
  note: string;
}

export interface Order extends OrderDef {
  id: number;
  delivered: number;
  done: boolean;
  failed: boolean;
}

export interface LedgerEntry { day: number; text: string; delta: number }

export interface GameState {
  day: number;
  humidity: number;
  money: number;
  paperStock: Record<string, number>;
  pigmentStock: Record<string, number>; // 克
  workers: WorkerState[];
  batches: Batch[];
  orders: Order[];
  stock: Record<string, { shang: number; ci: number; fei: number }>;
  ledger: LedgerEntry[];
  log: string[];
  over: boolean;
  nextBatchId: number;
  busy: boolean; // 开工推演中
}

export const state: GameState = {
  day: 1,
  humidity: 0.55,
  money: START_MONEY,
  paperStock: { maobian: 300, fenglian: 100, xuan: 0 },
  pigmentStock: { mo: 400, zhu: 300, teng: 250, lv: 250, qing: 200, tao: 100 },
  workers: WORKER_POOL.map(w => ({ ...w, hired: w.id === 'agui' || w.id === 'shitou', assignedTo: null })),
  batches: [],
  orders: [],
  stock: {},
  ledger: [],
  log: [],
  over: false,
  nextBatchId: 1,
  busy: false,
};

export function designOf(id: string) { return DESIGNS.find(d => d.id === id)!; }
export function paperOf(id: string) { return PAPERS.find(p => p.id === id)!; }
export function pigmentOf(id: string) { return PIGMENTS.find(p => p.id === id)!; }
export function benchBatch(): Batch | undefined { return state.batches.find(b => b.location === 'bench'); }

export function weatherLabel(h: number): string {
  return h < 0.4 ? '天燥' : h < 0.65 ? '平和' : '天潮';
}

function say(msg: string) {
  state.log.unshift(`腊月${dayStr(state.day)} · ${msg}`);
  if (state.log.length > 60) state.log.pop();
}

export function dayStr(d: number): string {
  const names = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
    '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
    '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八'];
  return names[d - 1] ?? `${d}`;
}

function ledger(text: string, delta: number) {
  state.ledger.unshift({ day: state.day, text, delta });
  state.money += delta;
}

// —— 开新批 ——
export function createBatch(designId: string, paperId: string, count: number): string | null {
  if (benchBatch()) return '印案上还有活,先印完或下架。';
  if ((state.paperStock[paperId] ?? 0) < count) return '纸不够,去账房买些。';
  state.paperStock[paperId] -= count;
  const b: Batch = {
    id: state.nextBatchId++,
    designId, paperId, count,
    plateIdx: 0, progress: 0,
    moisture: mEq(state.humidity),
    mKey: null,
    sheets: [],
    location: 'bench',
    settings: { ink: 1.0, pressure: 1.0, guideX: 0, guideY: 0 },
    grades: null,
    note: '',
  };
  state.batches.push(b);
  say(`开批:${designOf(designId).name} ${count} 张(${paperOf(paperId).name}),上案。`);
  return null;
}

// 批次上案(从晾纸架)
export function moveToBench(batchId: number): string | null {
  if (benchBatch()) return '印案上还有活。';
  const b = state.batches.find(x => x.id === batchId);
  if (!b || b.location !== 'rack') return '这批不在架上。';
  b.location = 'bench';
  b.note = '';
  return null;
}

// 批次下架到晾纸架
export function moveToRack(batchId: number): string | null {
  const b = state.batches.find(x => x.id === batchId);
  if (!b || b.location !== 'bench') return null;
  if (b.progress > 0) return '这版印了一半,不能下架。';
  if (state.batches.filter(x => x.location === 'rack').length >= RACK_CAPACITY) return '晾纸架满了。';
  b.location = 'rack';
  state.workers.forEach(w => { if (w.assignedTo === b.id) w.assignedTo = null; });
  return null;
}

// —— 规矩预测:按当前含水率与设定,估出相对墨线版的胀出量 ——
export function predictExpansion(b: Batch): { dW: number; dH: number } {
  const paper = paperOf(b.paperId);
  if (b.mKey === null) return { dW: 0, dH: 0 };
  const mMid = b.moisture + waterUptake(b.settings.ink, paper) * 0.5;
  return expansionMm(mMid, b.mKey, paper);
}

// 本版需要的颜料(克)
export function pigmentNeed(b: Batch, sheets: number): { pigmentId: string; grams: number } {
  const design = designOf(b.designId);
  const pid = design.plates[b.plateIdx];
  return { pigmentId: pid, grams: sheets * b.settings.ink * 0.8 };
}

// —— 开工一天 ——
export async function workOneDay(): Promise<void> {
  if (state.busy || state.over) return;
  state.busy = true;
  try {
    const b = benchBatch();
    // 1. 印案进度
    if (b) {
      const crew = state.workers.filter(w => w.hired && w.assignedTo === b.id);
      if (crew.length > 0) {
        const capacity = crew.reduce((s, w) => s + w.speed, 0);
        const remaining = b.count - b.progress;
        // 颜料约束
        const need = pigmentNeed(b, Math.min(remaining, capacity));
        const have = state.pigmentStock[need.pigmentId] ?? 0;
        let todaySheets = Math.min(remaining, capacity);
        if (have < need.grams) {
          todaySheets = Math.min(todaySheets, Math.floor(have / (b.settings.ink * 0.8)));
          if (todaySheets <= 0) {
            say(`${pigmentOf(need.pigmentId).name}见底了,印案停工。`);
          }
        }
        if (todaySheets > 0) {
          state.pigmentStock[need.pigmentId] = have - todaySheets * b.settings.ink * 0.8;
          b.progress += todaySheets;
          // 伙计练手
          crew.forEach(w => { w.skill = Math.min(0.95, w.skill + 0.004); });
          if (b.progress >= b.count) {
            await finishPass(b, crew.reduce((s, w) => s + w.skill, 0) / crew.length);
          }
        }
      }
    }

    // 2. 工钱
    const wages = state.workers.filter(w => w.hired).reduce((s, w) => s + w.wage, 0);
    if (wages > 0) ledger('伙计工钱', -wages);

    // 3. 过夜:日子+1,天气走一轮,所有的纸都在晾
    state.day += 1;
    state.humidity = Math.min(0.9, Math.max(0.22, state.humidity + (Math.random() - 0.5) * 0.3));
    for (const x of state.batches) {
      if (x.location === 'done') continue;
      x.moisture = dryOvernight(x.moisture, state.humidity, paperOf(x.paperId));
    }

    // 4. 货郎上门 / 订单到期
    if (state.day <= MONTH_DAYS) {
      for (const def of ORDER_DEFS.filter(o => o.day === state.day)) {
        state.orders.push({ ...def, id: state.orders.length + 1, delivered: 0, done: false, failed: false });
        say(`${def.source}上门,订《${designOf(def.designId).name}》${def.qty} 张,腊月${dayStr(def.deadline)}前要。`);
      }
    }
    for (const o of state.orders) {
      if (!o.done && !o.failed && state.day > o.deadline) {
        const short = o.qty - o.delivered;
        o.failed = true;
        if (short > 0) {
          const penalty = Math.round(short * o.priceShang * 0.3);
          ledger(`《${designOf(o.designId).name}》短交 ${short} 张,赔${o.source}`, -penalty);
          say(`${o.source}的订单黄了,短交 ${short} 张,赔了 ${penalty} 文。`);
        }
      }
    }

    if (state.day > MONTH_DAYS) {
      state.over = true;
      say('腊月廿八,封版过年。');
    }
  } finally {
    state.busy = false;
  }
}

async function finishPass(b: Batch, avgSkill: number): Promise<void> {
  const design = designOf(b.designId);
  const resp = await runPass({
    count: b.count,
    paperId: b.paperId,
    moistureMean: b.moisture,
    mKey: b.mKey,
    humidity: state.humidity,
    ink: b.settings.ink,
    pressure: b.settings.pressure,
    guideX: b.settings.guideX,
    guideY: b.settings.guideY,
    skill: avgSkill,
    plateIndex: b.plateIdx,
  });
  // 落账:每张纸这一版的记录
  for (let i = 0; i < b.count; i++) {
    const r = resp.sheets[i];
    if (!b.sheets[i]) b.sheets[i] = { reg: [], errX: [], errY: [], bleed: [], patch: [] };
    const rec = b.sheets[i];
    rec.reg[b.plateIdx] = r.reg;
    rec.errX[b.plateIdx] = r.errX;
    rec.errY[b.plateIdx] = r.errY;
    rec.bleed[b.plateIdx] = r.bleed;
    rec.patch[b.plateIdx] = r.patch;
  }
  b.moisture = resp.moistureAfterMean;
  if (b.plateIdx === 0) b.mKey = b.moisture; // 墨线版印完时的含水率,后续版都相对它套
  b.progress = 0;
  b.plateIdx += 1;

  const plateName = pigmentOf(design.plates[b.plateIdx - 1]).name;
  if (b.plateIdx >= design.plates.length) {
    // 全部印完,定品相
    const g = { shang: 0, ci: 0, fei: 0 };
    for (const rec of b.sheets) g[gradeSheet(rec, design.difficulty)]++;
    b.grades = g;
    b.location = 'done';
    const st = (state.stock[b.designId] ??= { shang: 0, ci: 0, fei: 0 });
    st.shang += g.shang; st.ci += g.ci; st.fei += g.fei;
    say(`《${design.name}》一茬印完:上品 ${g.shang}、次品 ${g.ci}、废品 ${g.fei}。`);
  } else {
    // 自动下架晾纸
    if (state.batches.filter(x => x.location === 'rack').length < RACK_CAPACITY) {
      b.location = 'rack';
      state.workers.forEach(w => { if (w.assignedTo === b.id) w.assignedTo = null; });
      say(`${plateName}版印完,下架晾着(第 ${b.plateIdx + 1} 版:${pigmentOf(design.plates[b.plateIdx]).name})。`);
    } else {
      b.note = '晾纸架满了,这摞先压在案上。';
      say(`${plateName}版印完,架上满了,纸摞压在案上。`);
    }
  }
}

// —— 交货 ——
export function deliver(orderId: number): void {
  const o = state.orders.find(x => x.id === orderId);
  if (!o || o.done || o.failed) return;
  const st = state.stock[o.designId];
  if (!st) return;
  const need = o.qty - o.delivered;
  if (need <= 0) return;
  const useShang = Math.min(need, st.shang);
  const useCi = Math.min(need - useShang, st.ci);
  const n = useShang + useCi;
  if (n <= 0) return;
  st.shang -= useShang; st.ci -= useCi;
  o.delivered += n;
  const income = useShang * o.priceShang + useCi * o.priceCi;
  ledger(`交《${designOf(o.designId).name}》${n} 张(上品${useShang}/次品${useCi})给${o.source}`, income);
  if (o.delivered >= o.qty) {
    o.done = true;
    say(`${o.source}的《${designOf(o.designId).name}》交齐了。`);
  }
}

// —— 账房操作 ——
export function buyPaper(paperId: string, qty: number): void {
  const p = paperOf(paperId);
  const cost = p.cost * qty;
  if (state.money < cost) return;
  state.paperStock[paperId] = (state.paperStock[paperId] ?? 0) + qty;
  ledger(`买进${p.name} ${qty} 张`, -cost);
}

export function buyPigment(pigmentId: string, liang: number): void {
  const p = pigmentOf(pigmentId);
  const cost = p.costPerLiang * liang;
  if (state.money < cost) return;
  state.pigmentStock[pigmentId] = (state.pigmentStock[pigmentId] ?? 0) + liang * 50;
  ledger(`买进${p.name} ${liang} 两`, -cost);
}

export function toggleHire(workerId: string): void {
  const w = state.workers.find(x => x.id === workerId)!;
  if (w.hired) {
    w.hired = false;
    w.assignedTo = null;
    say(`${w.name}辞工走了。`);
  } else {
    const cost = w.wage; // 一天的定钱
    if (state.money < cost) return;
    w.hired = true;
    ledger(`雇${w.name}(定钱)`, -cost);
    say(`${w.name}上工了。`);
  }
}

export function toggleAssign(workerId: string): void {
  const w = state.workers.find(x => x.id === workerId)!;
  if (!w.hired) return;
  const b = benchBatch();
  if (!b) return;
  w.assignedTo = w.assignedTo === b.id ? null : b.id;
}
