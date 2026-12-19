import { DOCUMENT, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  distinctUntilChanged,
  exhaustMap,
  filter,
  map,
  of,
  share,
  startWith,
  switchMap,
  timer,
} from 'rxjs';
import { ShopStatus } from '../domain/incident';
import { IncidentGateway } from '../ports/incident-gateway';

const READ_EVERY_MS = 1_500;
const CLOSED_AFTER_MS = 4_000;

/** Reads the real metrics of the shop while the page is visible. */
@Injectable({ providedIn: 'root' })
export class ShopMonitor {
  private readonly gateway = inject(IncidentGateway);
  private readonly document = inject(DOCUMENT);
  private readonly restarts = new Subject<void>();

  private readonly readings = this.restarts.pipe(
    startWith(undefined),
    switchMap(() => timer(0, READ_EVERY_MS)),
    filter(() => !this.document.hidden),
    exhaustMap(() => this.gateway.shop().pipe(catchError(() => of(null)))),
    share(),
  );

  readonly status = toSignal<ShopStatus | null>(this.readings, { initialValue: null });

  /** Nobody can break the shop now, because its servers are still starting. */
  readonly closed = toSignal(
    this.readings.pipe(
      startWith(null),
      map((reading) => reading === null),
      distinctUntilChanged(),
      switchMap((missing) => (missing ? timer(CLOSED_AFTER_MS).pipe(map(() => true)) : of(false))),
    ),
    { initialValue: false },
  );

  /** For the moments when the shop has just changed. */
  readNow(): void {
    this.restarts.next();
  }
}
