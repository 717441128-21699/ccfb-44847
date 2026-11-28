// 共享类型:主线程与 Web Worker 都用

export type Grade = 'shang' | 'ci' | 'fei';

export interface PaperType {
  id: string;
  name: string;
  desc: string;
  cost: number;        // 文/张
  alphaAlong: number;  // 顺纹伸长系数(每单位含水率)
  alphaCross: number;  // 横纹伸长系数(明显大于顺纹)
  absorb: number;      // 吸水性(每单位刷色的吃水量)
  tau: number;         // 晾干时间常数(天)
  grain: 'long' | 'short'; // 丝缕方向:long=顺纹沿长边(高)
  w: number;           // mm
  h: number;           // mm
}

export interface Pigment {
  id: string;
  name: string;
  color: string;   // hex
  costPerLiang: number; // 文/两 (1两=50g)
}

export type Shape =
  | { t: 'circle'; x: number; y: number; r: number }
  | { t: 'ellipse'; x: number; y: number; rx: number; ry: number; rot?: number }
  | { t: 'rect'; x: number; y: number; w: number; h: number; rot?: number }
  | { t: 'petal'; x: number; y: number; r: number; rot: number }
  | { t: 'arc'; x: number; y: number; r: number; a0: number; a1: number; w: number }
  | { t: 'line'; pts: [number, number][]; w: number }
  | { t: 'poly'; pts: [number, number][] };

export interface Design {
  id: string;
  name: string;
  desc: string;
  plates: string[];           // pigment id 列表,第 0 块必为墨线版
  layers: { plate: number; shapes: Shape[] }[]; // 360x500 坐标系
  difficulty: number;         // 套色难度,放大套准要求
}

// —— Worker 消息 ——

export interface PassRequest {
  count: number;          // 本批张数
  paperId: string;
  moistureMean: number;   // 开印前平均含水率
  mKey: number | null;    // 墨线版印刷时的含水率(第0版为 null)
  humidity: number;       // 当天湿度 0..1
  ink: number;            // 刷色量 0.6..1.6
  pressure: number;       // 压力 0.6..1.5
  guideX: number;         // 规矩微调 mm
  guideY: number;
  skill: number;          // 伙计平均手艺 0..1
  plateIndex: number;
}

export interface SheetPassResult {
  m: number;      // 印后含水率
  errX: number;   // 本版相对墨线版的套准误差 mm
  errY: number;
  reg: number;    // 合成误差 mm
  bleed: number;  // 渗化 mm(沿纤维方向)
  patch: number;  // 发花程度 0..1
}

export interface PassResponse {
  plateIndex: number;
  moistureAfterMean: number;
  sheets: SheetPassResult[];
}
