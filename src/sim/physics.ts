// 纸张物理:含水率、顺/横纹伸缩、晾干、套准、渗化、发花
// 主线程与 Web Worker 共用,必须保持纯函数、无 DOM 依赖
import { PaperType } from './types';

export const M_REF = 0.08; // 参考含水率(陈纸入库状态)

// 平衡含水率:湿度越高,纸越"喝"水
export function mEq(humidity: number): number {
  return 0.05 + 0.09 * humidity;
}

// 每版刷色带来的含水率增量
export function waterUptake(ink: number, paper: PaperType): number {
  return ink * paper.absorb * 0.028;
}

// 晾一夜(一天)后的含水率;潮天干得慢
export function dryOvernight(m: number, humidity: number, paper: PaperType): number {
  const tauEff = paper.tau * (0.6 + 0.8 * humidity);
  return m + (mEq(humidity) - m) * (1 - Math.exp(-1 / tauEff));
}

// 某含水率下,宽/高两个方向相对参考态的应变量
// 丝缕沿长边(grain='long')时:宽=横纹,高=顺纹
export function strainWH(m: number, paper: PaperType): { sW: number; sH: number } {
  const d = m - M_REF;
  const along = paper.alphaAlong * d;
  const cross = paper.alphaCross * d;
  return paper.grain === 'long' ? { sW: cross, sH: along } : { sW: along, sH: cross };
}

// 当前纸面相对墨线版印刷时的胀出量(mm)——规矩要补的就是这个
export function expansionMm(mNow: number, mKey: number, paper: PaperType): { dW: number; dH: number } {
  const now = strainWH(mNow, paper);
  const key = strainWH(mKey, paper);
  return { dW: paper.w * (now.sW - key.sW), dH: paper.h * (now.sH - key.sH) };
}

// 单张纸一次刷印的推演(在 Worker 里批量调用)
export interface SimInput {
  paper: PaperType;
  mKey: number;          // 墨线版时的含水率(第0版传入当前值即可)
  humidity: number;
  ink: number;
  pressure: number;
  guideX: number;
  guideY: number;
  skill: number;
  isKeyPlate: boolean;
  rand: () => number;
}

export interface SimOutput {
  m: number; errX: number; errY: number; reg: number; bleed: number; patch: number;
}

function gauss(rand: () => number): number {
  // Box-Muller
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function simulateSheet(m0mean: number, inp: SimInput): SimOutput {
  const { paper, humidity, ink, pressure, skill, rand } = inp;
  // 每张纸的含水率有差异;潮天里纸摞里外干得不一样,离散更大
  const spread = 0.6 + 0.8 * humidity;
  const m0 = clamp(m0mean * (1 + (rand() - 0.5) * 0.06 * spread) + (rand() - 0.5) * 0.004 * spread, 0.02, 0.3);
  // 刷色吃水,手生的伙计刷得不匀
  const dm = waterUptake(ink, paper) * (1 + (rand() - 0.5) * 0.2 * (1.3 - skill));
  const mMid = m0 + dm * 0.5; // 一版刷下来按中途含水率算伸缩
  const m1 = m0 + dm;

  // —— 套准 ——
  let errX = 0, errY = 0;
  if (!inp.isKeyPlate) {
    const exp = expansionMm(mMid, inp.mKey, paper);
    const sigma = (0.22 + 0.5 * (1 - skill)) * (0.8 + 0.6 * humidity);
    errX = exp.dW - inp.guideX + gauss(rand) * sigma;
    errY = exp.dH - inp.guideY + gauss(rand) * sigma;
    // 压力太大,纸在版上打滑、墨线被压糊
    if (pressure > 1.25) {
      errX += gauss(rand) * (pressure - 1.25) * 0.9;
      errY += gauss(rand) * (pressure - 1.25) * 0.9;
    }
  }
  const reg = Math.sqrt(errX * errX + errY * errY);

  // —— 渗化:水色多了沿纤维走,纸越潮渗得越凶 ——
  const excess = Math.max(0, ink - 1.15);
  let bleed = excess * 2.0 * (0.4 + m1 * 3) * paper.absorb
    * (0.7 + 0.5 * (pressure - 1))
    * (0.8 + 0.5 * (humidity - 0.5));
  bleed += Math.max(0, pressure - 1.3) * 1.2 * paper.absorb;
  bleed *= 1 + (rand() - 0.5) * 0.3;

  // —— 发花:色少了、压力轻了,印出来一块深一块浅 ——
  let patch = Math.max(0, 0.95 - ink) * 1.6 + Math.max(0, 0.85 - pressure) * 1.0;
  patch += rand() * 0.15 * (1.2 - skill * 0.6);
  patch = clamp(patch, 0, 1);

  return { m: m1, errX, errY, reg, bleed, patch };
}

// —— 品相判定 ——
export interface SheetRecord {
  reg: number[];   // 每版
  errX: number[];
  errY: number[];
  bleed: number[];
  patch: number[];
}

export function gradeSheet(rec: SheetRecord, difficulty: number): 'shang' | 'ci' | 'fei' {
  const regMax = Math.max(...rec.reg);
  const bleedMax = Math.max(...rec.bleed);
  const patchMax = Math.max(...rec.patch);
  const tol = 1 / difficulty; // 版多的画样要求更松一点?不——版多的更娇贵
  const shangReg = 0.8 / difficulty;
  if (regMax > 2.2 * tol || bleedMax > 1.4 || patchMax > 0.65) return 'fei';
  if (regMax <= shangReg && bleedMax <= 0.35 && patchMax <= 0.3) return 'shang';
  return 'ci';
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
