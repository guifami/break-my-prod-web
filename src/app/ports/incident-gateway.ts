import { Observable } from 'rxjs';
import { Incident, Scenario, Scoreboard, ShopStatus, TimelineEvent } from '../domain/incident';

/** Someone else's incident is still running. */
export class LabBusyError extends Error {
  constructor(readonly activeIncident: string) {
    super('Another incident is still running');
  }
}

/** Everything the screens need from the outside world. */
export abstract class IncidentGateway {
  /** Fails with LabBusyError when another incident is running. */
  abstract open(scenario: Scenario): Observable<Incident>;
  abstract approve(id: string): Observable<Incident>;
  abstract reject(id: string): Observable<Incident>;
  abstract byId(id: string): Observable<Incident>;
  abstract active(): Observable<Incident | null>;
  abstract latest(): Observable<Incident[]>;
  abstract scoreboard(): Observable<Scoreboard>;
  /** Null while the shop cannot be reached. */
  abstract shop(): Observable<ShopStatus | null>;
  /** Past and live events. Never completes by itself: unsubscribe to stop watching. */
  abstract timeline(id: string): Observable<TimelineEvent>;
}
