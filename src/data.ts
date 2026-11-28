import { Design, PaperType, Pigment } from './sim/types';

// —— 纸张 ——
// 丝缕(纤维方向):毛边/粉连为长边顺纹,宣纸短边顺纹
export const PAPERS: PaperType[] = [
  {
    id: 'maobian', name: '毛边纸', cost: 1,
    desc: '便宜常见,吃水猛,横纹伸得厉害,潮天难伺候。',
    alphaAlong: 0.05, alphaCross: 0.17, absorb: 1.15, tau: 1.0,
    grain: 'long', w: 390, h: 540,
  },
  {
    id: 'fenglian', name: '粉连纸', cost: 2,
    desc: '上了粉,吃水浅,干得快,套准稳当,颜色略薄。',
    alphaAlong: 0.045, alphaCross: 0.15, absorb: 0.7, tau: 0.8,
    grain: 'long', w: 390, h: 540,
  },
  {
    id: 'xuan', name: '宣纸', cost: 3,
    desc: '绵软吃色,印出来颜色润,但最容易渗,手潮的伙计别碰。',
    alphaAlong: 0.035, alphaCross: 0.12, absorb: 1.35, tau: 1.3,
    grain: 'short', w: 390, h: 540,
  },
];

// —— 颜料 ——
export const PIGMENTS: Pigment[] = [
  { id: 'mo',    name: '墨',   color: '#2b2320', costPerLiang: 4 },
  { id: 'zhu',   name: '朱红', color: '#c8331f', costPerLiang: 9 },
  { id: 'teng',  name: '藤黄', color: '#e8a13a', costPerLiang: 7 },
  { id: 'lv',    name: '石绿', color: '#3f7d5a', costPerLiang: 8 },
  { id: 'qing',  name: '群青', color: '#2f4f8f', costPerLiang: 10 },
  { id: 'tao',   name: '桃红', color: '#d96a8b', costPerLiang: 8 },
];

