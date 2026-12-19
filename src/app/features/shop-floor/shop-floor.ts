import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CREW } from '../../domain/crew';
import { Scenario, ShopStatus } from '../../domain/incident';
import { SHOP_PARTS } from '../../domain/shop-parts';
import { AgentFace } from '../agent-face/agent-face';
import { RoomFigure } from '../room-figure/room-figure';

/** The shop while it works. Each room is a button that takes a part of it down. */
@Component({
  selector: 'app-shop-floor',
  imports: [AgentFace, RoomFigure],
  templateUrl: './shop-floor.html',
  styleUrl: './shop-floor.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopFloor {
  readonly shop = input.required<ShopStatus | null>();
  readonly closed = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly broke = output<Scenario>();

  protected readonly crew = CREW;
  protected readonly chosen = signal<Scenario | null>(null);
  protected readonly rooms = computed(() =>
    SHOP_PARTS.map((part) => {
      const metrics = this.shop()?.metrics;
      return { ...part, reading: metrics && part.read(metrics) };
    }),
  );

  protected take(scenario: Scenario): void {
    this.chosen.set(scenario);
    this.broke.emit(scenario);
  }
}
