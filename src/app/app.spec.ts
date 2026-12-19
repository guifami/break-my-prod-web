import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { App } from './app';
import { Incident } from './domain/incident';
import { ApiConfig } from './infrastructure/api-config';
import { IncidentGateway, RecordedIncidents } from './ports/incident-gateway';
import { ShopMonitor } from './state/shop-monitor';
import {
  FakeGateway,
  FakeRecordings,
  SCOREBOARD,
  SHOP,
  diagnosed,
  event,
  incident,
} from './testing/fixtures';
import { Sharing } from './ui/sharing';

registerLocaleData(localePt);

const wrong = { ...diagnosed().diagnosis!, title: 'Vazamento de memória', correct: false };

/** The page as a visitor uses it: only the server and the share sheet are fake. */
describe('App', () => {
  const sharing = { share: vi.fn(), copy: vi.fn() };
  const config = { apiUrl: 'https://api.example', repositoryUrl: '' };
  let gateway: FakeGateway;
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;

  beforeEach(() => {
    gateway = new FakeGateway();
    config.repositoryUrl = '';
    sharing.share.mockReset().mockResolvedValue(true);
    sharing.copy.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: IncidentGateway, useValue: gateway },
        { provide: RecordedIncidents, useValue: new FakeRecordings() },
        { provide: ApiConfig, useValue: config },
        { provide: Sharing, useValue: sharing },
        { provide: LOCALE_ID, useValue: 'pt-BR' },
      ],
    });
  });

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
    await settle();
  }

  /** Lets the first check of the server, the new scene and the focus happen. */
  async function settle(): Promise<void> {
    for (let round = 0; round < 3; round++) {
      await new Promise((resolve) => setTimeout(resolve, 3));
      await fixture.whenStable();
    }
  }

  async function click(label: string): Promise<void> {
    button(label).click();
    await settle();
  }

  function button(label: string): HTMLButtonElement {
    const found = [...page.querySelectorAll('button')].find((item) =>
      item.textContent.includes(label),
    );
    expect(found, `button "${label}"`).toBeDefined();
    return found!;
  }

  const headline = () => page.querySelector('h1')!.textContent;
  const text = (selector: string) => page.querySelector(selector)!.textContent;

  async function broke(current: Incident): Promise<void> {
    gateway.openResult = of(current);
    await open();
    await click('Travar o estoque');
  }

  async function watching(current: Incident): Promise<void> {
    gateway.activeResult = of(current);
    await open();
  }

  it('invites the visitor to take the shop down', async () => {
    await open();

    expect(headline()).toContain('Derrube esta loja.');
    expect(page.querySelectorAll('app-shop-floor li button')).toHaveLength(4);
    expect(text('app-shop-floor')).toContain('3.000 carrinhos parados');
    expect(page.querySelectorAll('app-on-call .asleep')).toHaveLength(5);
    expect(page.textContent).not.toContain('Código-fonte');
  });

  it('keeps the rooms usable when there is no reading of the shop', async () => {
    gateway.shopResult = of(null);
    await open();

    expect(text('.reading').trim()).toBe('');
    expect(button('Travar o estoque').disabled).toBe(false);
  });

  it('tells which room is going down and blocks the others', async () => {
    gateway.openResult = NEVER;
    await open();
    await click('Travar o estoque');

    expect(button('Derrubando…').disabled).toBe(true);
    expect(button('Lotar a memória').disabled).toBe(true);
  });

  it('goes from the failure to the decision and to the result', async () => {
    await open();
    await click('Travar o estoque');
    expect(headline()).toBe('Você travou o estoque.');
    expect(document.activeElement).toBe(page.querySelector('h1'));
    expect(page.querySelector('.stage')?.classList).toContain('broken');
    expect(text('.scene')).toContain('2 threads travadas');

    gateway.stream.next(
      event(1, { actor: 'VISITOR', type: 'STATUS', message: 'Quebrou a produção' }),
    );
    gateway.stream.next(event(2, { message: 'Primeira hipótese' }));
    gateway.stream.next(
      event(3, { actor: 'SYSTEM', type: 'STATUS', message: 'Aguardando aprovação' }),
    );
    await settle();
    expect(text('app-conversation')).toContain('Você');
    expect(text('app-conversation')).not.toContain('Primeira hipótese');

    await click('Ver a conclusão');
    expect(text('app-conversation')).toContain('Primeira hipótese');
    expect(text('app-conversation')).toContain('1,3 s');
    expect(headline()).toBe('É deadlock entre threads?');
    expect(text('app-decision')).toContain('93%');
    expect(text('app-decision')).toContain('logs e métricas');

    await click('Aprovar a correção');
    expect(gateway.calls).toContain('approve incident-1');
    expect(headline()).toBe('A IA acertou.');

    await click('Quebrar outra coisa');
    expect(headline()).toContain('Derrube esta loja.');
  });

  it('does not steal the focus from someone who is using the page', async () => {
    await open();
    const link = page.querySelector<HTMLElement>('nav a')!;
    link.focus();

    await click('Travar o estoque');

    expect(document.activeElement).toBe(link);
  });

  it('does not pull back to the top someone who is reading the sections below', async () => {
    await open();
    vi.stubGlobal('scrollY', 5_000);

    await click('Travar o estoque');

    expect(document.activeElement).toBe(document.body);
    vi.unstubAllGlobals();
  });

  it('lets the visitor reject, and waits for the answer', async () => {
    await broke(diagnosed({ diagnosis: { ...diagnosed().diagnosis!, citations: [] } }));
    expect(text('app-decision')).toContain('não citaram evidências');
    gateway.decisionResult = NEVER;

    await click('Recusar');

    expect(gateway.calls).toContain('reject incident-1');
    expect(button('Aplicando…').disabled).toBe(true);
  });

  it('tells the story as a conversation', async () => {
    const patch = {
      path: 'lab/shop/StockTransfer.java',
      original: 'a\nb',
      patched: 'a\nc',
      explanation: 'Por isso.',
    };
    await watching(diagnosed({ patch }));
    gateway.stream.next(event(1, { actor: 'VISITOR', message: 'Quebrou a produção' }));
    gateway.stream.next(event(2, { actor: 'SYSTEM', type: 'ERROR', message: 'Uma fonte falhou' }));
    gateway.stream.next(event(3, { actor: 'LIBRARIAN', message: 'Encontrou um caso' }));
    gateway.stream.next(event(4, { actor: 'LIBRARIAN', message: 'Encontrou outro' }));
    gateway.stream.next(
      event(5, { actor: 'FIXER', type: 'PATCH', message: 'Escreveu uma correção' }),
    );
    await settle();

    expect(text('.visitor')).toContain('Visitante');
    expect(text('.note.error')).toBe('Uma fonte falhou');
    expect(page.querySelectorAll('article')).toHaveLength(3);
    expect(text('app-patch-diff caption').trim()).toBe('StockTransfer.java');
    expect(text('tr.removed')).toContain('b');
    expect(text('tr.added')).toContain('c');
  });

  it('follows the newest message, unless the visitor went back to read', async () => {
    await watching(diagnosed());
    const scroller = page.querySelector('.scroller')!;
    Object.defineProperties(scroller, {
      scrollHeight: { value: 900 },
      clientHeight: { value: 300 },
    });

    gateway.stream.next(event(1));
    await settle();
    expect(scroller.scrollTop).toBe(900);

    scroller.scrollTop = 100;
    scroller.dispatchEvent(new Event('scroll'));
    gateway.stream.next(event(2));
    await settle();
    expect(scroller.scrollTop).toBe(100);
  });

  it('starts the wave where the visitor touched', async () => {
    await open();

    page
      .querySelector('.stage')!
      .dispatchEvent(new MouseEvent('pointerdown', { clientX: 7, clientY: 9 }));

    expect(document.documentElement.style.getPropertyValue('--touch-x')).toBe('7px');
  });

  describe('when it ends', () => {
    it.each<[string, string, Partial<Incident>]>([
      ['A IA acertou.', 'em 4 segundos', { status: 'RESOLVED' }],
      ['A IA acertou.', 'em 1 segundo.', { status: 'RESOLVED', secondsToDiagnosis: 1 }],
      ['A IA acertou.', 'em menos de 1 segundo', { status: 'RESOLVED', secondsToDiagnosis: null }],
      ['A loja voltou ao ar.', 'e não era isso', { status: 'RESOLVED', diagnosis: wrong }],
      ['Você venceu a IA.', 'Vazamento de memória', { status: 'FAILED', diagnosis: wrong }],
      ['Correção recusada.', 'a causa certa', { status: 'REJECTED' }],
      ['O tempo acabou.', 'a causa certa', { status: 'EXPIRED' }],
      [
        'A investigação parou.',
        'não chegaram a uma conclusão',
        { status: 'FAILED', diagnosis: null },
      ],
    ])('says "%s" and "%s"', async (title, explanation, changes) => {
      await broke(diagnosed({ outcome: 'Fim.', ...changes }));

      expect(headline()).toBe(title);
      expect(text('.verdict')).toContain(explanation);
      expect(text('app-outcome')).toContain('Fim.');
    });

    it('does not give the victory to someone who only watched', async () => {
      await watching(diagnosed({ status: 'FAILED', diagnosis: wrong }));

      expect(headline()).toBe('A IA perdeu esta.');
    });

    it.each<[string, Partial<Incident>]>([
      ['a IA achou a causa em 4 segundos', { status: 'RESOLVED' }],
      ['a IA não descobriu a causa', { status: 'FAILED', diagnosis: wrong }],
    ])('challenges a friend saying that %s', async (message, changes) => {
      await broke(diagnosed({ pullRequest: 'https://github.com/o/r/pull/1', ...changes }));

      await click('Desafiar alguém');

      expect(sharing.share).toHaveBeenCalledWith(expect.stringContaining(message));
      expect(button('Texto copiado')).toBeDefined();
      const links = [...page.querySelectorAll<HTMLAnchorElement>('app-outcome a')].map(
        (link) => link.href,
      );
      expect(links).toEqual(['https://github.com/o/r/pull/1']);
    });
  });

  it('shows who is winning', async () => {
    gateway.latestResult = of([
      diagnosed({ id: '1', status: 'RESOLVED' }),
      diagnosed({ id: '2', status: 'FAILED', diagnosis: wrong }),
      incident({ id: '3', status: 'EXPIRED' }),
    ]);
    await open();

    expect([...page.querySelectorAll('.board strong')].map((item) => item.textContent)).toEqual([
      '3',
      '1',
    ]);
    expect(text('.summary')).toContain('75%');
    expect(text('.summary')).toContain('3,3 s');
    expect([...page.querySelectorAll('.result')].map((item) => item.textContent)).toEqual([
      'IA acertou',
      'Visitante venceu',
      'Sem conclusão',
    ]);
  });

  it('invites the first visitor when there is no record yet', async () => {
    gateway.scoreboardResult = of({ ...SCOREBOARD, investigated: 0, correct: 0 });
    await open();

    expect(text('.summary')).toContain('O primeiro pode ser o seu');
  });

  it('shows no score while it loads', async () => {
    gateway.scoreboardResult = NEVER;
    await open();

    expect(page.querySelector('.board')).toBeNull();
  });

  it('copies the MCP address', async () => {
    await open();

    await click('Copiar');

    expect(sharing.copy).toHaveBeenCalledWith('https://api.example/mcp');
    expect(button('Copiado')).toBeDefined();
  });

  it('links to the code when there is a public repository', async () => {
    config.repositoryUrl = 'https://github.com/o/r';
    await open();

    expect(page.querySelector<HTMLAnchorElement>('nav a:last-child')?.href).toBe(
      'https://github.com/o/r',
    );
  });

  it('warns when the server is offline', async () => {
    gateway.openResult = throwError(() => new Error('offline'));
    gateway.activeResult = throwError(() => new Error('offline'));
    await open();
    await click('Travar o estoque');

    expect(text('.toast')).toContain('Sem conexão com o servidor');
  });

  describe('while the shop is closed', () => {
    const closed = signal(true);
    const status = signal<typeof SHOP | null>(null);

    beforeEach(() => {
      closed.set(true);
      status.set(null);
      TestBed.overrideProvider(ShopMonitor, {
        useValue: { closed, status, readNow: () => undefined },
      });
    });

    it('explains the wait and offers the recordings', async () => {
      await open();

      expect(text('app-shop-floor')).toContain('A loja está abrindo');
      expect(text('.sign')).toContain('Abrindo…');
      await click('Ver a gravação');

      expect(headline()).toBe('Travaram o estoque.');
      expect(text('.recorded')).toContain('Um incidente real, de antes.');
    });

    it('tells when the live shop opens, and takes the visitor there', async () => {
      await open();
      await click('Ver a gravação');
      closed.set(false);
      status.set(SHOP);
      await settle();
      expect(page.querySelector('.scene .reading')).toBeNull();

      await click('Quebrar de verdade');

      expect(headline()).toContain('Derrube esta loja.');
      expect(button('Lotar a memória').disabled).toBe(false);
    });
  });
});
