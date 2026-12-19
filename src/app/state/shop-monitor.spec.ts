import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { IncidentGateway } from '../ports/incident-gateway';
import { FakeGateway, SHOP } from '../testing/fixtures';
import { ShopMonitor } from './shop-monitor';

describe('ShopMonitor', () => {
  const page = { hidden: false };
  let gateway: FakeGateway;
  let monitor: ShopMonitor;

  beforeEach(() => {
    vi.useFakeTimers();
    page.hidden = false;
    gateway = new FakeGateway();
    TestBed.configureTestingModule({
      providers: [
        { provide: IncidentGateway, useValue: gateway },
        { provide: DOCUMENT, useValue: page },
      ],
    });
    monitor = TestBed.inject(ShopMonitor);
  });

  afterEach(() => vi.useRealTimers());

  it('keeps the latest reading of the shop', () => {
    expect(monitor.status()).toBeNull();
    vi.advanceTimersByTime(0);
    expect(monitor.status()).toEqual(SHOP);

    gateway.shopResult = throwError(() => new Error('offline'));
    vi.advanceTimersByTime(1_500);
    expect(monitor.status()).toBeNull();

    gateway.shopResult = of(SHOP);
    vi.advanceTimersByTime(1_500);
    expect(monitor.status()).toEqual(SHOP);
  });

  it('reads at once when the shop has just changed', () => {
    vi.advanceTimersByTime(100);
    monitor.readNow();
    vi.advanceTimersByTime(0);
    expect(gateway.calls).toEqual(['shop', 'shop']);
  });

  it('rests while nobody is looking', () => {
    page.hidden = true;
    vi.advanceTimersByTime(10_000);
    expect(gateway.calls).toEqual([]);
  });
});
