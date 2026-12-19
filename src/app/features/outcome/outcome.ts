import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Incident, Phase, isWrong } from '../../domain/incident';
import { Sharing } from '../../ui/sharing';

/** How it ended, and what to do next. */
@Component({
  selector: 'app-outcome',
  templateUrl: './outcome.html',
  styleUrl: './outcome.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Outcome {
  readonly incident = input.required<Incident>();
  readonly phase = input.required<Phase>();
  readonly mine = input.required<boolean>();
  readonly left = output<void>();

  private readonly sharing = inject(Sharing);
  protected readonly copied = signal(false);

  protected readonly headline = computed(() => {
    const incident = this.incident();
    switch (this.phase()) {
      case 'solved':
        return isWrong(incident) ? 'A loja voltou ao ar.' : 'A IA acertou.';
      case 'beaten':
        return this.mine() ? 'Você venceu a IA.' : 'A IA perdeu esta.';
      default:
        return CLOSED[incident.status] ?? 'A investigação parou.';
    }
  });

  protected readonly verdict = computed(() => {
    const incident = this.incident();
    if (incident.diagnosis === null) {
      return 'Os agentes não chegaram a uma conclusão.';
    }
    return isWrong(incident)
      ? `Os agentes apontaram “${incident.diagnosis.title}”, e não era isso.`
      : `Os agentes acharam a causa certa em ${this.duration()}.`;
  });

  protected async share(): Promise<void> {
    const text =
      this.phase() === 'beaten'
        ? 'Derrubei uma loja Java de propósito e a IA não descobriu a causa. Sua vez:'
        : `Derrubei uma loja Java de propósito e a IA achou a causa em ${this.duration()}. Sua vez:`;
    this.copied.set(await this.sharing.share(text));
  }

  private duration(): string {
    const seconds = this.incident().secondsToDiagnosis ?? 0;
    if (seconds < 1) {
      return 'menos de 1 segundo';
    }
    return seconds === 1 ? '1 segundo' : `${seconds} segundos`;
  }
}

const CLOSED: Record<string, string> = {
  REJECTED: 'Correção recusada.',
  EXPIRED: 'O tempo acabou.',
};
