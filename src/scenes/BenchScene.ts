// 印案场景:案桌、纸摞、印版、规矩,右侧实时合成当前批次的套色效果
import Phaser from 'phaser';
import { Batch, benchBatch, designOf, paperOf, predictExpansion, state, weatherLabel } from '../state';
import { DESIGN_H, DESIGN_W, layerKey, makeDesignTextures, makePaperTexture, makeSpeckleTexture } from '../render/designTextures';

const PREVIEW_SCALE = 0.86;      // 预览缩放
const ERR_EXAGGERATE = 2.2;      // 套准误差在画面上放大,便于肉眼看出
const PX_PER_MM = (DESIGN_W * PREVIEW_SCALE) / 390; // 纸宽 390mm

export class BenchScene extends Phaser.Scene {
  private preview!: Phaser.GameObjects.RenderTexture;
  private infoText!: Phaser.GameObjects.Text;
  private gradeText!: Phaser.GameObjects.Text;
  private brush!: Phaser.GameObjects.Rectangle;
  private guideH!: Phaser.GameObjects.Rectangle;
  private guideV!: Phaser.GameObjects.Rectangle;
  private plateBlock!: Phaser.GameObjects.Rectangle;
  private plateText!: Phaser.GameObjects.Text;
  private paperStack!: Phaser.GameObjects.Rectangle;
  private benchPaper!: Phaser.GameObjects.Image;
  private weatherText!: Phaser.GameObjects.Text;
  private animating = false;

  constructor() {
    super('bench');
  }

  create(): void {
    makePaperTexture(this);
    makeSpeckleTexture(this);

    // —— 左侧:印案 ——
    this.add.rectangle(225, 300, 430, 570, 0x6b4a2f).setStrokeStyle(4, 0x3d2a1a);
    this.add.rectangle(225, 300, 400, 540, 0x8a6544);

    // 案上铺的纸
    this.benchPaper = this.add.image(200, 300, 'paper_base')
      .setDisplaySize(300, 417).setAlpha(0.95);

    // 规矩:横挡 + 竖挡(L 形定位)
    this.guideH = this.add.rectangle(200, 116, 220, 10, 0x2e2e2e);
    this.guideV = this.add.rectangle(66, 300, 10, 220, 0x2e2e2e);

    // 印版(悬在案上方)
    this.plateBlock = this.add.rectangle(360, 120, 130, 90, 0x4a3320).setStrokeStyle(3, 0x2a1c10);
    this.plateText = this.add.text(360, 120, '墨线版', {
      color: '#e8dcc0', fontSize: '18px', fontFamily: 'serif',
    }).setOrigin(0.5);

    // 刷子
    this.brush = this.add.rectangle(360, 220, 60, 18, 0xb03a2e).setStrokeStyle(2, 0x5e1d14);

    // 待印的纸摞
    this.paperStack = this.add.rectangle(380, 480, 90, 60, 0xf3e9d2).setStrokeStyle(2, 0xc9b98f);

    // —— 右侧:画面试印预览 ——
    this.add.rectangle(665, 300, 470, 570, 0x2c241c).setStrokeStyle(3, 0x181209);
    this.preview = this.add.renderTexture(665, 300,
      Math.round(DESIGN_W * PREVIEW_SCALE) + 8, Math.round(DESIGN_H * PREVIEW_SCALE) + 8);
    this.preview.setOrigin(0.5);

    const labelStyle = { color: '#d8c9a3', fontSize: '15px', fontFamily: 'serif' };
    this.add.text(20, 18, '印 案', { color: '#e8dcc0', fontSize: '20px', fontFamily: 'serif' });
    this.add.text(455, 18, '画 面', labelStyle);
    this.weatherText = this.add.text(450, 556, '', labelStyle);
    this.infoText = this.add.text(20, 556, '', labelStyle);
    this.gradeText = this.add.text(450, 40, '', { color: '#b9a87f', fontSize: '13px', fontFamily: 'serif' });

    this.refresh();
  }

  // 状态变化后重绘
  refresh(): void {
    if (!this.preview) return; // create() 尚未跑完
    const b = benchBatch();
    this.drawPreview(b);
    this.updateBench(b);
  }

