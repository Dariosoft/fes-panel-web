import {
  CircleAlert,
  CircleCheckBig,
  CircleX,
  Package,
  type LucideIconData,
} from 'lucide-angular';
import { SALE_EVENT } from '../constants/sale-event';

export type SaleEventTone = 'accent' | 'muted' | 'destructive';

export interface SaleEventPresentation {
  readonly icon: LucideIconData;
  readonly tone: SaleEventTone;
}

const PRESENTATIONS: Record<string, SaleEventPresentation> = {
  [SALE_EVENT.placed]: { icon: Package, tone: 'muted' },
  [SALE_EVENT.paid]: { icon: CircleCheckBig, tone: 'accent' },
  [SALE_EVENT.cancelled]: { icon: CircleX, tone: 'destructive' },
};

const UNKNOWN_PRESENTATION: SaleEventPresentation = {
  icon: CircleAlert,
  tone: 'muted',
};

export function saleEventPresentation(eventType: string): SaleEventPresentation {
  return PRESENTATIONS[eventType] ?? UNKNOWN_PRESENTATION;
}
