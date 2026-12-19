import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { TimelineEvent } from '../domain/incident';
import { IncidentGateway, LabBusyError } from '../ports/incident-gateway';
import { SCOREBOARD, SHOP, event, incident } from '../testing/fixtures';
import { ApiConfig } from './api-config';
import { HttpIncidentGateway } from './http-incident-gateway';

const API = 'https://api.example/api';

class FakeEventSource {
  static last: FakeEventSource;
  closed = false;
  private listener: (event: { data: string }) => void = () => undefined;

  constructor(readonly url: string) {
    FakeEventSource.last = this;
  }

  addEventListener(_name: string, listener: (event: { data: string }) => void): void {
    this.listener = listener;
  }

  emit(data: unknown): void {
    this.listener({ data: JSON.stringify(data) });
  }

  close(): void {
    this.closed = true;
  }
}

describe('HttpIncidentGateway', () => {
  let gateway: IncidentGateway;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.stubGlobal('EventSource', FakeEventSource);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ApiConfig, useValue: { apiUrl: 'https://api.example' } },
        { provide: IncidentGateway, useClass: HttpIncidentGateway },
      ],
    });
    gateway = TestBed.inject(IncidentGateway);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('opens an incident with the chosen scenario', () => {
    const received = vi.fn();
    gateway.open('DEADLOCK').subscribe(received);

    const request = http.expectOne({ method: 'POST', url: `${API}/incidents` });
    expect(request.request.body).toEqual({ scenario: 'DEADLOCK' });
    request.flush(incident());
    expect(received).toHaveBeenCalledWith(incident());
  });

  it('tells which incident is running when the lab is busy', () => {
    const failed = vi.fn();
    gateway.open('DEADLOCK').subscribe({ error: failed });

    http
      .expectOne(`${API}/incidents`)
      .flush({ activeIncident: 'other' }, { status: 409, statusText: 'Conflict' });

    expect(failed.mock.calls[0][0]).toBeInstanceOf(LabBusyError);
    expect(failed.mock.calls[0][0].activeIncident).toBe('other');
  });

  it('keeps other failures as they are', () => {
    const failed = vi.fn();
    gateway.open('DEADLOCK').subscribe({ error: failed });

    http.expectOne(`${API}/incidents`).flush(null, { status: 500, statusText: 'Error' });

    expect(failed.mock.calls[0][0].status).toBe(500);
  });

  it('uses the right address for each operation', () => {
    const operations: [Observable<unknown>, string, string, object | null][] = [
      [gateway.approve('1'), 'POST', '/incidents/1/approval', incident()],
      [gateway.reject('1'), 'POST', '/incidents/1/rejection', incident()],
      [gateway.byId('1'), 'GET', '/incidents/1', incident()],
      [gateway.active(), 'GET', '/incidents/active', null],
      [gateway.latest(), 'GET', '/incidents', [incident()]],
      [gateway.scoreboard(), 'GET', '/scoreboard', SCOREBOARD],
      [gateway.shop(), 'GET', '/shop', SHOP],
    ];

    for (const [operation, method, path, answer] of operations) {
      const received = vi.fn();
      operation.subscribe(received);
      http.expectOne({ method, url: API + path }).flush(answer);
      expect(received).toHaveBeenCalledWith(answer);
    }
  });

  it('streams the timeline and closes the connection when nobody is watching', () => {
    const received: TimelineEvent[] = [];
    const watching = gateway.timeline('1').subscribe((item) => received.push(item));

    expect(FakeEventSource.last.url).toBe(`${API}/incidents/1/stream`);
    FakeEventSource.last.emit(event(1));
    expect(received).toEqual([event(1)]);

    watching.unsubscribe();
    expect(FakeEventSource.last.closed).toBe(true);
  });
});
