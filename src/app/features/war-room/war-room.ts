import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Incident, Phase, ShopStatus, TimelineEvent } from '../../domain/incident';
import { partOf } from '../../domain/shop-parts';
import { Conversation } from '../conversation/conversation';
import { Decision } from '../decision/decision';
import { Outcome } from '../outcome/outcome';
import { RoomFigure } from '../room-figure/room-figure';

/** Follows one incident from the failure to the end, beside the conversation of the agents. */
@Component({
  selector: 'app-war-room',
  imports: [Conversation, Decision, Outcome, RoomFigure],
  templateUrl: './war-room.html',
  styleUrl: './war-room.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'phase()' },
})
export class WarRoom {
  readonly incident = input.required<Incident>();
  readonly phase = input.required<Phase>();
  readonly events = input.required<readonly TimelineEvent[]>();
  readonly shop = input.required<ShopStatus | null>();
  /** It already happened. The live shop may still be closed. */
  readonly recorded = input.required<boolean>();
  readonly closed = input.required<boolean>();
  readonly mine = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly behind = input.required<boolean>();
  readonly approved = output<void>();
  readonly rejected = output<void>();
  readonly skipped = output<void>();
  readonly left = output<void>();

  protected readonly part = computed(() => partOf(this.incident().scenario));
  protected readonly stillBroken = computed(() => ['broken', 'deciding'].includes(this.phase()));
  protected readonly reading = computed(() => {
    const metrics = this.shop()?.metrics;
    return metrics && this.part().read(metrics);
  });
}
