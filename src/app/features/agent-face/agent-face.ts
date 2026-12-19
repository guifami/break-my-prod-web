import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AgentName } from '../../domain/crew';

/** Each agent has its own shape, so the visitor recognizes who is talking. */
@Component({
  selector: 'app-agent-face',
  templateUrl: './agent-face.html',
  styleUrl: './agent-face.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentFace {
  readonly agent = input.required<AgentName>();
  readonly asleep = input(false);
}
