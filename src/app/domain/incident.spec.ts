import { diagnosed, incident } from '../testing/fixtures';
import { Incident, IncidentStatus, Phase, phaseOf } from './incident';

const wrong = (status: IncidentStatus): Incident =>
  diagnosed({ status, diagnosis: { ...diagnosed().diagnosis!, correct: false } });

describe('phaseOf', () => {
  it.each<[Phase, Incident | null]>([
    ['calm', null],
    ['broken', incident()],
    ['deciding', diagnosed()],
    ['deciding', diagnosed({ status: 'REMEDIATING' })],
    ['solved', diagnosed({ status: 'RESOLVED' })],
    ['beaten', wrong('FAILED')],
    ['beaten', wrong('REJECTED')],
    ['closed', diagnosed({ status: 'REJECTED' })],
    ['closed', incident({ status: 'FAILED' })],
    ['closed', wrong('EXPIRED')],
  ])('is %s', (phase, current) => {
    expect(phaseOf(current)).toBe(phase);
  });
});
