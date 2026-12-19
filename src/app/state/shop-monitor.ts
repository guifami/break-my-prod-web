import { DOCUMENT, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, exhaustMap, filter, of, startWith, switchMap, timer } from 'rxjs';
import { ShopStatus } from '../domain/incident';
import { IncidentGateway } from '../ports/incident-gateway';

const READ_EVERY_MS = 1_500;

/** Reads the real metrics of the shop while the page is visible. */
@Injectable({ providedIn: 'root' })
export class ShopMonitor {
  private readonly gateway = inject(IncidentGateway);
  private readonly document = inject(DOCUMENT);
  private readonly restarts = new Subject<void>();

  readonly status = toSignal<ShopStatus | null>(
    this.restarts.pipe(
      startWith(undefined),
      switchMap(() => timer(0, READ_EVERY_MS)),
      filter(() => !this.document.hidden),
      exhaustMap(() => this.gateway.shop().pipe(catchError(() => of(null)))),
    ),
    { initialValue: null },
  );

  /** For the moments when the shop has just changed. */
  readNow(): void {
    this.restarts.next();
  }
}