  // 开工时播一段刷印动画
  playPrinting(onDone: () => void): void {
    if (this.animating) { onDone(); return; }
    this.animating = true;
    const startX = this.brush.x;
    this.tweens.add({
      targets: this.brush,
      x: 120,
      duration: 350,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.brush.x = startX;
        this.animating = false;
        onDone();
      },
    });
  }

  private updateBench(b: Batch | undefined): void {
    if (!b) {
      this.plateText.setText('案上空着');
      this.infoText.setText('开一批新活,或从晾纸架上一摞。');
      this.weatherText.setText(`天气:${weatherLabel(state.humidity)}  湿度 ${(state.humidity * 100) | 0}%`);
      return;
    }
    const design = designOf(b.designId);
    const plateName = b.plateIdx === 0 ? '墨线版' : `第${b.plateIdx + 1}版`;
    this.plateText.setText(plateName);
    const plateColor = Phaser.Display.Color.HexStringToColor(
      design.plates[b.plateIdx] === 'mo' ? '#3a2e26' : pigmentColor(design.plates[b.plateIdx]));
    this.plateBlock.setFillStyle(plateColor.color);

    // 规矩位置随设置微调(放大显示)
    this.guideH.x = 200 + b.settings.guideX * 6;
    this.guideV.y = 300 + b.settings.guideY * 6;

    const exp = predictExpansion(b);
    const paper = paperOf(b.paperId);
    this.infoText.setText(
      `${design.name} · ${paper.name} · 第${b.plateIdx + 1}/${design.plates.length}版 · ` +
      `已印${b.progress}/${b.count} · 含水${(b.moisture * 100).toFixed(1)}% · ` +
      (b.mKey === null ? '墨线版,定基准' : `预计胀出 横${exp.dW.toFixed(1)} 纵${exp.dH.toFixed(1)}mm`));
    this.weatherText.setText(`天气:${weatherLabel(state.humidity)}  湿度 ${(state.humidity * 100) | 0}%`);

    if (b.grades) {
      this.gradeText.setText(`上品 ${b.grades.shang} · 次品 ${b.grades.ci} · 废品 ${b.grades.fei}`);
    } else {
      this.gradeText.setText('');
    }
  }

  private drawPreview(b: Batch | undefined): void {
    this.preview.clear();
    const w = DESIGN_W * PREVIEW_SCALE;
    const h = DESIGN_H * PREVIEW_SCALE;
    // 纸底
    this.preview.draw(this.makeScaled('paper_base', w, h), 4, 4);

    if (!b) return;
    const design = designOf(b.designId);
    makeDesignTextures(this, design);

    // 每版的平均误差/渗化/发花
    const n = b.sheets.length;
    let worstPatch = 0;
    for (let p = 0; p < b.plateIdx && p < design.plates.length; p++) {
      let errX = 0, errY = 0, bleed = 0, patch = 0;
      if (n > 0) {
        for (const rec of b.sheets) {
          errX += rec.errX[p] ?? 0;
          errY += rec.errY[p] ?? 0;
          bleed += rec.bleed[p] ?? 0;
          patch += rec.patch[p] ?? 0;
        }
        errX /= n; errY /= n; bleed /= n; patch /= n;
      }
      worstPatch = Math.max(worstPatch, patch);
      const key = layerKey(design.id, p);
      const dx = 4 + errX * ERR_EXAGGERATE * PX_PER_MM;
      const dy = 4 + errY * ERR_EXAGGERATE * PX_PER_MM;
      // 渗化:沿纤维方向拖出淡淡的晕
      if (bleed > 0.05) {
        const grain = paperOf(b.paperId).grain;
        const along = grain === 'long' ? { x: 0, y: 1 } : { x: 1, y: 0 };
        for (let k = 1; k <= 3; k++) {
          const off = bleed * ERR_EXAGGERATE * PX_PER_MM * (k / 3);
          const ghost = this.makeScaled(key, w, h).setAlpha(0.18 / k);
          this.preview.draw(ghost, dx + along.x * off, dy + along.y * off);
          const ghost2 = this.makeScaled(key, w, h).setAlpha(0.12 / k);
          this.preview.draw(ghost2, dx - along.x * off * 0.6, dy - along.y * off * 0.6);
        }
      }
      this.preview.draw(this.makeScaled(key, w, h), dx, dy);
    }
    // 发花:纸色麻点盖上去
    if (worstPatch > 0.03) {
      const sp = this.makeScaled('speckle', w, h).setAlpha(Math.min(0.9, worstPatch));
      this.preview.draw(sp, 4, 4);
    }
  }

  private makeScaled(key: string, w: number, h: number): Phaser.GameObjects.Image {
    const img = this.add.image(0, 0, key).setOrigin(0, 0);
    img.setDisplaySize(w, h);
    img.setVisible(false);
    // RenderTexture.draw 之后即可销毁
    this.time.delayedCall(0, () => img.destroy());
    return img;
  }
}

function pigmentColor(id: string): string {
  const map: Record<string, string> = {
    mo: '#2b2320', zhu: '#c8331f', teng: '#e8a13a',
    lv: '#3f7d5a', qing: '#2f4f8f', tao: '#d96a8b',
  };
  return map[id] ?? '#333333';
}
