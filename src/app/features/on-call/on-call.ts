import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CREW } from '../../domain/crew';
import { AgentFace } from '../agent-face/agent-face';

@Component({
  selector: 'app-on-call',
  imports: [AgentFace],
  templateUrl: './on-call.html',
  styleUrl: './on-call.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnCall {
  readonly awake = input.required<boolean>();
  protected readonly crew = CREW;
}
