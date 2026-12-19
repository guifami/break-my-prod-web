import { Scenario, ShopStatus } from './incident';

export interface Reading {
  readonly value: string;
  readonly label: string;
}

/** A room of the shop that the visitor can take down. */
export interface ShopPart {
  readonly scenario: Scenario;
  readonly name: string;
  readonly action: string;
  readonly brokenByYou: string;
  readonly brokenByOthers: string;
  readonly story: string;
  read(metrics: ShopStatus['metrics']): Reading;
}

const format = (value = 0) => new Intl.NumberFormat('pt-BR').format(value);

export const SHOP_PARTS: readonly ShopPart[] = [
  {
    scenario: 'MEMORY_LEAK',
    name: 'Carrinhos',
    action: 'Lotar a memória',
    brokenByYou: 'Você lotou a memória.',
    brokenByOthers: 'Lotaram a memória.',
    story: 'Carrinhos abandonados se acumulam e ninguém joga nada fora.',
    read: (metrics) => ({
      value: format(metrics['cart.cache.entries']),
      label: 'carrinhos parados',
    }),
  },
  {
    scenario: 'DEADLOCK',
    name: 'Estoque',
    action: 'Travar o estoque',
    brokenByYou: 'Você travou o estoque.',
    brokenByOthers: 'Travaram o estoque.',
    story: 'Duas entregas seguram, cada uma, o que a outra precisa. Nenhuma solta.',
    read: (metrics) => ({
      value: format(metrics['jvm.threads.deadlocked']),
      label: 'threads travadas',
    }),
  },
  {
    scenario: 'CONNECTION_LEAK',
    name: 'Pedidos',
    action: 'Esgotar as conexões',
    brokenByYou: 'Você esgotou as conexões.',
    brokenByOthers: 'Esgotaram as conexões.',
    story: 'Todas as linhas com o banco de dados foram ocupadas e nenhuma volta.',
    read: (metrics) => ({
      value: `${format(metrics['db.pool.active'])} de ${format(metrics['db.pool.max'])}`,
      label: 'conexões',
    }),
  },
  {
    scenario: 'MISSING_TIMEOUT',
    name: 'Pagamentos',
    action: 'Parar os pagamentos',
    brokenByYou: 'Você parou os pagamentos.',
    brokenByOthers: 'Pararam os pagamentos.',
    story: 'O gateway não responde, a loja espera para sempre e a fila cresce.',
    read: (metrics) => ({
      value: format(metrics['payments.queue.size']),
      label: 'pagamentos na fila',
    }),
  },
];

export function partOf(scenario: Scenario): ShopPart {
  return SHOP_PARTS.find((part) => part.scenario === scenario)!;
}
