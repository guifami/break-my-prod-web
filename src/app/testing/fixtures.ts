import { Observable, Subject, of } from 'rxjs';
import { Incident, Scenario, Scoreboard, ShopStatus, TimelineEvent } from '../domain/incident';
import { IncidentGateway, RecordedIncidents } from '../ports/incident-gateway';

export function incident(changes: Partial<Incident> = {}): Incident {
  return {
    id: 'incident-1',
    scenario: 'DEADLOCK',
    status: 'INVESTIGATING',
    openedAt: '2026-12-18T12:00:00Z',
    secondsToDiagnosis: null,
    diagnosis: null,
    patch: null,
    tokens: 0,
    outcome: null,
    pullRequest: null,
    ...changes,
  };
}

export function diagnosed(changes: Partial<Incident> = {}): Incident {
  return incident({
    status: 'AWAITING_APPROVAL',
    secondsToDiagnosis: 4,
    diagnosis: {
      rootCause: 'DEADLOCK',
      title: 'Deadlock entre threads',
      component: 'StockTransfer',
      summary: 'Locks em ordens opostas.',
      confidence: 0.93,
      citations: ['logs', 'metrics'],
      mitigation: 'Interromper as threads travadas',
      correct: true,
    },
    ...changes,
  });
}

export function event(sequence: number, changes: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    sequence,
    occurredAt: '2026-12-18T12:00:01.250Z',
    actor: 'TRIAGE',
    type: 'STEP',
    message: `message ${sequence}`,
    ...changes,
  };
}

export const SCOREBOARD: Scoreboard = {
  investigated: 4,
  correct: 3,
  resolved: 3,
  accuracy: 0.75,
  averageSecondsToDiagnosis: 3.25,
  tokens: 1200,
};

export const SHOP: ShopStatus = {
  healthy: true,
  metrics: {
    'cart.cache.entries': 3000,
    'jvm.threads.deadlocked': 2,
    'db.pool.active': 1,
    'db.pool.max': 3,
    'payments.queue.size': 0,
  },
};

/** Answers immediately with whatever each test sets. */
export class FakeGateway extends IncidentGateway {
  readonly stream = new Subject<TimelineEvent>();
  readonly calls: string[] = [];
  openResult: Observable<Incident> = of(incident());
  decisionResult: Observable<Incident> = of(diagnosed({ status: 'RESOLVED', outcome: 'ok' }));
  byIdResult: Observable<Incident> = of(diagnosed());
  activeResult: Observable<Incident | null> = of(null);
  latestResult: Observable<Incident[]> = of([]);
  scoreboardResult: Observable<Scoreboard> = of(SCOREBOARD);
  shopResult: Observable<ShopStatus | null> = of(SHOP);

  open(scenario: Scenario): Observable<Incident> {
    this.calls.push(`open ${scenario}`);
    return this.openResult;
  }

  approve(id: string): Observable<Incident> {
    this.calls.push(`approve ${id}`);
    return this.decisionResult;
  }

  reject(id: string): Observable<Incident> {
    this.calls.push(`reject ${id}`);
    return this.decisionResult;
  }

  byId(id: string): Observable<Incident> {
    this.calls.push(`byId ${id}`);
    return this.byIdResult;
  }

  active(): Observable<Incident | null> {
    this.calls.push('active');
    return this.activeResult;
  }

  latest(): Observable<Incident[]> {
    this.calls.push('latest');
    return this.latestResult;
  }

  scoreboard(): Observable<Scoreboard> {
    return this.scoreboardResult;
  }

  shop(): Observable<ShopStatus | null> {
    this.calls.push('shop');
    return this.shopResult;
  }

  timeline(id: string): Observable<TimelineEvent> {
    this.calls.push(`timeline ${id}`);
    return this.stream;
  }
}

export const RECORDED = incident({ id: 'recorded-DEADLOCK' });

/** Plays a recording that ends well, whatever the decision is. */
export class FakeRecordings extends RecordedIncidents {
  readonly calls: string[] = [];
  readonly stream = new Subject<TimelineEvent>();

  open(scenario: Scenario): Observable<Incident> {
    this.calls.push(`open ${scenario}`);
    return of(RECORDED);
  }

  approve(id: string): Observable<Incident> {
    this.calls.push(`approve ${id}`);
    return of(diagnosed({ id, status: 'RESOLVED' }));
  }

  reject(id: string): Observable<Incident> {
    this.calls.push(`reject ${id}`);
    return of(diagnosed({ id, status: 'REJECTED' }));
  }

  byId(id: string): Observable<Incident> {
    this.calls.push(`byId ${id}`);
    return of(diagnosed({ id }));
  }

  timeline(): Observable<TimelineEvent> {
    return this.stream;
  }
}
