import { signal } from '@angular/core';
import { TimelineEvent } from '../domain/incident';

const BASE_MS = 600;
const PER_CHARACTER_MS = 16;
const LONGEST_MS = 2_400;

/** Shows the events at reading speed, because the agents may finish faster than anyone can read. */
export class Playback {
  private readonly queue: TimelineEvent[] = [];
  private readonly seen = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** There is more to show than what is on the screen. */
  readonly behind = signal(false);

  constructor(
    private paced: boolean,
    private readonly show: (event: TimelineEvent) => void,
    private readonly caughtUp: () => void,
  ) {}

  /** After a reconnection the server may repeat events, so the sequence decides. */
  add(event: TimelineEvent): void {
    if (this.seen.has(event.sequence)) {
      return;
    }
    this.seen.add(event.sequence);
    this.queue.push(event);
    if (this.timer === undefined) {
      this.next();
    } else {
      this.behind.set(true);
    }
  }

  skip(): void {
    this.paced = false;
    clearTimeout(this.timer);
    this.next();
  }

  stop(): void {
    clearTimeout(this.timer);
    this.queue.length = 0;
  }

  private next(): void {
    this.timer = undefined;
    const event = this.queue.shift();
    this.behind.set(this.queue.length > 0);
    if (event === undefined) {
      this.caughtUp();
      return;
    }
    this.show(event);
    if (this.paced) {
      this.timer = setTimeout(() => this.next(), readingTime(event.message));
    } else {
      this.next();
    }
  }
}

export function readingTime(message: string): number {
  return Math.min(LONGEST_MS, BASE_MS + PER_CHARACTER_MS * message.length);
}
