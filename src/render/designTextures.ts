// 把画样的每块版画成 Phaser 纹理(程序化民间画风格)
import Phaser from 'phaser';
import { Design, Shape } from '../sim/types';
import { PIGMENTS } from '../data';

const pigmentOf = (id: string) => PIGMENTS.find(p => p.id === id)!;

export const DESIGN_W = 360;
export const DESIGN_H = 500;

export function layerKey(designId: string, plate: number): string {
  return `layer_${designId}_${plate}`;
}

function drawShape(g: CanvasRenderingContext2D, s: Shape) {
  g.beginPath();
  switch (s.t) {
    case 'circle':
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
      break;
    case 'ellipse': {
      g.ellipse(s.x, s.y, s.rx, s.ry, s.rot ?? 0, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'rect': {
      g.save();
      g.translate(s.x + s.w / 2, s.y + s.h / 2);
      g.rotate(s.rot ?? 0);
      g.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      g.restore();
      break;
    }
    case 'petal': {
      // 水滴形花瓣
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.rot);
      g.beginPath();
      g.moveTo(0, -s.r);
      g.quadraticCurveTo(s.r * 0.9, -s.r * 0.2, 0, s.r);
      g.quadraticCurveTo(-s.r * 0.9, -s.r * 0.2, 0, -s.r);
      g.fill();
      g.restore();
      break;
    }
    case 'arc': {
      g.lineWidth = s.w;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(s.x, s.y, s.r, s.a0, s.a1);
      g.stroke();
      break;
    }
    case 'line': {
      g.lineWidth = s.w;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length; i++) g.lineTo(s.pts[i][0], s.pts[i][1]);
      g.stroke();
      break;
    }
    case 'poly': {
      g.beginPath();
      g.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length; i++) g.lineTo(s.pts[i][0], s.pts[i][1]);
      g.closePath();
      g.fill();
      break;
    }
  }
}

export function makeDesignTextures(scene: Phaser.Scene, design: Design): void {
  for (let p = 0; p < design.plates.length; p++) {
    const key = layerKey(design.id, p);
    if (scene.textures.exists(key)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = DESIGN_W;
    canvas.height = DESIGN_H;
    const g = canvas.getContext('2d')!;
    const pigment = pigmentOf(design.plates[p]);
    g.fillStyle = pigment.color;
    g.strokeStyle = pigment.color;
    for (const layer of design.layers) {
      if (layer.plate !== p) continue;
      for (const s of layer.shapes) drawShape(g, s);
    }
    scene.textures.addCanvas(key, canvas);
  }
}

// 纸的底色纹理(带一点做旧的杂点)
export function makePaperTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('paper_base')) return;
  const canvas = document.createElement('canvas');
  canvas.width = DESIGN_W;
  canvas.height = DESIGN_H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#f3e9d2';
  g.fillRect(0, 0, DESIGN_W, DESIGN_H);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(120,100,70,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * DESIGN_W, Math.random() * DESIGN_H, 2, 1);
  }
  scene.textures.addCanvas('paper_base', canvas);
}

// 发花用的麻点纹理
export function makeSpeckleTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('speckle')) return;
  const canvas = document.createElement('canvas');
  canvas.width = DESIGN_W;
  canvas.height = DESIGN_H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#f3e9d2';
  for (let i = 0; i < 2600; i++) {
    const r = 1 + Math.random() * 2.2;
    g.globalAlpha = 0.25 + Math.random() * 0.5;
    g.beginPath();
    g.arc(Math.random() * DESIGN_W, Math.random() * DESIGN_H, r, 0, Math.PI * 2);
    g.fill();
  }
  scene.textures.addCanvas('speckle', canvas);
}
