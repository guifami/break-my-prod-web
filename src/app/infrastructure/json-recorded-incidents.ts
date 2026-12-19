import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, ReplaySubject, map, of, shareReplay } from 'rxjs';
import { Incident, Scenario, TimelineEvent } from '../domain/incident';
import { RecordedIncidents } from '../ports/incident-gateway';

interface Scene {
  readonly incident: Incident;
  readonly events: readonly TimelineEvent[];
}

/** One incident as the agents handled it, with both endings. */
export interface Recording {
  readonly opened: Incident;
  readonly investigation: Scene;
  readonly approval: Scene;
  readonly rejection: Scene;
}

/** Plays the incidents that scripts/record.mjs saved. It plays one at a time. */
@Injectable()
export class JsonRecordedIncidents extends RecordedIncidents {
  private readonly recordings = inject(HttpClient)
    .get<Record<Scenario, Recording>>('recordings.json')
    .pipe(shareReplay(1));
  private recording!: Recording;
  private incident!: Incident;
  private events!: ReplaySubject<TimelineEvent>;

  open(scenario: Scenario): Observable<Incident> {
    return this.recordings.pipe(
      map((recordings) => {
        this.recording = recordings[scenario];
        this.events = new ReplaySubject();
        this.play(this.recording.investigation);
        return this.recording.opened;
      }),
    );
  }

  approve(): Observable<Incident> {
    return this.play(this.recording.approval);
  }

  reject(): Observable<Incident> {
    return this.play(this.recording.rejection);
  }

  byId(): Observable<Incident> {
    return of(this.incident);
  }

  timeline(): Observable<TimelineEvent> {
    return this.events;
  }

  private play(scene: Scene): Observable<Incident> {
    this.incident = scene.incident;
    scene.events.forEach((event) => this.events.next(event));
    return this.byId();
  }
}
