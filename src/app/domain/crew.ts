import { Actor } from './incident';

export type AgentName = 'TRIAGE' | 'LIBRARIAN' | 'INVESTIGATOR' | 'REVIEWER' | 'FIXER';

export interface Agent {
  readonly actor: AgentName;
  readonly name: string;
  readonly role: string;
}

export const CREW: readonly Agent[] = [
  { actor: 'TRIAGE', name: 'Triagem', role: 'Olha os sintomas e dá o primeiro palpite.' },
  {
    actor: 'LIBRARIAN',
    name: 'Pesquisa',
    role: 'Procura casos parecidos no que a equipe já aprendeu.',
  },
  {
    actor: 'INVESTIGATOR',
    name: 'Investigação',
    role: 'Pede logs, métricas e código até achar a causa.',
  },
  { actor: 'REVIEWER', name: 'Revisão', role: 'Tenta provar que a conclusão está errada.' },
  { actor: 'FIXER', name: 'Código', role: 'Escreve a correção para você avaliar.' },
];

export function agentOf(actor: Actor): Agent | undefined {
  return CREW.find((agent) => agent.actor === actor);
}

const EVIDENCE_NAMES: Record<string, string> = {
  metrics: 'métricas',
  logs: 'logs',
  'tool:get_thread_dump': 'thread dump',
  'tool:read_source': 'código-fonte',
  'tool:get_health': 'métricas ao vivo',
  'tool:get_recent_logs': 'logs recentes',
};

/** Names a citation in words that a visitor understands. */
export function evidenceName(citation: string): string {
  if (citation.startsWith('runbook:')) {
    return 'um manual da equipe';
  }
  if (citation.startsWith('postmortem:')) {
    return 'um incidente parecido';
  }
  return EVIDENCE_NAMES[citation] ?? citation.replace('tool:', '');
}
