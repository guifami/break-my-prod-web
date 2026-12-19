import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Scenario } from '../../domain/incident';

/** [x, y] of each cart. The pile reaches the ceiling. */
const PILE = [
  [6, 118],
  [50, 118],
  [94, 118],
  [138, 118],
  [182, 118],
  [26, 89],
  [70, 89],
  [114, 89],
  [158, 89],
  [48, 60],
  [92, 60],
  [136, 60],
  [70, 31],
  [114, 31],
];
const CUSTOMERS = [134, 108, 82, 56, 30, 4];

/** A room of the shop, drawn while it works and while it is broken. */
@Component({
  selector: 'app-room-figure',
  templateUrl: './room-figure.html',
  styleUrl: './room-figure.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.broken]': 'broken()' },
})
export class RoomFigure {
  readonly scenario = input.required<Scenario>();
  readonly broken = input(false);

  protected readonly pile = PILE;
  protected readonly customers = CUSTOMERS;
  protected readonly sockets = [72, 120, 168];
}
