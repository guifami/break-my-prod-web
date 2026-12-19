export type Scenario = 'MEMORY_LEAK' | 'DEADLOCK' | 'CONNECTION_LEAK' | 'MISSING_TIMEOUT';

export type IncidentStatus =
  | 'INVESTIGATING'
  | 'AWAITING_APPROVAL'
  | 'REMEDIATING'
  | 'RESOLVED'
  | 'REJECTED'
  | 'FAILED'
  | 'EXPIRED';

export type Actor =
  | 'VISITOR'
  | 'SYSTEM'
  | 'TRIAGE'
  | 'LIBRARIAN'
  | 'INVESTIGATOR'
  | 'REVIEWER'
  | 'FIXER'
  | 'OPERATOR';

export type EventType =
  'STATUS' | 'STEP' | 'EVIDENCE' | 'TOOL_CALL' | 'DIAGNOSIS' | 'OBJECTION' | 'PATCH' | 'ERROR';

export interface Diagnosis {
  readonly rootCause: string;
  readonly title: string;
  readonly component: string;
  readonly summary: string;
  readonly confidence: number;
  readonly citations: readonly string[];
  readonly mitigation: string;
  readonly correct: boolean;
}

export interface Patch {
  readonly path: string;
  readonly original: string;
  readonly patched: string;
  readonly explanation: string;
}

export interface Incident {
  readonly id: string;
  readonly scenario: Scenario;
  readonly status: IncidentStatus;
  readonly openedAt: string;
  readonly secondsToDiagnosis: number | null;
  readonly diagnosis: Diagnosis | null;
  readonly patch: Patch | null;
  readonly tokens: number;
  readonly outcome: string | null;
  readonly pullRequest: string | null;
}

export interface TimelineEvent {
  readonly sequence: number;
  readonly occurredAt: string;
  readonly actor: Actor;
  readonly type: EventType;
  readonly message: string;
}

export interface Scoreboard {
  readonly investigated: number;
  readonly correct: number;
  readonly resolved: number;
  readonly accuracy: number;
  readonly averageSecondsToDiagnosis: number;
  readonly tokens: number;
}

/** Live reading of the shop. */
export interface ShopStatus {
  readonly healthy: boolean;
  readonly metrics: Readonly<Record<string, number>>;
}

/**
 * What the visitor is living through:
 * the shop is fine, it is broken, the agents wait for a decision, the agents won, the visitor won,
 * or it ended with no winner.
 */
export type Phase = 'calm' | 'broken' | 'deciding' | 'solved' | 'beaten' | 'closed';

export function phaseOf(incident: Incident | null): Phase {
  if (incident === null) {
    return 'calm';
  }
  switch (incident.status) {
    case 'INVESTIGATING':
      return 'broken';
    case 'AWAITING_APPROVAL':
    case 'REMEDIATING':
      return 'deciding';
    case 'RESOLVED':
      return 'solved';
    case 'EXPIRED':
      return 'closed';
    case 'REJECTED':
    case 'FAILED':
      return isWrong(incident) ? 'beaten' : 'closed';
  }
}

/** The agents reached a conclusion and it was not the real cause. */
export function isWrong(incident: Incident): boolean {
  return incident.diagnosis !== null && !incident.diagnosis.correct;
}

export function isOver(incident: Incident): boolean {
  return !['INVESTIGATING', 'AWAITING_APPROVAL', 'REMEDIATING'].includes(incident.status);
}
