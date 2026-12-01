import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { SALE_EVENT } from '../../constants/sale-event';
import { SellerFeedEvent } from '../../models/seller-feed-event';
import { EVENT_SOURCE_FACTORY } from './event-source-factory';

export type FeedConnection = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'unavailable';

export const FEED_CONNECTION_LABELS: Record<FeedConnection, string> = {
  idle: 'Desconectado',
  connecting: 'Conectando…',
  live: 'En vivo',
  reconnecting: 'Reconectando…',
  unavailable: 'Sin conexión en vivo',
};

const MAX_EVENTS = 200;
const TOAST_DURATION_MS = 7000;

interface FeedEventPayload {
  eventId?: string;
  orderId?: string;
  tenantId?: string;
  eventType?: string;
  occurredAt?: string;
  total?: number | string | null;
  currency?: string | null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function toAmount(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

export function parseFeedEvent(
  message: MessageEvent<string>,
  eventType: string,
): SellerFeedEvent | null {
  let raw: unknown;
  try {
    raw = JSON.parse(message.data);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const payload = raw as FeedEventPayload;
  const eventId = asText(message.lastEventId) ?? asText(payload.eventId);
  const orderId = asText(payload.orderId);
  const occurredAt = asText(payload.occurredAt);
  if (!eventId || !orderId || !occurredAt) {
    return null;
  }

  return {
    eventId,
    orderId,
    tenantId: asText(payload.tenantId) ?? '',
    eventType: asText(payload.eventType) ?? eventType,
    occurredAt,
    total: toAmount(payload.total),
    currency: asText(payload.currency),
  };
}

@Injectable({ providedIn: 'root' })
export class SellerFeedStore {
  private readonly createEventSource = inject(EVENT_SOURCE_FACTORY);

  private source: EventSource | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly seenEventIds = new Set<string>();

  private readonly eventsSignal = signal<readonly SellerFeedEvent[]>([]);
  private readonly connectionSignal = signal<FeedConnection>('idle');
  private readonly unreadSignal = signal(0);
  private readonly toastSignal = signal<SellerFeedEvent | null>(null);

  readonly events = this.eventsSignal.asReadonly();
  readonly connection = this.connectionSignal.asReadonly();
  readonly unread = this.unreadSignal.asReadonly();
  readonly toast = this.toastSignal.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closeSource());
  }

  connect(): void {
    if (this.source) {
      return;
    }
    if (typeof EventSource === 'undefined') {
      this.connectionSignal.set('unavailable');
      return;
    }
    this.connectionSignal.set('connecting');
    let source: EventSource;
    try {
      source = this.createEventSource(`${environment.apiBaseUrl}/panel/notifications/feed`);
    } catch {
      this.connectionSignal.set('unavailable');
      return;
    }
    this.source = source;
    source.addEventListener('open', this.handleOpen);
    source.addEventListener('error', this.handleError);
    for (const eventType of Object.values(SALE_EVENT)) {
      source.addEventListener(eventType, (event) =>
        this.handleMessage(event as MessageEvent<string>, eventType),
      );
    }
  }

  disconnect(): void {
    this.closeSource();
    this.connectionSignal.set('idle');
    this.eventsSignal.set([]);
    this.unreadSignal.set(0);
    this.seenEventIds.clear();
    this.toastSignal.set(null);
  }

  reconnect(): void {
    this.closeSource();
    this.connect();
  }

  markRead(): void {
    this.unreadSignal.set(0);
  }

  dismissToast(): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toastSignal.set(null);
  }

  private readonly handleOpen = (): void => {
    this.connectionSignal.set('live');
  };

  private readonly handleError = (): void => {
    if (this.source) {
      this.connectionSignal.set('reconnecting');
    }
  };

  private handleMessage(message: MessageEvent<string>, eventType: string): void {
    const event = parseFeedEvent(message, eventType);
    if (!event || this.seenEventIds.has(event.eventId)) {
      return;
    }
    this.seenEventIds.add(event.eventId);
    this.eventsSignal.update((events) => [event, ...events].slice(0, MAX_EVENTS));
    this.unreadSignal.update((count) => count + 1);
    this.showToast(event);
  }

  private showToast(event: SellerFeedEvent): void {
    this.toastSignal.set(event);
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = setTimeout(() => {
      this.toastSignal.set(null);
      this.toastTimer = null;
    }, TOAST_DURATION_MS);
  }

  private closeSource(): void {
    this.source?.close();
    this.source = null;
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }
}
