// ── Report files, without letting downloads overload the site ───────────────
// Writing a report in another format starts the CLI. A finished file is kept
// for the next reader, one file is never made twice at once, and only a few
// are made at the same time.

export class BusyError extends Error {}

export class FileMaker {
  private kept = new Map<string, string>(); // insertion order = age
  private making = new Map<string, Promise<string>>();
  private running = 0;
  private queue: (() => void)[] = [];

  constructor(private readonly opts = { maxKept: 200, maxRunning: 2, maxQueued: 20 }) {}

  async get(key: string, make: () => Promise<string>): Promise<string> {
    const ready = this.kept.get(key);
    if (ready !== undefined) return ready;
    const already = this.making.get(key);
    if (already) return already;
    if (this.running >= this.opts.maxRunning && this.queue.length >= this.opts.maxQueued) throw new BusyError();
    const file = this.run(make)
      .then((text) => {
        this.kept.set(key, text);
        if (this.kept.size > this.opts.maxKept) this.kept.delete(this.kept.keys().next().value!);
        return text;
      })
      .finally(() => this.making.delete(key));
    this.making.set(key, file);
    return file;
  }

  private async run(make: () => Promise<string>): Promise<string> {
    if (this.running < this.opts.maxRunning) this.running++;
    else await new Promise<void>((resolve) => this.queue.push(resolve)); // takes over the finished one's place
    try {
      return await make();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.running--;
    }
  }
}
