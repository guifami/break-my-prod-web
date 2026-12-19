import { SHOP } from '../testing/fixtures';
import { evidenceName } from './crew';
import { SHOP_PARTS } from './shop-parts';

describe('SHOP_PARTS', () => {
  it('reads the metric of each room', () => {
    expect(SHOP_PARTS.map((part) => part.read(SHOP.metrics).value)).toEqual([
      '3.000',
      '2',
      '1 de 3',
      '0',
    ]);
  });

  it('shows zero while a metric does not exist', () => {
    expect(SHOP_PARTS[0].read({}).value).toBe('0');
  });
});

describe('evidenceName', () => {
  it.each([
    ['tool:read_source', 'código-fonte'],
    ['tool:new_tool', 'new_tool'],
    ['runbook:stock-deadlock', 'um manual da equipe'],
    ['postmortem:DEADLOCK', 'um incidente parecido'],
  ])('translates %s', (citation, name) => {
    expect(evidenceName(citation)).toBe(name);
  });
});
