// 数值冒烟测试:潮天 vs 干天的上品率、规矩补偿效果
import { PAPERS, DESIGNS } from '../src/data';
import { simulateSheet, gradeSheet, dryOvernight, mEq, waterUptake, expansionMm, SheetRecord } from '../src/sim/physics';

function runBatch(opts: {
  paperId: string; humidity: number; plates: number;
  ink: number; pressure: number; skill: number;
  useGuide: boolean; dryDays: number; count: number;
}) {
  const paper = PAPERS.find(p => p.id === opts.paperId)!;
  const design = DESIGNS[0];
  // 墨线版
  const m0 = mEq(opts.humidity);
  const recs: SheetRecord[] = Array.from({ length: opts.count }, () => ({ reg: [], errX: [], errY: [], bleed: [], patch: [] }));
  let moisture = m0;
  let mKey = 0;
  for (let p = 0; p < opts.plates; p++) {
    // 版间晾干
    for (let d = 0; d < (p === 0 ? 0 : opts.dryDays); d++) moisture = dryOvernight(moisture, opts.humidity, paper);
    const exp = p === 0 ? { dW: 0, dH: 0 } : (() => {
      const mMid = moisture + waterUptake(opts.ink, paper) * 0.5;
      return expansionMm(mMid, mKey, paper);
    })();
    const gx = opts.useGuide ? Math.round(exp.dW * 10) / 10 : 0;
    const gy = opts.useGuide ? Math.round(exp.dH * 10) / 10 : 0;
    let mSum = 0;
    for (let i = 0; i < opts.count; i++) {
      const out = simulateSheet(moisture, {
        paper, mKey: p === 0 ? moisture : mKey, humidity: opts.humidity,
        ink: opts.ink, pressure: opts.pressure, guideX: gx, guideY: gy,
        skill: opts.skill, isKeyPlate: p === 0, rand: Math.random,
      });
      mSum += out.m;
      recs[i].reg[p] = out.reg; recs[i].errX[p] = out.errX; recs[i].errY[p] = out.errY;
      recs[i].bleed[p] = out.bleed; recs[i].patch[p] = out.patch;
    }
    moisture = mSum / opts.count;
    if (p === 0) mKey = moisture;
  }
  const g = { shang: 0, ci: 0, fei: 0 };
  for (const r of recs) g[gradeSheet(r, design.difficulty)]++;
  return g;
}

const N = 400;
const fmt = (g: any) => `上品${(g.shang / N * 100).toFixed(0)}% 次品${(g.ci / N * 100).toFixed(0)}% 废品${(g.fei / N * 100).toFixed(0)}%`;

console.log('== 熟手+按预测调规矩+刷色正好,晾1天 ==');
console.log('干天(h=0.3) 毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.3, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 1, count: N })));
console.log('潮天(h=0.85)毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.85, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 1, count: N })));
console.log('潮天(h=0.85)宣纸:', fmt(runBatch({ paperId: 'xuan', humidity: 0.85, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 1, count: N })));
console.log('== 不调规矩(干天) ==');
console.log('毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.3, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.85, useGuide: false, dryDays: 1, count: N })));
console.log('== 手生伙计(潮天,调规矩) ==');
console.log('毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.85, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.3, useGuide: true, dryDays: 1, count: N })));
console.log('== 刷色过多(1.5,潮天) ==');
console.log('宣纸:', fmt(runBatch({ paperId: 'xuan', humidity: 0.85, plates: 5, ink: 1.5, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 1, count: N })));
console.log('== 刷色过少(0.7) ==');
console.log('毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.5, plates: 5, ink: 0.7, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 1, count: N })));
console.log('== 不晾直接连续印(潮天) ==');
console.log('毛边:', fmt(runBatch({ paperId: 'maobian', humidity: 0.85, plates: 5, ink: 1.0, pressure: 1.0, skill: 0.85, useGuide: true, dryDays: 0, count: N })));
