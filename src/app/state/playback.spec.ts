import { event } from '../testing/fixtures';
import { Playback, readingTime } from './playback';

describe('Playback', () => {
  const shown: number[] = [];
  const caughtUp = vi.fn();
  const create = (paced: boolean) =>
    new Playback(paced, (item) => shown.push(item.sequence), caughtUp);

  beforeEach(() => {
    vi.useFakeTimers();
    shown.length = 0;
    caughtUp.mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it('gives the visitor time to read each event', () => {
    const playback = create(true);
    [1, 2, 3].forEach((sequence) => playback.add(event(sequence)));
    expect(shown).toEqual([1]);
    expect(playback.behind()).toBe(true);

    vi.advanceTimersByTime(readingTime('message 1'));
    expect(shown).toEqual([1, 2]);
    expect(caughtUp).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(shown).toEqual([1, 2, 3]);
    expect(playback.behind()).toBe(false);
    expect(caughtUp).toHaveBeenCalledTimes(1);
  });

  it('does not hold an event that arrives after the visitor has read the others', () => {
    const playback = create(true);
    playback.add(event(1));
    vi.runAllTimers();

    playback.add(event(2));

    expect(shown).toEqual([1, 2]);
  });

  it('shows the rest at once when the visitor skips, and what comes next too', () => {
    const playback = create(true);
    [1, 2, 3].forEach((sequence) => playback.add(event(sequence)));

    playback.skip();
    expect(shown).toEqual([1, 2, 3]);

    playback.add(event(4));
    expect(shown).toEqual([1, 2, 3, 4]);
  });

  it('shows an event only once, even if the server repeats it', () => {
    const playback = create(false);
    playback.add(event(1));
    playback.add(event(1));

    expect(shown).toEqual([1]);
  });

  it('shows nothing more after it stops', () => {
    const playback = create(true);
    playback.add(event(1));
    playback.add(event(2));

    playback.stop();
    vi.runAllTimers();

    expect(shown).toEqual([1]);
  });

  it('never makes the visitor wait long for a long message', () => {
    expect(readingTime('x'.repeat(5_000))).toBe(2_400);
  });
});
