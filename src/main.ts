// 入口:Phaser + 页面路由 + 日循环
import Phaser from 'phaser';
import { BenchScene } from './scenes/BenchScene';
import { state, workOneDay } from './state';
import {
  bindSceneRefresh, renderBenchControls, renderGameOver, renderHeader,
  renderLedger, renderOrders, renderRack,
} from './ui';

let currentTab = 'bench';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'phaser-container',
  width: 900,
  height: 600,
  backgroundColor: '#1a140e',
  scene: [BenchScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
});

function benchScene(): BenchScene | null {
  return game.scene.getScene('bench') as BenchScene | null;
}

function refresh(): void {
  renderHeader(onWork);
  if (currentTab === 'orders') renderOrders(refresh);
  if (currentTab === 'bench') renderBenchControls(refresh);
  if (currentTab === 'rack') renderRack(refresh);
  if (currentTab === 'ledger') renderLedger(refresh);
  benchScene()?.refresh();
  if (state.over) renderGameOver();
}

bindSceneRefresh(() => benchScene()?.refresh());

let working = false;

async function onWork(): Promise<void> {
  if (state.busy || state.over || working) return;
  working = true;
  try {
    renderHeader(onWork); // 置忙
    const scene = benchScene();
    await new Promise<void>((resolve) => {
      if (scene) scene.playPrinting(resolve);
      else resolve();
    });
    await workOneDay();
  } finally {
    working = false;
  }
  refresh();
}

// 页签
document.querySelectorAll<HTMLButtonElement>('#tabs .tab').forEach(btn => {
  btn.onclick = () => {
    currentTab = btn.dataset.tab!;
    document.querySelectorAll('#tabs .tab').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`page-${currentTab}`)!.classList.add('active');
    refresh();
  };
});

refresh();
