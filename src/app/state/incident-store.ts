import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  Subscription,
  catchError,
  exhaustMap,
  filter,
  retry,
  timer,
} from 'rxjs';
import { Incident, Scenario, Scoreboard, TimelineEvent, isOver } from '../domain/incident';
import {
  IncidentGateway,
  IncidentSource,
  LabBusyError,
  RecordedIncidents,
} from '../ports/incident-gateway';
import { Playback } from './playback';
import { ShopMonitor } from './shop-monitor';

const CHECK_EVERY_MS = 5_000;
const RETRY_AFTER_MS = 1_500;
const NOTICE_MS = 7_000;
/** Enough for the last events to arrive after the incident is over. */
const LAST_EVENTS_MS = 10_000;
const OFFLINE = 'Sem conexão com o servidor. Tentando de novo em alguns segundos.';
const BUSY = 'Alguém quebrou primeiro. Assista e decida o que fazer.';
const TOO_LATE = 'A decisão não foi registrada: o incidente já tinha mudado.';

/** State of the page. Components read signals and call methods, and never talk to the server. */
@Injectable({ providedIn: 'root' })
export class IncidentStore {
  private readonly gateway = inject(IncidentGateway);
  private readonly recordings = inject(RecordedIncidents);
  private readonly shop = inject(ShopMonitor);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reopened = toObservable(this.shop.closed).pipe(filter((closed) => !closed));
  private watching = Subscription.EMPTY;

  private readonly currentIncident = signal<Incident | null>(null);
  private readonly currentPlayback = signal<Playback | null>(null);
  private readonly timeline = signal<readonly TimelineEvent[]>([]);
  private readonly history = signal<readonly Incident[]>([]);
  private readonly score = signal<Scoreboard | null>(null);
  private readonly message = signal<string | null>(null);
  private readonly pending = signal(false);
  private readonly brokenHere = signal(false);
  private readonly source = signal<IncidentSource>(this.gateway);

  readonly incident = this.currentIncident.asReadonly();
  readonly playback = this.currentPlayback.asReadonly();
  readonly events = this.timeline.asReadonly();
  readonly latest = this.history.asReadonly();
  readonly scoreboard = this.score.asReadonly();
  readonly notice = this.message.asReadonly();
  readonly busy = this.pending.asReadonly();
  /** This visitor caused the incident, and is not only watching. */
  readonly mine = this.brokenHere.asReadonly();
  /** What is on the screen already happened, and is being played again. */
  readonly recorded = computed(() => this.source() === this.recordings);

  constructor() {
    this.destroyRef.onDestroy(() => this.leave());
  }

  /**
   * Loads the page and, while nothing is on the screen, looks for incidents of other visitors. A forgotten
   * tab stays quiet, so it does not keep the servers awake.
   */
  start(): void {
    this.reopened.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshRecord());
    timer(0, CHECK_EVERY_MS)
      .pipe(
        filter(() => this.isIdle() && !this.document.hidden),
        exhaustMap(() => this.gateway.active().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((active) => {
        this.forget(OFFLINE);
        if (active !== null && this.isIdle()) {
          this.source.set(this.gateway);
          this.watch(active, false);
        }
      });
  }

  /** While the shop is closed, the visitor watches how the agents handled the same failure before. */
  breakProduction(scenario: Scenario): void {
    this.source.set(this.shop.closed() ? this.recordings : this.gateway);
    this.run(
      this.source().open(scenario),
      (incident) => this.watch(incident, !this.recorded()),
      (failure) => {
        if (failure instanceof LabBusyError) {
          this.load(failure.activeIncident).subscribe((incident) => this.watch(incident, false));
          return BUSY;
        }
        return OFFLINE;
      },
    );
  }

  approve(incident: Incident): void {
    this.decide(this.source().approve(incident.id), incident);
  }

  reject(incident: Incident): void {
    this.decide(this.source().reject(incident.id), incident);
  }

  /** Goes back to the shop. */
  leave(): void {
    this.watching.unsubscribe();
    this.currentPlayback()?.stop();
    this.currentIncident.set(null);
    this.message.set(null);
  }

  private isIdle(): boolean {
    return this.currentIncident() === null && !this.pending();
  }

  private decide(decision: Observable<Incident>, incident: Incident): void {
    this.run(
      decision,
      (updated) => this.update(updated),
      () => {
        this.refresh(incident.id);
        return TOO_LATE;
      },
    );
  }

  private run(
    action: Observable<Incident>,
    onSuccess: (incident: Incident) => void,
    onFailure: (failure: unknown) => string,
  ): void {
    this.pending.set(true);
    this.message.set(null);
    action.subscribe({
      next: (incident) => {
        this.pending.set(false);
        onSuccess(incident);
      },
      error: (failure: unknown) => {
        this.pending.set(false);
        this.announce(onFailure(failure));
      },
    });
  }

  /** The status only changes on the screen after the visitor has seen the steps that led to it. */
  private watch(incident: Incident, mine: boolean): void {
    this.watching.unsubscribe();
    this.currentPlayback()?.stop();
    let statusChanged = false;
    const playback = new Playback(
      incident.status === 'INVESTIGATING',
      (event) => {
        statusChanged ||= event.type === 'STATUS';
        this.timeline.update((events) =>
          [...events, event].sort((a, b) => a.sequence - b.sequence),
        );
      },
      () => {
        if (statusChanged) {
          statusChanged = false;
          this.refresh(incident.id);
        }
      },
    );
    this.timeline.set([]);
    this.brokenHere.set(mine);
    this.currentPlayback.set(playback);
    this.currentIncident.set(incident);
    this.watching = this.source()
      .timeline(incident.id)
      .subscribe((event) => playback.add(event));
  }

  private refresh(id: string): void {
    this.load(id)
      .pipe(filter(() => this.currentIncident()?.id === id))
      .subscribe((incident) => this.update(incident));
  }

  private load(id: string): Observable<Incident> {
    return this.source()
      .byId(id)
      .pipe(
        retry({ count: 3, delay: RETRY_AFTER_MS }),
        catchError(() => {
          this.message.set(OFFLINE);
          return EMPTY;
        }),
      );
  }

  private update(incident: Incident): void {
    this.forget(OFFLINE);
    this.currentIncident.set(incident);
    if (isOver(incident)) {
      const finished = this.watching;
      setTimeout(() => finished.unsubscribe(), LAST_EVENTS_MS);
      this.refreshRecord();
    }
  }

  private refreshRecord(): void {
    this.gateway
      .latest()
      .pipe(catchError(() => EMPTY))
      .subscribe((items) => this.history.set(items));
    this.gateway
      .scoreboard()
      .pipe(catchError(() => EMPTY))
      .subscribe((score) => this.score.set(score));
  }

  /** Being offline stays on the screen until it is over. Everything else goes away by itself. */
  private announce(message: string): void {
    this.message.set(message);
    if (message !== OFFLINE) {
      setTimeout(() => this.forget(message), NOTICE_MS);
    }
  }

  private forget(message: string): void {
    this.message.update((current) => (current === message ? null : current));
  }
}
