import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { Incident, Scenario, Scoreboard, ShopStatus, TimelineEvent } from '../domain/incident';
import { IncidentGateway, LabBusyError } from '../ports/incident-gateway';
import { ApiConfig } from './api-config';

@Injectable()
export class HttpIncidentGateway extends IncidentGateway {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ApiConfig);

  open(scenario: Scenario): Observable<Incident> {
    return this.http
      .post<Incident>(this.url('/incidents'), { scenario })
      .pipe(catchError((failure: HttpErrorResponse) => throwError(() => translate(failure))));
  }

  approve(id: string): Observable<Incident> {
    return this.http.post<Incident>(this.url(`/incidents/${id}/approval`), null);
  }

  reject(id: string): Observable<Incident> {
    return this.http.post<Incident>(this.url(`/incidents/${id}/rejection`), null);
  }

  byId(id: string): Observable<Incident> {
    return this.http.get<Incident>(this.url(`/incidents/${id}`));
  }

  active(): Observable<Incident | null> {
    return this.http.get<Incident | null>(this.url('/incidents/active'));
  }

  latest(): Observable<Incident[]> {
    return this.http.get<Incident[]>(this.url('/incidents'));
  }

  scoreboard(): Observable<Scoreboard> {
    return this.http.get<Scoreboard>(this.url('/scoreboard'));
  }

  shop(): Observable<ShopStatus | null> {
    return this.http.get<ShopStatus | null>(this.url('/shop'));
  }

  /** EventSource reconnects by itself and tells the server the last event it received. */
  timeline(id: string): Observable<TimelineEvent> {
    return new Observable((subscriber) => {
      const source = new EventSource(this.url(`/incidents/${id}/stream`));
      source.addEventListener('timeline', (event) => subscriber.next(JSON.parse(event.data)));
      return () => source.close();
    });
  }

  private url(path: string): string {
    return `${this.config.apiUrl}/api${path}`;
  }
}

function translate(failure: HttpErrorResponse): Error {
  return failure.status === 409 ? new LabBusyError(failure.error.activeIncident) : failure;
}
