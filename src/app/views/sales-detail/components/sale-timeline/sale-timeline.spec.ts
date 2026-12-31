import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SaleTimelineEvent } from '../../../../core/models/sale';
import { SaleTimeline } from './sale-timeline';

describe('SaleTimeline', () => {
  let fixture: ComponentFixture<SaleTimeline>;

  const render = async (timeline: SaleTimelineEvent[]): Promise<HTMLElement> => {
    TestBed.configureTestingModule({ imports: [SaleTimeline] });
    fixture = TestBed.createComponent(SaleTimeline);
    fixture.componentRef.setInput('timeline', timeline);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('always shows the four fixed milestones even without events', async () => {
    const element = await render([]);

    const items = Array.from(element.querySelectorAll('li')) as HTMLElement[];
    expect(items).toHaveLength(4);
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      expect.stringContaining('Pedido realizado'),
      expect.stringContaining('En preparación'),
      expect.stringContaining('Enviado'),
      expect.stringContaining('Recibido'),
    ]);
    expect(element.textContent).toContain('Pendiente');
    items.forEach((item) => {
      expect(item.getAttribute('data-reached')).toBe('false');
      expect(item.classList).toContain('opacity-60');
    });
  });

  it('shows reached milestones with date and actor and pending ones dimmed', async () => {
    const element = await render([
      {
        eventType: 'PLACED',
        occurredAt: '2026-03-15T14:30:00.000Z',
        actorRole: 'BUYER',
      },
      {
        eventType: 'PREPARING',
        occurredAt: '2026-03-15T15:00:00.000Z',
        actorRole: 'SELLER',
      },
    ]);

    const items = Array.from(element.querySelectorAll('li')) as HTMLElement[];
    expect(items[0].getAttribute('data-reached')).toBe('true');
    expect(items[0].textContent).toContain('2026');
    expect(items[0].textContent).toContain('BUYER');
    expect(items[0].classList).not.toContain('opacity-60');
    expect(items[1].textContent).toContain('SELLER');
    expect(items[2].getAttribute('data-reached')).toBe('false');
    expect(items[2].textContent).toContain('Pendiente');
    expect(items[2].classList).toContain('opacity-60');
    expect(items[3].getAttribute('data-reached')).toBe('false');
  });

  it('matches event types regardless of letter case', async () => {
    const element = await render([
      { eventType: 'shipped', occurredAt: '2026-03-16T10:00:00.000Z', actorRole: 'SELLER' },
    ]);

    const item = element.querySelector('li[data-status="SHIPPED"]') as HTMLElement;
    expect(item.getAttribute('data-reached')).toBe('true');
    expect(item.textContent).toContain('SELLER');
  });

  it('exposes an accessible timeline list', async () => {
    const element = await render([]);

    const list = element.querySelector('ol');
    expect(list?.getAttribute('aria-label')).toBe('Línea de tiempo de la venta');
  });
});
