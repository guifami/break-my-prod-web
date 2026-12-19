import { ApplicationRef, DOCUMENT, Injectable, inject } from '@angular/core';

/** Changes the scene with a wave that starts where the visitor touched. */
@Injectable({ providedIn: 'root' })
export class Curtain {
  private readonly application = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);

  startFrom(x: number, y: number): void {
    const { style } = this.document.documentElement;
    style.setProperty('--touch-x', `${x}px`);
    style.setProperty('--touch-y', `${y}px`);
  }

  change(update: () => void): void {
    if (!('startViewTransition' in this.document)) {
      update();
      return;
    }
    const transition = this.document.startViewTransition(() => {
      update();
      this.application.tick();
    });
    // The browser skips the animation in a hidden tab, and that is fine.
    transition.ready.catch(() => undefined);
  }
}
