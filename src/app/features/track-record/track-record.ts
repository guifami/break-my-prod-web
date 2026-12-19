import { DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Incident, Scoreboard, isWrong } from '../../domain/incident';
import { partOf } from '../../domain/shop-parts';

@Component({
  selector: 'app-track-record',
  imports: [DatePipe, DecimalPipe, PercentPipe],
  templateUrl: './track-record.html',
  styleUrl: './track-record.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackRecord {
  readonly scoreboard = input.required<Scoreboard | null>();
  readonly incidents = input.required<readonly Incident[]>();

  protected readonly partOf = partOf;

  /** Incidents that ended without a conclusion have no winner. */
  protected result(incident: Incident): string {
    if (incident.diagnosis === null) {
      return 'Sem conclusão';
    }
    return isWrong(incident) ? 'Visitante venceu' : 'IA acertou';
  }
}
