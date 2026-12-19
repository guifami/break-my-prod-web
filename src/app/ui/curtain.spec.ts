import { TestBed } from '@angular/core/testing';
import { Curtain } from './curtain';

describe('Curtain', () => {
  let curtain: Curtain;

  beforeEach(() => (curtain = TestBed.inject(Curtain)));
  afterEach(() => Reflect.deleteProperty(document, 'startViewTransition'));

  it('changes the scene at once where the browser has no transitions', () => {
    const update = vi.fn();

    curtain.change(update);

    expect(update).toHaveBeenCalledTimes(1);
  });

  it('changes the scene inside the transition, even when the browser skips the animation', async () => {
    const update = vi.fn();
    const ready = Promise.reject(new Error('the tab is hidden'));
    const start = vi.fn((change: () => void) => {
      change();
      return { ready };
    });
    Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true });

    curtain.change(update);
    await Promise.resolve();

    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('starts from where the visitor touched', () => {
    curtain.startFrom(12, 34);

    const { style } = document.documentElement;
    expect([style.getPropertyValue('--touch-x'), style.getPropertyValue('--touch-y')]).toEqual([
      '12px',
      '34px',
    ]);
  });
});
