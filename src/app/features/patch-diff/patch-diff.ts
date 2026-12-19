import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Patch } from '../../domain/incident';
import { aroundChanges, lineDiff } from '../../domain/line-diff';

const SYMBOLS = { same: ' ', removed: '-', added: '+', gap: '⋯' } as const;

@Component({
  selector: 'app-patch-diff',
  templateUrl: './patch-diff.html',
  styleUrl: './patch-diff.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatchDiff {
  readonly patch = input.required<Patch>();

  protected readonly symbols = SYMBOLS;
  protected readonly lines = computed(() =>
    aroundChanges(lineDiff(this.patch().original, this.patch().patched)),
  );
  protected readonly fileName = computed(() => this.patch().path.split('/').at(-1));
}
