import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Incident, TimelineEvent } from '../domain/incident';
import { RecordedIncidents } from '../ports/incident-gateway';
import { diagnosed, event, incident } from '../testing/fixtures';
import { JsonRecordedIncidents, Recording } from './json-recorded-incidents';

const recording: Recording = {
  opened: incident(),
  investigation: { incident: diagnosed(), events: [event(1), event(2)] },
  approval: { incident: diagnosed({ status: 'RESOLVED' }), events: [event(3)] },
  rejection: { incident: diagnosed({ status: 'REJECTED' }), events: [event(4)] },
};

describe('JsonRecordedIncidents', () => {
  let recorded: RecordedIncidents;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RecordedIncidents, useClass: JsonRecordedIncidents },
      ],
    });
    recorded = TestBed.inject(RecordedIncidents);
    http = TestBed.inject(HttpTestingController);
  });

  function play(): { incidents: Incident[]; events: TimelineEvent[] } {
    const incidents: Incident[] = [];
    const events: TimelineEvent[] = [];
    recorded.open('DEADLOCK').subscribe((opened) => incidents.push(opened));
    http.match('recordings.json').forEach((request) => request.flush({ DEADLOCK: recording }));
    recorded.timeline('incident-1').subscribe((item) => events.push(item));
    recorded.byId('incident-1').subscribe((current) => incidents.push(current));
    return { incidents, events };
  }

  it('plays the investigation', () => {
    const { incidents, events } = play();

    expect(incidents).toEqual([recording.opened, recording.investigation.incident]);
    expect(events).toEqual([event(1), event(2)]);
  });

  it('ends as the visitor decides', () => {
    const decided = vi.fn();
    const approved = play();
    recorded.approve('incident-1').subscribe(decided);
    const rejected = play();
    recorded.reject('incident-1').subscribe(decided);

    expect(decided.mock.calls).toEqual([
      [recording.approval.incident],
      [recording.rejection.incident],
    ]);
    expect(approved.events.at(-1)).toEqual(event(3));
    expect(rejected.events).toEqual([event(1), event(2), event(4)]);
  });

  it('asks for the file again after a failure', () => {
    const failed = vi.fn();
    recorded.open('DEADLOCK').subscribe({ error: failed });
    http.expectOne('recordings.json').flush(null, { status: 503, statusText: 'Error' });

    recorded.open('DEADLOCK').subscribe();

    expect(failed).toHaveBeenCalledOnce();
    http.expectOne('recordings.json');
  });
});
