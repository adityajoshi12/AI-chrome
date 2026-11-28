// Counts every network request the page makes while a task runs: the proof that inference stays on the device.
export class NetworkMeter {
  private count = 0;
  private observer: PerformanceObserver | null = null;

  start(): void {
    this.count = 0;
    this.observer = new PerformanceObserver(list => {
      this.count += list.getEntries().length;
    });
    this.observer.observe({ type: 'resource', buffered: false });
  }

  stop(): number {
    this.observer?.takeRecords().forEach(() => this.count++);
    this.observer?.disconnect();
    this.observer = null;
    return this.count;
  }
}

export async function measured<T>(task: () => Promise<T>): Promise<{ result: T; ms: number; requests: number }> {
  const meter = new NetworkMeter();
  meter.start();
  const started = performance.now();
  try {
    const result = await task();
    return { result, ms: performance.now() - started, requests: meter.stop() };
  } catch (error) {
    meter.stop();
    throw error;
  }
}
