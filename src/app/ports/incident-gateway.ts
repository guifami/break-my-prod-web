import { Observable } from 'rxjs';
import { Incident, Scenario, Scoreboard, ShopStatus, TimelineEvent } from '../domain/incident';

/** Someone else's incident is still running. */
export class LabBusyError extends Error {
  constructor(readonly activeIncident: string) {
    super('Another incident is still running');
  }
}

/** Where an incident happens, from the failure to the decision. */
export abstract class IncidentSource {
  /** Fails with LabBusyError when another incident is running. */
  abstract open(scenario: Scenario): Observable<Incident>;
  abstract approve(id: string): Observable<Incident>;
  abstract reject(id: string): Observable<Incident>;
  abstract byId(id: string): Observable<Incident>;
  /** Past and live events. Never completes by itself: unsubscribe to stop watching. */
  abstract timeline(id: string): Observable<TimelineEvent>;
}

/** The live shop and its agents. */
export abstract class IncidentGateway extends IncidentSource {
  abstract active(): Observable<Incident | null>;
  abstract latest(): Observable<Incident[]>;
  abstract scoreboard(): Observable<Scoreboard>;
  /** Null while the shop cannot be reached. */
  abstract shop(): Observable<ShopStatus | null>;
}

/** Real incidents that already happened, to watch while the live shop is closed. */
export abstract class RecordedIncidents extends IncidentSource {}
