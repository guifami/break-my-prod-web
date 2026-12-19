import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { IncidentGateway, LabBusyError } from '../ports/incident-gateway';
import { Playback } from './playback';

const CHECK_EVERY_MS = 5_000;
const RETRY_AFTER_MS = 1_500;
const NOTICE_MS = 7_000;
const OFFLINE = 'Sem conexão com o servidor. Tentando de novo em alguns segundos.';
const BUSY = 'Alguém quebrou primeiro. Assista e decida o que fazer.';
const TOO_LATE = 'A decisão não foi registrada: o incidente já tinha mudado.';

/** State of the page. Components read signals and call methods, and never talk to the server. */
@Injectable({ providedIn: 'root' })
export class IncidentStore {
  private readonly gateway = inject(IncidentGateway);
  private readonly destroyRef = inject(DestroyRef);
  private watching = Subscription.EMPTY;

  private readonly currentIncident = signal<Incident | null>(null);
  private readonly currentPlayback = signal<Playback | null>(null);
  private readonly timeline = signal<readonly TimelineEvent[]>([]);
  private readonly history = signal<readonly Incident[]>([]);
  private readonly score = signal<Scoreboard | null>(null);
  private readonly message = signal<string | null>(null);
  private readonly pending = signal(false);
  private readonly brokenHere = signal(false);

  readonly incident = this.currentIncident.asReadonly();
  readonly playback = this.currentPlayback.asReadonly();
  readonly events = this.timeline.asReadonly();
  readonly latest = this.history.asReadonly();
  readonly scoreboard = this.score.asReadonly();
  readonly notice = this.message.asReadonly();
  readonly busy = this.pending.asReadonly();
  /** This visitor caused the incident, and is not only watching. */
  readonly mine = this.brokenHere.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.leave());
  }

  /** Loads the page and, while nothing is on the screen, looks for incidents of other visitors. */
  start(): void {
    this.refreshRecord();
    timer(0, CHECK_EVERY_MS)
      .pipe(
        filter(() => this.isIdle()),
        exhaustMap(() => this.gateway.active().pipe(catchError(() => this.fail(OFFLINE)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((active) => {
        this.forget(OFFLINE);
        if (active !== null && this.isIdle()) {
          this.watch(active, false);
        }
      });
  }

  breakProduction(scenario: Scenario): void {
    this.run(
      this.gateway.open(scenario),
      (incident) => this.watch(incident, true),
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
    this.decide(this.gateway.approve(incident.id), incident);
  }

  reject(incident: Incident): void {
    this.decide(this.gateway.reject(incident.id), incident);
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
    this.watching = this.gateway.timeline(incident.id).subscribe((event) => playback.add(event));
  }

  private refresh(id: string): void {
    this.load(id)
      .pipe(filter(() => this.currentIncident()?.id === id))
      .subscribe((incident) => this.update(incident));
  }

  private load(id: string): Observable<Incident> {
    return this.gateway.byId(id).pipe(
      retry({ count: 3, delay: RETRY_AFTER_MS }),
      catchError(() => this.fail(OFFLINE)),
    );
  }

  private update(incident: Incident): void {
    this.forget(OFFLINE);
    this.currentIncident.set(incident);
    if (isOver(incident)) {
      this.refreshRecord();
    }
  }

  private refreshRecord(): void {
    this.gateway
      .latest()
      .pipe(catchError(() => this.fail(OFFLINE)))
      .subscribe((items) => this.history.set(items));
    this.gateway
      .scoreboard()
      .pipe(catchError(() => this.fail(OFFLINE)))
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

  private fail(message: string): Observable<never> {
    this.message.set(message);
    return EMPTY;
  }
}
