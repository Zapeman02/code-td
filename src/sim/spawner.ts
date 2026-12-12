import type { SpawnGroup } from "../data/rounds";
import type { EnemyType } from "../shared/codes";

export interface Spawner {
  readonly hpMul: number;
  readonly done: boolean;
  update(dt: number): EnemyType[];
}

const STRESS_TYPES: readonly EnemyType[] = ["basic", "armored", "fast"];
const STRESS_INTERVAL = 0.05;
const STRESS_TARGET = 300;

/** Dev-only spawner that keeps about STRESS_TARGET enemies alive. */
export class StressSpawner implements Spawner {
  readonly hpMul = 1;
  readonly done = false;
  private acc = 0;
  private n = 0;

  constructor(private readonly alive: () => number) {}

  update(dt: number): EnemyType[] {
    this.acc += dt;
    const out: EnemyType[] = [];
    while (this.acc >= STRESS_INTERVAL) {
      this.acc -= STRESS_INTERVAL;
      if (this.alive() + out.length < STRESS_TARGET) out.push(STRESS_TYPES[this.n++ % STRESS_TYPES.length]);
    }
    return out;
  }
}

export class WaveSpawner implements Spawner {
  private time = 0;
  private readonly spawned: number[];

  constructor(private readonly groups: readonly SpawnGroup[], readonly hpMul: number) {
    this.spawned = groups.map(() => 0);
  }

  /** Advances time and returns the enemy types to spawn this step, in order. */
  update(dt: number): EnemyType[] {
    this.time += dt;
    const out: EnemyType[] = [];
    this.groups.forEach((g, i) => {
      while (this.spawned[i] < g.count && this.time >= g.delay + this.spawned[i] * g.interval) {
        out.push(g.enemy);
        this.spawned[i]++;
      }
    });
    return out;
  }

  get done(): boolean {
    return this.groups.every((g, i) => this.spawned[i] >= g.count);
  }
}
