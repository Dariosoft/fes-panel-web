import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SALE_ACTIONS, SALE_STATUS, SaleStatus } from '../../constants/sale-status';
import {
  SaleAction,
  SaleDetail,
  SaleItem,
  SaleItemsUpdateRequest,
  SalePage,
  SaleSummary,
  SaleTimelineEvent,
  SaleTotalsByCurrency,
} from '../../models/sale';

export interface SaleListQuery {
  page: number;
  size: number;
}

interface ServerSaleTotalsByCurrency {
  currency?: string | null;
  total?: number | string | null;
}

interface ServerSaleSummary {
  orderId?: string | null;
  id?: string | null;
  number?: string | null;
  createdAt?: string | null;
  status?: string | null;
  totalsByCurrency?: ServerSaleTotalsByCurrency[] | null;
  itemCount?: number | null;
  buyerName?: string | null;
}

interface ServerSalePage {
  items?: ServerSaleSummary[] | null;
  page?: number | null;
  size?: number | null;
  totalItems?: number | null;
  totalPages?: number | null;
}

interface ServerSaleItem {
  id?: string | null;
  productId?: string | null;
  name?: string | null;
  unitPrice?: number | string | null;
  currency?: string | null;
  quantity?: number | null;
  subtotal?: number | string | null;
}

interface ServerSaleTimelineEvent {
  eventType?: string | null;
  occurredAt?: string | null;
  actorRole?: string | null;
}

interface ServerSalePermission {
  action?: string | null;
}

interface ServerSaleDetail extends ServerSaleSummary {
  items?: ServerSaleItem[] | null;
  deliveryAddress?: string | null;
  deliveryNotes?: string | null;
  permissions?: (string | ServerSalePermission)[] | null;
  timeline?: ServerSaleTimelineEvent[] | null;
}

const KNOWN_STATUSES = new Set<string>(Object.values(SALE_STATUS));
const KNOWN_ACTIONS = new Set<string>(Object.values(SALE_ACTIONS));

@Injectable({ providedIn: 'root' })
export class PanelSales {
  private readonly http = inject(HttpClient);
  private readonly salesBaseUrl = `${environment.apiBaseUrl}/panel/sales`;

  list(query: SaleListQuery): Observable<SalePage> {
    const params = new HttpParams()
      .set('page', String(query.page))
      .set('size', String(query.size));
    return this.http
      .get<ServerSalePage>(this.salesBaseUrl, { withCredentials: true, params })
      .pipe(map((page) => this.toSalePage(page)));
  }

  get(orderId: string): Observable<SaleDetail> {
    return this.http
      .get<ServerSaleDetail>(this.detailUrl(orderId), { withCredentials: true })
      .pipe(map((detail) => this.toSaleDetail(detail, orderId)));
  }

  accept(orderId: string): Observable<SaleDetail> {
    return this.http
      .post<ServerSaleDetail>(`${this.detailUrl(orderId)}/accept`, null, {
        withCredentials: true,
      })
      .pipe(map((detail) => this.toSaleDetail(detail, orderId)));
  }

  updateItems(orderId: string, input: SaleItemsUpdateRequest): Observable<SaleDetail> {
    return this.http
      .put<ServerSaleDetail>(`${this.detailUrl(orderId)}/items`, input, {
        withCredentials: true,
      })
      .pipe(map((detail) => this.toSaleDetail(detail, orderId)));
  }

  ship(orderId: string): Observable<SaleDetail> {
    return this.http
      .post<ServerSaleDetail>(`${this.detailUrl(orderId)}/ship`, null, {
        withCredentials: true,
      })
      .pipe(map((detail) => this.toSaleDetail(detail, orderId)));
  }

  private detailUrl(orderId: string): string {
    return `${this.salesBaseUrl}/${encodeURIComponent(orderId)}`;
  }

  private toSalePage(page: ServerSalePage): SalePage {
    const items = (page.items ?? []).map((item) => this.toSaleSummary(item));
    return {
      items,
      page: page.page ?? 1,
      size: page.size ?? items.length,
      totalItems: page.totalItems ?? items.length,
      totalPages: page.totalPages ?? (items.length > 0 ? 1 : 0),
    };
  }

  private toSaleSummary(item: ServerSaleSummary): SaleSummary {
    const orderId = item.orderId ?? item.id ?? '';
    return {
      orderId,
      number: item.number ?? orderId,
      createdAt: item.createdAt ?? '',
      status: this.toSaleStatus(item.status),
      totalsByCurrency: this.toTotalsByCurrency(item.totalsByCurrency),
      itemCount: item.itemCount ?? 0,
      buyerName: item.buyerName ?? '',
    };
  }

  private toSaleDetail(detail: ServerSaleDetail, fallbackOrderId: string): SaleDetail {
    const summary = this.toSaleSummary({ ...detail, orderId: detail.orderId ?? fallbackOrderId });
    return {
      ...summary,
      items: (detail.items ?? []).map((item) => this.toSaleItem(item)),
      deliveryAddress: detail.deliveryAddress ?? '',
      deliveryNotes: detail.deliveryNotes ?? null,
      permissions: this.toPermissions(detail.permissions),
      timeline: this.toTimeline(detail.timeline),
    };
  }

  private toSaleItem(item: ServerSaleItem): SaleItem {
    return {
      id: item.id ?? '',
      productId: item.productId ?? '',
      name: item.name ?? '',
      unitPrice: Number(item.unitPrice ?? 0),
      currency: item.currency ?? '',
      quantity: Number(item.quantity ?? 0),
      subtotal: Number(item.subtotal ?? 0),
    };
  }

  private toSaleStatus(status: string | null | undefined): SaleStatus {
    const value = (status ?? '').toUpperCase();
    return KNOWN_STATUSES.has(value)
      ? (value as SaleStatus)
      : SALE_STATUS.placed;
  }

  private toTotalsByCurrency(
    totals: ServerSaleTotalsByCurrency[] | null | undefined,
  ): SaleTotalsByCurrency[] {
    return (totals ?? []).map((entry) => ({
      currency: entry.currency ?? '',
      total: Number(entry.total ?? 0),
    }));
  }

  private toPermissions(
    permissions: (string | ServerSalePermission)[] | null | undefined,
  ): SaleAction[] {
    const actions: SaleAction[] = [];
    for (const permission of permissions ?? []) {
      const action = typeof permission === 'string' ? permission : (permission.action ?? '');
      const normalized = action.trim().toLowerCase();
      if (KNOWN_ACTIONS.has(normalized) && !actions.includes(normalized as SaleAction)) {
        actions.push(normalized as SaleAction);
      }
    }
    return actions;
  }

  private toTimeline(
    events: ServerSaleTimelineEvent[] | null | undefined,
  ): SaleTimelineEvent[] {
    return (events ?? []).map((event) => ({
      eventType: (event.eventType ?? '').trim(),
      occurredAt: event.occurredAt ?? '',
      actorRole: event.actorRole ?? '',
    }));
  }
}
