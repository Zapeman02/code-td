import type { LogLine } from "../brain/brain";

const MAX_LINES = 50;

export class LogStore {
  private readonly lines = new Map<number, LogLine[]>();
  private version = 0;

  push(incoming: readonly LogLine[]): void {
    for (const line of incoming) {
      let buf = this.lines.get(line.turretId);
      if (!buf) {
        buf = [];
        this.lines.set(line.turretId, buf);
      }
      buf.push(line);
      if (buf.length > MAX_LINES) buf.shift();
    }
    if (incoming.length > 0) this.version++;
  }

  get(turretId: number): readonly LogLine[] {
    return this.lines.get(turretId) ?? [];
  }

  getVersion(): number {
    return this.version;
  }
}
