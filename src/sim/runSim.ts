// 主线程侧的 Worker 封装:批量套印推演
import { PassRequest, PassResponse } from '../sim/types';

const worker = new Worker(new URL('../workers/sim.worker.ts', import.meta.url), { type: 'module' });

let nextJob = 1;
const pending = new Map<number, (r: PassResponse) => void>();

worker.onmessage = (ev: MessageEvent<PassResponse & { jobId: number }>) => {
  const cb = pending.get(ev.data.jobId);
  if (cb) {
    pending.delete(ev.data.jobId);
    cb(ev.data);
  }
};

export function runPass(req: PassRequest): Promise<PassResponse> {
  return new Promise((resolve) => {
    const jobId = nextJob++;
    pending.set(jobId, resolve);
    worker.postMessage({ ...req, jobId });
  });
}
