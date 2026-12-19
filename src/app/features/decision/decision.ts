import { PercentPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { evidenceName } from '../../domain/crew';
import { Incident } from '../../domain/incident';

/** The agents finished. Now a person decides. */
@Component({
  selector: 'app-decision',
  imports: [PercentPipe],
  templateUrl: './decision.html',
  styleUrl: './decision.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Decision {
  readonly incident = input.required<Incident>();
  readonly busy = input.required<boolean>();
  readonly approved = output<void>();
  readonly rejected = output<void>();

  protected readonly diagnosis = computed(() => this.incident().diagnosis!);
  protected readonly question = computed(() => {
    const { title } = this.diagnosis();
    return `É ${title.charAt(0).toLowerCase()}${title.slice(1)}?`;
  });
  protected readonly evidence = computed(() =>
    new Intl.ListFormat('pt-BR').format(new Set(this.diagnosis().citations.map(evidenceName))),
  );
}
