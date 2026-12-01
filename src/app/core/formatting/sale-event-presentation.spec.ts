import { CircleAlert, CircleCheckBig, CircleX, Package } from 'lucide-angular';
import { SALE_EVENT } from '../constants/sale-event';
import { saleEventPresentation } from './sale-event-presentation';

describe('sale event presentation', () => {
  it('maps every known event to its icon and tone', () => {
    expect(saleEventPresentation(SALE_EVENT.placed)).toEqual({ icon: Package, tone: 'muted' });
    expect(saleEventPresentation(SALE_EVENT.paid)).toEqual({
      icon: CircleCheckBig,
      tone: 'accent',
    });
    expect(saleEventPresentation(SALE_EVENT.cancelled)).toEqual({
      icon: CircleX,
      tone: 'destructive',
    });
  });

  it('falls back to a neutral presentation for unknown events', () => {
    expect(saleEventPresentation('order.refunded')).toEqual({
      icon: CircleAlert,
      tone: 'muted',
    });
  });
});
