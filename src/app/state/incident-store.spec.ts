import { TestBed } from '@angular/core/testing';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { Incident } from '../domain/incident';
import { IncidentGateway, LabBusyError } from '../ports/incident-gateway';
import { FakeGateway, SCOREBOARD, diagnosed, event, incident } from '../testing/fixtures';
import { IncidentStore } from './incident-store';

const offline = throwError(() => new Error('offline'));

describe('IncidentStore', () => {
  let gateway: FakeGateway;
  let store: IncidentStore;
  const checks = () => gateway.calls.filter((call) => call === 'active').length;

  beforeEach(() => {
    vi.useFakeTimers();
    gateway = new FakeGateway();
    TestBed.configureTestingModule({
      providers: [{ provide: IncidentGateway, useValue: gateway }],
    });
    store = TestBed.inject(IncidentStore);
  });

  afterEach(() => vi.useRealTimers());

  it('loads the record and waits while nothing is broken', () => {
    gateway.latestResult = of([incident({ status: 'RESOLVED' })]);

    store.start();
    vi.advanceTimersByTime(0);

    expect(store.latest()).toHaveLength(1);
    expect(store.scoreboard()).toEqual(SCOREBOARD);
    expect(store.incident()).toBeNull();
  });

  it('joins an incident that another visitor caused and stops looking for others', () => {
    store.start();
    vi.advanceTimersByTime(0);
    gateway.activeResult = of(incident({ id: 'other' }));

    vi.advanceTimersByTime(5_000);

    expect(store.incident()?.id).toBe('other');
    expect(store.mine()).toBe(false);
    const before = checks();
    vi.advanceTimersByTime(20_000);
    expect(checks()).toBe(before);
  });

  it('does not replace the incident that the visitor opened while a check was running', () => {
    const answer = new Subject<Incident | null>();
    gateway.activeResult = answer;
    store.start();
    vi.advanceTimersByTime(0);
    store.breakProduction('DEADLOCK');

    answer.next(incident({ id: 'other' }));

    expect(store.incident()?.id).toBe('incident-1');
    expect(store.mine()).toBe(true);
  });

  it('warns while offline and recovers by itself', () => {
    gateway.activeResult = offline;
    gateway.latestResult = offline;
    gateway.scoreboardResult = offline;
    store.start();
    vi.advanceTimersByTime(0);
    expect(store.notice()).toContain('Sem conexão');

    gateway.activeResult = of(null);
    vi.advanceTimersByTime(5_000);
    expect(store.notice()).toBeNull();
  });

  it('changes the status only after the visitor has seen the steps', () => {
    store.breakProduction('DEADLOCK');
    gateway.stream.next(event(1, { type: 'STATUS' }));
    gateway.stream.next(event(3, { type: 'STATUS' }));
    gateway.stream.next(event(2));
    expect(store.events().map((item) => item.sequence)).toEqual([1]);
    expect(store.incident()?.status).toBe('INVESTIGATING');

    vi.runOnlyPendingTimers();
    vi.runOnlyPendingTimers();
    expect(store.events().map((item) => item.sequence)).toEqual([1, 2, 3]);
    expect(store.incident()?.status).toBe('INVESTIGATING');

    vi.runOnlyPendingTimers();
    expect(store.incident()).toEqual(diagnosed());
  });

  it('does not ask for the incident again when no status changed', () => {
    store.breakProduction('DEADLOCK');
    gateway.stream.next(event(1));
    vi.runOnlyPendingTimers();

    expect(gateway.calls).not.toContain('byId incident-1');
  });

  it('shows the running incident when someone was faster', () => {
    gateway.openResult = throwError(() => new LabBusyError('other'));
    gateway.byIdResult = of(incident({ id: 'other' }));

    store.breakProduction('DEADLOCK');

    expect(store.incident()?.id).toBe('other');
    expect(store.mine()).toBe(false);
    expect(store.notice()).toContain('Alguém quebrou primeiro');
    vi.advanceTimersByTime(7_000);
    expect(store.notice()).toBeNull();
  });

  it('keeps saying that it is offline until the server answers', () => {
    gateway.openResult = offline;

    store.breakProduction('DEADLOCK');
    vi.advanceTimersByTime(60_000);

    expect(store.incident()).toBeNull();
    expect(store.busy()).toBe(false);
    expect(store.notice()).toContain('Sem conexão');
  });

  it('approves and updates the record', () => {
    store.breakProduction('DEADLOCK');

    store.approve(diagnosed());

    expect(gateway.calls).toContain('approve incident-1');
    expect(store.incident()?.status).toBe('RESOLVED');
    expect(gateway.calls.at(-1)).toBe('latest');
  });

  it('is busy until the decision is answered', () => {
    gateway.decisionResult = NEVER;

    store.reject(diagnosed());

    expect(gateway.calls).toContain('reject incident-1');
    expect(store.busy()).toBe(true);
  });

  it('shows the current state when the decision came too late', () => {
    store.breakProduction('DEADLOCK');
    gateway.decisionResult = throwError(() => new Error('409'));
    gateway.byIdResult = of(diagnosed({ status: 'EXPIRED' }));

    store.approve(diagnosed());

    expect(store.incident()?.status).toBe('EXPIRED');
    expect(store.notice()).toContain('A decisão não foi registrada');
  });

  it('tries again when a refresh fails, and then keeps what it knows', () => {
    gateway.byIdResult = offline;
    gateway.openResult = of(diagnosed());
    store.breakProduction('DEADLOCK');

    gateway.stream.next(event(1, { type: 'STATUS' }));
    expect(store.notice()).toBeNull();
    vi.advanceTimersByTime(4_500);

    expect(store.incident()).toEqual(diagnosed());
    expect(store.notice()).toContain('Sem conexão');
  });

  it('goes back to the shop, ignores late answers and looks for incidents again', () => {
    const answer = new Subject<Incident>();
    store.start();
    store.breakProduction('DEADLOCK');
    gateway.byIdResult = answer;
    gateway.stream.next(event(1, { type: 'STATUS' }));
    vi.runOnlyPendingTimers();

    store.leave();
    answer.next(diagnosed());

    expect(store.incident()).toBeNull();
    expect(gateway.stream.observed).toBe(false);
    const before = checks();
    vi.advanceTimersByTime(5_000);
    expect(checks()).toBe(before + 1);
  });

  it('watches only the newest incident, and nothing after the page closes', () => {
    store.breakProduction('DEADLOCK');
    store.breakProduction('MEMORY_LEAK');
    gateway.stream.next(event(1));
    expect(store.events()).toHaveLength(1);

    TestBed.resetTestingModule();
    expect(gateway.stream.observed).toBe(false);
  });
});
