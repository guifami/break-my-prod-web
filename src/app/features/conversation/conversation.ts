import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { agentOf } from '../../domain/crew';
import { Incident, TimelineEvent } from '../../domain/incident';
import { AgentFace } from '../agent-face/agent-face';
import { PatchDiff } from '../patch-diff/patch-diff';

const NEAR_THE_END_PX = 80;

/** The timeline of the incident, told as a group chat. */
@Component({
  selector: 'app-conversation',
  imports: [AgentFace, PatchDiff],
  templateUrl: './conversation.html',
  styleUrl: './conversation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Conversation {
  readonly incident = input.required<Incident>();
  readonly events = input.required<readonly TimelineEvent[]>();
  readonly mine = input.required<boolean>();
  readonly working = input.required<boolean>();
  readonly behind = input.required<boolean>();
  readonly skipped = output<void>();

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private following = true;

  /** Messages in a row from the same author share one face and one name. */
  protected readonly turns = computed(() => {
    const turns: { first: TimelineEvent; events: TimelineEvent[] }[] = [];
    for (const event of this.events()) {
      const last = turns.at(-1);
      if (last?.first.actor === event.actor) {
        last.events.push(event);
      } else {
        turns.push({ first: event, events: [event] });
      }
    }
    return turns.map((turn) => ({ ...turn, agent: agentOf(turn.first.actor) }));
  });

  /** Keeps the newest message in view, unless the visitor went back to read. */
  protected readonly follow = afterRenderEffect(() => {
    this.events();
    this.working();
    const { nativeElement } = this.scroller();
    if (this.following) {
      nativeElement.scrollTop = nativeElement.scrollHeight;
    }
  });

  protected scrolled(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.scroller().nativeElement;
    this.following = scrollHeight - scrollTop - clientHeight < NEAR_THE_END_PX;
  }

  /** Real time since the failure, even when the page shows it slower. */
  protected elapsed(event: TimelineEvent): string {
    const milliseconds = Date.parse(event.occurredAt) - Date.parse(this.incident().openedAt);
    return `${(milliseconds / 1000).toFixed(1).replace('.', ',')} s`;
  }
}
