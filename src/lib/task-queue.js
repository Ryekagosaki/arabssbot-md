export class TaskQueue {
  constructor(maxConcurrent = 2, maxQueue = 12) {
    this.maxConcurrent = maxConcurrent;
    this.maxQueue = maxQueue;
    this.active = 0;
    this.queue = [];
  }

  run(fn) {
    return new Promise((resolve, reject) => {
      if (this.active < this.maxConcurrent) {
        this._exec(fn, resolve, reject);
        return;
      }
      if (this.queue.length >= this.maxQueue) {
        reject(new Error("Antrean proses berat sedang penuh, coba beberapa detik lagi ya!"));
        return;
      }
      this.queue.push({ fn, resolve, reject });
    });
  }

  async _exec(fn, resolve, reject) {
    this.active++;
    try {
      resolve(await fn());
    } catch (e) {
      reject(e);
    } finally {
      this.active--;
      if (this.queue.length > 0 && this.active < this.maxConcurrent) {
        const next = this.queue.shift();
        this._exec(next.fn, next.resolve, next.reject);
      }
    }
  }
}

export const heavyQueue = new TaskQueue(2, 12);