// —— 画样(360x500 坐标系,第 0 版为墨线) ——
export const DESIGNS: Design[] = [
  {
    id: 'menshen', name: '门神·秦琼', desc: '五版:墨线、朱红、藤黄、石绿、群青。年下最走俏的货。',
    plates: ['mo', 'zhu', 'teng', 'lv', 'qing'], difficulty: 1.0,
    layers: [
      { plate: 0, shapes: [
        { t: 'circle', x: 180, y: 120, r: 62 },                    // 脸
        { t: 'arc', x: 180, y: 128, r: 40, a0: 0.15, a1: Math.PI - 0.15, w: 5 }, // 须
        { t: 'line', pts: [[150, 105], [168, 100]], w: 6 },        // 眉
        { t: 'line', pts: [[192, 100], [210, 105]], w: 6 },
        { t: 'circle', x: 158, y: 118, r: 6 }, { t: 'circle', x: 202, y: 118, r: 6 }, // 眼
        { t: 'line', pts: [[180, 190], [180, 420]], w: 6 },        // 身
        { t: 'line', pts: [[180, 210], [90, 300]], w: 6 },         // 左臂
        { t: 'line', pts: [[180, 210], [280, 170]], w: 6 },        // 右臂举鞭
        { t: 'line', pts: [[280, 170], [320, 60]], w: 7 },         // 鞭
        { t: 'line', pts: [[120, 420], [240, 420]], w: 6 },        // 袍摆
        { t: 'line', pts: [[180, 420], [140, 470]], w: 6 },
        { t: 'line', pts: [[180, 420], [220, 470]], w: 6 },
        { t: 'arc', x: 180, y: 62, r: 46, a0: Math.PI, a1: 2 * Math.PI, w: 6 }, // 盔
      ] },
      { plate: 1, shapes: [ // 朱红:袍身
        { t: 'poly', pts: [[150, 195], [210, 195], [238, 415], [122, 415]] },
        { t: 'ellipse', x: 95, y: 300, rx: 26, ry: 44, rot: 0.5 },
        { t: 'circle', x: 320, y: 55, r: 14 },
      ] },
      { plate: 2, shapes: [ // 藤黄:甲片、盔
        { t: 'circle', x: 180, y: 250, r: 26 },
        { t: 'circle', x: 160, y: 310, r: 18 }, { t: 'circle', x: 200, y: 310, r: 18 },
        { t: 'circle', x: 160, y: 360, r: 18 }, { t: 'circle', x: 200, y: 360, r: 18 },
        { t: 'arc', x: 180, y: 62, r: 40, a0: Math.PI, a1: 2 * Math.PI, w: 22 },
      ] },
      { plate: 3, shapes: [ // 石绿:腰带、袖口
        { t: 'rect', x: 140, y: 385, w: 80, h: 22 },
        { t: 'ellipse', x: 92, y: 262, rx: 20, ry: 14, rot: 0.6 },
        { t: 'ellipse', x: 268, y: 180, rx: 20, ry: 14, rot: -0.5 },
      ] },
      { plate: 4, shapes: [ // 群青:云纹、靴
        { t: 'arc', x: 70, y: 90, r: 26, a0: 0, a1: Math.PI * 1.5, w: 10 },
        { t: 'arc', x: 300, y: 320, r: 30, a0: Math.PI * 0.5, a1: Math.PI * 2, w: 10 },
        { t: 'rect', x: 122, y: 452, w: 34, h: 26 }, { t: 'rect', x: 204, y: 452, w: 34, h: 26 },
      ] },
    ],
  },
  {
    id: 'zaojun', name: '灶君·司命', desc: '四版:墨线、朱红、藤黄、石绿。腊月廿三祭灶,催得最急。',
    plates: ['mo', 'zhu', 'teng', 'lv'], difficulty: 0.9,
    layers: [
      { plate: 0, shapes: [
        { t: 'rect', x: 60, y: 60, w: 240, h: 380 },               // 灶龛
        { t: 'line', pts: [[60, 110], [300, 110]], w: 5 },
        { t: 'circle', x: 180, y: 190, r: 52 },                    // 脸
        { t: 'line', pts: [[158, 182], [172, 182]], w: 5 }, { t: 'line', pts: [[188, 182], [202, 182]], w: 5 },
        { t: 'arc', x: 180, y: 200, r: 28, a0: 0.2, a1: Math.PI - 0.2, w: 5 }, // 笑口
        { t: 'line', pts: [[180, 250], [180, 380]], w: 6 },
        { t: 'line', pts: [[130, 300], [230, 300]], w: 5 },
        { t: 'line', pts: [[140, 380], [220, 380]], w: 6 },
        { t: 'line', pts: [[80, 60], [180, 20], [280, 60]], w: 6 }, // 檐
      ] },
      { plate: 1, shapes: [ // 朱红袍
        { t: 'poly', pts: [[152, 255], [208, 255], [224, 375], [136, 375]] },
        { t: 'rect', x: 66, y: 116, w: 18, h: 318 }, { t: 'rect', x: 276, y: 116, w: 18, h: 318 },
      ] },
      { plate: 2, shapes: [ // 藤黄:冠、供桌
        { t: 'rect', x: 148, y: 120, w: 64, h: 26 },
        { t: 'circle', x: 180, y: 112, r: 10 },
        { t: 'rect', x: 120, y: 396, w: 120, h: 26 },
      ] },
      { plate: 3, shapes: [ // 石绿:屏风、幔
        { t: 'arc', x: 180, y: 300, r: 130, a0: Math.PI * 1.15, a1: Math.PI * 1.85, w: 16 },
        { t: 'rect', x: 66, y: 66, w: 228, h: 14 },
      ] },
    ],
  },
  {
    id: 'yu', name: '连年有余', desc: '四版:墨线、朱红、石绿、藤黄。娃娃抱鱼,嫁妆里少不了。',
    plates: ['mo', 'zhu', 'lv', 'teng'], difficulty: 0.85,
    layers: [
      { plate: 0, shapes: [
        { t: 'ellipse', x: 180, y: 250, rx: 120, ry: 70 },          // 鱼身
        { t: 'poly', pts: [[290, 250], [345, 200], [345, 300]] },   // 尾(线稿边)
        { t: 'circle', x: 105, y: 230, r: 8 },                      // 眼
        { t: 'arc', x: 160, y: 250, r: 30, a0: -1.2, a1: 1.2, w: 4 }, // 鳞
        { t: 'arc', x: 200, y: 250, r: 30, a0: -1.2, a1: 1.2, w: 4 },
        { t: 'arc', x: 240, y: 250, r: 30, a0: -1.2, a1: 1.2, w: 4 },
        { t: 'arc', x: 180, y: 430, r: 90, a0: Math.PI + 0.4, a1: 2 * Math.PI - 0.4, w: 5 }, // 水波
        { t: 'arc', x: 180, y: 455, r: 120, a0: Math.PI + 0.4, a1: 2 * Math.PI - 0.4, w: 5 },
        { t: 'circle', x: 180, y: 95, r: 40 },                      // 娃娃脸
        { t: 'line', pts: [[160, 88], [172, 86]], w: 5 }, { t: 'line', pts: [[188, 86], [200, 88]], w: 5 },
      ] },
      { plate: 1, shapes: [ // 朱红鱼身
        { t: 'ellipse', x: 180, y: 250, rx: 112, ry: 62 },
        { t: 'poly', pts: [[288, 250], [338, 206], [338, 294]] },
      ] },
      { plate: 2, shapes: [ // 石绿莲叶
        { t: 'ellipse', x: 80, y: 400, rx: 52, ry: 24, rot: -0.3 },
        { t: 'ellipse', x: 285, y: 410, rx: 56, ry: 26, rot: 0.25 },
        { t: 'ellipse', x: 180, y: 150, rx: 40, ry: 16 },
      ] },
      { plate: 3, shapes: [ // 藤黄莲花、娃娃肚兜
        { t: 'petal', x: 90, y: 350, r: 26, rot: 0 },
        { t: 'petal', x: 118, y: 362, r: 22, rot: 0.8 },
        { t: 'petal', x: 62, y: 362, r: 22, rot: -0.8 },
        { t: 'circle', x: 180, y: 108, r: 16 },
      ] },
    ],
  },
  {
    id: 'qilin', name: '麒麟送子', desc: '六版:墨线、朱红、藤黄、石绿、群青、桃红。版最多,最考手艺。',
    plates: ['mo', 'zhu', 'teng', 'lv', 'qing', 'tao'], difficulty: 1.2,
    layers: [
      { plate: 0, shapes: [
        { t: 'ellipse', x: 190, y: 300, rx: 110, ry: 75 },          // 麟身
        { t: 'circle', x: 285, y: 200, r: 45 },                     // 头
        { t: 'line', pts: [[300, 160], [320, 110]], w: 6 },         // 角
        { t: 'line', pts: [[270, 158], [262, 108]], w: 6 },
        { t: 'circle', x: 298, y: 195, r: 6 },
        { t: 'line', pts: [[120, 360], [110, 440]], w: 7 },         // 腿
        { t: 'line', pts: [[180, 370], [180, 445]], w: 7 },
        { t: 'line', pts: [[240, 365], [250, 440]], w: 7 },
        { t: 'arc', x: 90, y: 280, r: 40, a0: 1.8, a1: 4.4, w: 6 }, // 尾
        { t: 'circle', x: 200, y: 130, r: 34 },                     // 童子脸
        { t: 'line', pts: [[200, 165], [200, 225]], w: 5 },
      ] },
      { plate: 1, shapes: [ // 朱红:鞍、童子衣
        { t: 'rect', x: 150, y: 225, w: 90, h: 40, rot: -0.08 },
        { t: 'poly', pts: [[186, 168], [214, 168], [222, 222], [178, 222]] },
      ] },
      { plate: 2, shapes: [ // 藤黄:鳞甲
        { t: 'circle', x: 150, y: 300, r: 16 }, { t: 'circle', x: 195, y: 285, r: 16 },
        { t: 'circle', x: 240, y: 305, r: 16 }, { t: 'circle', x: 175, y: 335, r: 16 },
        { t: 'circle', x: 220, y: 340, r: 16 },
      ] },
      { plate: 3, shapes: [ // 石绿:鬃毛
        { t: 'arc', x: 262, y: 168, r: 34, a0: 2.4, a1: 4.6, w: 14 },
        { t: 'arc', x: 88, y: 262, r: 30, a0: 2.0, a1: 4.2, w: 12 },
      ] },
      { plate: 4, shapes: [ // 群青:云
        { t: 'arc', x: 80, y: 90, r: 28, a0: 0, a1: Math.PI * 1.6, w: 10 },
        { t: 'arc', x: 290, y: 440, r: 34, a0: Math.PI * 0.6, a1: Math.PI * 2.1, w: 10 },
      ] },
      { plate: 5, shapes: [ // 桃红:莲花、童子颊
        { t: 'petal', x: 200, y: 60, r: 24, rot: 0 },
        { t: 'petal', x: 226, y: 74, r: 20, rot: 0.9 },
        { t: 'petal', x: 174, y: 74, r: 20, rot: -0.9 },
        { t: 'circle', x: 188, y: 138, r: 6 }, { t: 'circle', x: 212, y: 138, r: 6 },
      ] },
    ],
  },
];

