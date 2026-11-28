// Web Worker:几百张纸的吸水伸缩与套色误差推演
import { PassRequest, PassResponse } from '../sim/types';
import { PAPERS } from '../data';
import { simulateSheet } from '../sim/physics';

self.onmessage = (ev: MessageEvent<PassRequest & { jobId: number }>) => {
  const req = ev.data;
  const paper = PAPERS.find(p => p.id === req.paperId)!;
  const sheets = [];
  let mSum = 0;
  for (let i = 0; i < req.count; i++) {
    const out = simulateSheet(req.moistureMean, {
      paper,
      mKey: req.mKey ?? req.moistureMean,
      humidity: req.humidity,
      ink: req.ink,
      pressure: req.pressure,
      guideX: req.guideX,
      guideY: req.guideY,
      skill: req.skill,
      isKeyPlate: req.plateIndex === 0,
      rand: Math.random,
    });
    sheets.push(out);
    mSum += out.m;
  }
  const resp: PassResponse & { jobId: number } = {
    jobId: req.jobId,
    plateIndex: req.plateIndex,
    moistureAfterMean: mSum / req.count,
    sheets,
  };
  (self as unknown as Worker).postMessage(resp);
};
