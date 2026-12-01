import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  Bell,
  ChartColumn,
  CheckCheck,
  CircleCheckBig,
  Coins,
  LucideAngularModule,
  Percent,
  RefreshCw,
  ShoppingCart,
  TriangleAlert,
  Wifi,
  WifiOff,
  type LucideIconData,
} from 'lucide-angular';
import { FloatingMenu, FloatingMenuItem } from '../../core/components/floating-menu/floating-menu';
import {
  SALE_EVENT,
  SALE_EVENT_FILTERS,
  SaleEventFilter,
  saleEventLabel,
} from '../../core/constants/sale-event';
import { saleEventPresentation, SaleEventTone } from '../../core/formatting/sale-event-presentation';
import {
  formatAmount,
  formatDateTime,
  formatRelativeTime,
  shortId,
} from '../../core/formatting/sales-format';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { PageHeaderContent } from '../../core/layouts/page-layout/page-header-slots';
import { SalesMetric } from '../../core/models/sales-metric';
import { SellerFeedEvent } from '../../core/models/seller-feed-event';
import {
  FEED_CONNECTION_LABELS,
  FeedConnection,
  SellerFeedStore,
} from '../../core/services/notifications/seller-feed-store';
import { OrderTimelineStore } from '../../core/services/sales/order-timeline-store';
import { SalesStore } from '../../core/services/sales/sales-store';
import { Session } from '../../core/services/session/session';
import { OrderTimeline } from './components/order-timeline/order-timeline';

interface SalesKpi {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly icon: LucideIconData;
  readonly tone: SaleEventTone;
}

@Component({
  selector: 'app-sales-view',
  standalone: true,
  imports: [LucideAngularModule, PageLayout, PageHeaderContent, FloatingMenu, OrderTimeline],
  templateUrl: './sales.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class SalesView implements OnInit {
  private readonly session = inject(Session);
  protected readonly salesStore = inject(SalesStore);
  protected readonly feed = inject(SellerFeedStore);
  protected readonly timeline = inject(OrderTimelineStore);

  protected readonly authenticated = this.session.authenticated;
  protected readonly metrics = this.salesStore.metrics;
  protected readonly totals = this.salesStore.totals;
  protected readonly loading = this.salesStore.loading;
  protected readonly error = this.salesStore.error;
  protected readonly connection = this.feed.connection;
  protected readonly unread = this.feed.unread;
  protected readonly events = this.feed.events;

  protected readonly filters = SALE_EVENT_FILTERS;
  protected readonly activeFilter = signal<SaleEventFilter>('all');

  protected readonly filterLabels: Record<SaleEventFilter, string> = {
    all: 'Todos',
    [SALE_EVENT.placed]: 'Pedidos',
    [SALE_EVENT.paid]: 'Pagados',
    [SALE_EVENT.cancelled]: 'Cancelados',
  };

  protected readonly refreshIcon = RefreshCw;
  protected readonly unreadIcon = CheckCheck;
  protected readonly emptyIcon = Bell;
  protected readonly offlineIcon = WifiOff;
  protected readonly onlineIcon = Wifi;
  protected readonly metricIcon = ChartColumn;
  protected readonly coinsIcon = Coins;

  protected readonly shortId = shortId;

  protected readonly filteredEvents = computed(() => {
    const filter = this.activeFilter();
    if (filter === 'all') {
      return this.events();
    }
    return this.events().filter((event) => event.eventType === filter);
  });

  protected readonly connectionLabel = computed(
    () => FEED_CONNECTION_LABELS[this.connection()],
  );

  protected readonly lastUpdated = computed(() => {
    const value = this.salesStore.lastUpdated();
    return value ? formatDateTime(value) : null;
  });

  protected readonly kpis = computed<readonly SalesKpi[]>(() => {
    const totals = this.totals();
    return [
      {
        id: 'orders',
        label: 'Pedidos',
        value: String(totals.orders),
        hint: 'Creados en total',
        icon: ShoppingCart,
        tone: 'muted',
      },
      {
        id: 'paid',
        label: 'Pagados',
        value: String(totals.paidOrders),
        hint: 'Con pago aprobado',
        icon: CircleCheckBig,
        tone: 'accent',
      },
      {
        id: 'conversion',
        label: 'Conversión',
        value: `${totals.conversion}%`,
        hint: 'Pagados sobre creados',
        icon: Percent,
        tone: 'muted',
      },
      {
        id: 'risk',
        label: 'En riesgo',
        value: String(totals.atRisk),
        hint: 'Creados sin pago',
        icon: TriangleAlert,
        tone: totals.atRisk > 0 ? 'destructive' : 'muted',
      },
    ];
  });

  protected readonly floatingActions = computed<readonly FloatingMenuItem[]>(() => [
    {
      id: 'refresh',
      label: 'Actualizar',
      icon: this.refreshIcon,
      action: () => this.refresh(),
    },
    {
      id: 'read',
      label: 'Marcar leídos',
      icon: this.unreadIcon,
      disabled: this.unread() === 0,
      action: () => this.feed.markRead(),
    },
  ]);

  ngOnInit(): void {
    if (this.authenticated()) {
      this.salesStore.load();
    }
  }

  protected enterWithGoogle(): void {
    this.session.enterWithGoogle();
  }

  protected refresh(): void {
    if (!this.authenticated()) {
      return;
    }
    this.salesStore.retry();
    if (this.connection() !== 'live') {
      this.feed.reconnect();
    }
  }

  protected setFilter(filter: SaleEventFilter): void {
    this.activeFilter.set(filter);
  }

  protected filterCount(filter: SaleEventFilter): number {
    const events = this.events();
    return filter === 'all'
      ? events.length
      : events.filter((event) => event.eventType === filter).length;
  }

  protected markAllRead(): void {
    this.feed.markRead();
  }

  protected selectOrder(event: SellerFeedEvent): void {
    this.feed.markRead();
    this.timeline.load(event.orderId);
  }

  protected eventLabel(eventType: string): string {
    return saleEventLabel(eventType);
  }

  protected eventTime(event: SellerFeedEvent): string {
    return formatRelativeTime(event.occurredAt);
  }

  protected eventAmount(event: SellerFeedEvent): string {
    return formatAmount(event.total, event.currency);
  }

  protected eventIcon(eventType: string): LucideIconData {
    return saleEventPresentation(eventType).icon;
  }

  protected eventTone(eventType: string): SaleEventTone {
    return saleEventPresentation(eventType).tone;
  }

  protected connectionTone(): SaleEventTone {
    return this.toneForConnection(this.connection());
  }

  protected metricConversion(metric: SalesMetric): number {
    return metric.ordersCount === 0
      ? 0
      : Math.round((metric.paidOrdersCount / metric.ordersCount) * 1000) / 10;
  }

  protected metricPaidAmount(metric: SalesMetric): string {
    return formatAmount(metric.paidTotalAmount, metric.currency);
  }

  protected metricTotalAmount(metric: SalesMetric): string {
    return formatAmount(metric.totalAmount, metric.currency);
  }

  protected connectionIcon(connection: FeedConnection): LucideIconData {
    return connection === 'live' ? this.onlineIcon : this.offlineIcon;
  }

  private toneForConnection(connection: FeedConnection): SaleEventTone {
    if (connection === 'live') {
      return 'accent';
    }
    if (connection === 'unavailable') {
      return 'destructive';
    }
    return 'muted';
  }
}