// —— 伙计 ——
export interface WorkerDef {
  id: string; name: string; skill: number; speed: number; wage: number; desc: string;
}
export const WORKER_POOL: WorkerDef[] = [
  { id: 'agui',   name: '阿桂',   skill: 0.55, speed: 110, wage: 50, desc: '干过两年,手还算稳。' },
  { id: 'shitou', name: '小石头', skill: 0.30, speed: 70,  wage: 25, desc: '学徒,手生,印得慢还容易歪。' },
  { id: 'laozhou',name: '老周',   skill: 0.85, speed: 150, wage: 85, desc: '三十年印案老手,规矩一摸就准。' },
  { id: 'shuanzi',name: '栓子',   skill: 0.45, speed: 95,  wage: 40, desc: '力气活行,细活还欠火候。' },
  { id: 'xiusao', name: '秀嫂',   skill: 0.70, speed: 130, wage: 70, desc: '刷色匀净,镇上出名的好手。' },
];

// —— 订单(货郎腊月里陆续上门) ——
export interface OrderDef {
  day: number;            // 上门的日子
  source: string;         // 货郎
  designId: string;
  qty: number;
  deadline: number;
  priceShang: number;     // 文/张(上品)
  priceCi: number;        // 文/张(次品)
}
export const ORDER_DEFS: OrderDef[] = [
  { day: 1,  source: '杨家埠·崔货郎', designId: 'menshen', qty: 240, deadline: 16, priceShang: 6, priceCi: 2 },
  { day: 2,  source: '桃花坞·钱货郎', designId: 'yu',      qty: 180, deadline: 14, priceShang: 5, priceCi: 2 },
  { day: 4,  source: '朱仙镇·高货郎', designId: 'zaojun',  qty: 300, deadline: 21, priceShang: 5, priceCi: 2 },
  { day: 6,  source: '绵竹·杜货郎',   designId: 'menshen', qty: 320, deadline: 24, priceShang: 6, priceCi: 2 },
  { day: 8,  source: '杨柳青·孙货郎', designId: 'qilin',   qty: 150, deadline: 22, priceShang: 9, priceCi: 3 },
  { day: 10, source: '桃花坞·钱货郎', designId: 'zaojun',  qty: 260, deadline: 23, priceShang: 5, priceCi: 2 },
  { day: 12, source: '杨家埠·崔货郎', designId: 'yu',      qty: 220, deadline: 25, priceShang: 5, priceCi: 2 },
  { day: 14, source: '朱仙镇·高货郎', designId: 'qilin',   qty: 180, deadline: 27, priceShang: 9, priceCi: 3 },
  { day: 16, source: '绵竹·杜货郎',   designId: 'menshen', qty: 260, deadline: 28, priceShang: 7, priceCi: 2 },
  { day: 18, source: '杨柳青·孙货郎', designId: 'zaojun',  qty: 200, deadline: 28, priceShang: 6, priceCi: 2 },
];

export const MONTH_DAYS = 28;
export const RACK_CAPACITY = 8;
export const START_MONEY = 1500;
