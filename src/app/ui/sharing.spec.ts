import { TestBed } from '@angular/core/testing';
import { Sharing } from './sharing';

describe('Sharing', () => {
  const writeText = vi.fn();
  let sharing: Sharing;

  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    sharing = TestBed.inject(Sharing);
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('opens the share sheet of the device, and accepts that the visitor closes it', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });

    expect(await sharing.share('Sua vez:')).toBe(false);

    expect(share).toHaveBeenCalledWith({ text: 'Sua vez:', url: sharing.pageUrl });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the text where there is no share sheet', async () => {
    expect(await sharing.share('Sua vez:')).toBe(true);

    expect(writeText).toHaveBeenCalledWith(`Sua vez: ${sharing.pageUrl}`);
  });

  it('tells when the browser refuses the clipboard', async () => {
    writeText.mockRejectedValue(new Error('denied'));

    expect(await sharing.copy('text')).toBe(false);
  });
});
