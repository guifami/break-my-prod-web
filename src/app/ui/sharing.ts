import { DOCUMENT, Injectable, inject } from '@angular/core';

/** Uses the share sheet of the device, or the clipboard where there is none. */
@Injectable({ providedIn: 'root' })
export class Sharing {
  private readonly document = inject(DOCUMENT);
  private readonly navigator = this.document.defaultView!.navigator;

  get pageUrl(): string {
    return this.document.location.href.replace(/#.*$/, '');
  }

  /** Answers whether the text ended up in the clipboard. */
  async share(text: string): Promise<boolean> {
    if ('share' in this.navigator) {
      // Closing the share sheet rejects the promise, and is not an error.
      await this.navigator.share({ text, url: this.pageUrl }).catch(() => undefined);
      return false;
    }
    return this.copy(`${text} ${this.pageUrl}`);
  }

  copy(text: string): Promise<boolean> {
    return this.navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  }
}
