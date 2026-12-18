import { NgClass, NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Funnel,
  FunnelX,
  LucideAngularModule,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-angular';
import { ConfirmDialog } from '../../core/components/confirm-dialog/confirm-dialog';
import {
  FloatingMenu,
  FloatingMenuItem,
} from '../../core/components/floating-menu/floating-menu';
import { Gallery } from '../../core/components/gallery/gallery';
import { StatusPill } from '../../core/components/status-pill/status-pill';
import { PageHeaderContent } from '../../core/layouts/page-layout/page-header-slots';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { PRODUCT_ORIGIN } from '../../core/constants/product-origin';
import { PRODUCT_STAGE } from '../../core/constants/product-stage';
import { CatalogProduct } from '../../core/models/catalog-product';
import { Catalog } from '../../core/services/catalog/catalog';
import { Session } from '../../core/services/session/session';
import { CatalogAction, CatalogActionKind } from 'src/app/core/models/catalog-action';

const ACTION_TITLES: Record<CatalogActionKind, string> = {
  publish: 'Publicar producto',
  unpublish: 'Despublicar producto',
  delete: 'Eliminar producto',
  publishCatalog: 'Publicar catálogo',
};

const ACTION_LABELS: Record<CatalogActionKind, string> = {
  publish: 'Publicar',
  unpublish: 'Despublicar',
  delete: 'Eliminar',
  publishCatalog: 'Publicar catálogo',
};

const UNCATEGORIZED_GROUP_KEY = 'uncategorized';
const UNCATEGORIZED_HEADING = 'Sin categoria';

interface CatalogProductGroup {
  key: string;
  heading: string;
  uncategorized: boolean;
  order: number;
  products: CatalogProduct[];
}

@Component({
  selector: 'app-catalog-list-view',
  standalone: true,
  imports: [
    NgClass,
    NgTemplateOutlet,
    RouterLink,
    LucideAngularModule,
    StatusPill,
    Gallery,
    PageLayout,
    PageHeaderContent,
    ConfirmDialog,
    FloatingMenu,
  ],
  templateUrl: './catalog-list.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class CatalogListView implements OnInit {
  private readonly catalog = inject(Catalog);
  private readonly session = inject(Session);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly authenticated = this.session.authenticated;
  readonly loading = this.catalog.loading;
  readonly error = this.catalog.error;
  readonly filter = this.catalog.filter;
  readonly filterDraft = signal('');
  readonly applyIcon = Funnel;
  readonly clearIcon = FunnelX;
  readonly publishIcon = Eye;
  readonly unpublishIcon = EyeOff;
  readonly editIcon = Pencil;
  readonly deleteIcon = Trash2;
  readonly publishCatalogIcon = Eye;
  readonly newProductIcon = Plus;
  readonly collapseIcon = ChevronUp;
  readonly expandIcon = ChevronDown;

  readonly floatingActions = computed<readonly FloatingMenuItem[]>(() => [
    {
      id: 'new-product',
      label: 'Nuevo producto',
      icon: this.newProductIcon,
      action: () => void this.router.navigate(['/catalog', 'new']),
    },
    {
      id: 'publish-catalog',
      label: 'Publicar catálogo',
      icon: this.publishCatalogIcon,
      disabled: !this.publishCatalogEnabled(),
      action: () => this.requestPublishCatalog(),
    },
  ]);

  readonly pendingAction = signal<CatalogAction | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly savedNotice = signal(false);
  readonly collapsedGroupKeys = signal<ReadonlySet<string>>(new Set());

  readonly hasLocalProducts = computed(() => this.catalog.localGroup().length > 0);

  readonly showCategoryGroups = computed(
    () =>
      this.catalog.localGroup().some((product) => product.category !== null) ||
      this.catalog.accountGroup().some((product) => product.category !== null),
  );

  readonly groups = computed<CatalogProductGroup[]>(() => {
    const grouped = new Map<string, CatalogProductGroup>();
    const addProduct = (product: CatalogProduct): void => {
      const key = product.category?.id ?? UNCATEGORIZED_GROUP_KEY;
      const existing = grouped.get(key);
      if (existing) {
        existing.products.push(product);
        return;
      }
      grouped.set(key, {
        key,
        heading: product.category?.name ?? UNCATEGORIZED_HEADING,
        uncategorized: product.category === null,
        order: product.category?.order ?? Number.MAX_SAFE_INTEGER,
        products: [product],
      });
    };

    this.catalog.localGroup().forEach(addProduct);
    this.catalog.accountGroup().forEach(addProduct);

    return [...grouped.values()].sort((left, right) => {
      if (left.uncategorized !== right.uncategorized) {
        return left.uncategorized ? 1 : -1;
      }
      if (left.order !== right.order) {
        return left.order - right.order;
      }
      return left.heading.localeCompare(right.heading, undefined, {
        sensitivity: 'base',
      });
    });
  });

  readonly dialogTitle = computed(() => {
    const action = this.pendingAction();
    return action ? ACTION_TITLES[action.kind] : '';
  });

  readonly dialogConfirmLabel = computed(() => {
    const action = this.pendingAction();
    return action ? ACTION_LABELS[action.kind] : '';
  });

  readonly dialogDestructive = computed(() => this.pendingAction()?.kind === 'delete');

  readonly publishCatalogEnabled = computed(
    () => this.authenticated() && this.catalog.canPublishCatalog(),
  );

  readonly dialogMessage = computed(() => {
    const action = this.pendingAction();
    if (!action) {
      return '';
    }
    if (action.kind === 'publishCatalog') {
      return 'Se publicarán y pasarán a tu cuenta todos los borradores visibles.';
    }
    const name = action.product?.name ?? '';
    if (action.kind === 'publish') {
      return `¿Querés publicar "${name}"?`;
    }
    if (action.kind === 'unpublish') {
      return `¿Querés despublicar "${name}"?`;
    }
    return `¿Querés eliminar "${name}"? Esta acción no se puede deshacer.`;
  });

  ngOnInit(): void {
    this.catalog.load();
    this.showSavedNotice();
  }

  private showSavedNotice(): void {
    if (this.route.snapshot.queryParamMap.get('guardado') !== 'producto') {
      return;
    }

    this.savedNotice.set(true);
    void this.router.navigate([], {
      queryParams: { guardado: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onFilterInput(event: Event): void {
    this.filterDraft.set((event.target as HTMLInputElement).value);
  }

  isGroupCollapsed(key: string): boolean {
    return this.collapsedGroupKeys().has(key);
  }

  toggleGroup(key: string): void {
    this.collapsedGroupKeys.update((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  groupHeaderId(key: string): string {
    return `catalog-group-header-${key}`;
  }

  groupPanelId(key: string): string {
    return `catalog-group-panel-${key}`;
  }

  applyFilters(): void {
    this.catalog.applyFilter(this.filterDraft());
  }

  clearFilters(): void {
    this.filterDraft.set('');
    this.catalog.clearFilters();
  }

  isDraft(product: CatalogProduct): boolean {
    return product.stage === PRODUCT_STAGE.draft;
  }

  isPublished(product: CatalogProduct): boolean {
    return product.stage === PRODUCT_STAGE.published;
  }

  requestPublish(product: CatalogProduct): void {
    if (!this.authenticated()) {
      return;
    }
    this.pendingAction.set({ kind: 'publish', product });
  }

  requestUnpublish(product: CatalogProduct): void {
    if (!this.authenticated()) {
      return;
    }
    this.pendingAction.set({ kind: 'unpublish', product });
  }

  requestDelete(product: CatalogProduct): void {
    if (product.origin !== PRODUCT_ORIGIN.local && !this.authenticated()) {
      return;
    }
    this.pendingAction.set({ kind: 'delete', product });
  }

  requestPublishCatalog(): void {
    if (!this.publishCatalogEnabled()) {
      return;
    }
    this.pendingAction.set({ kind: 'publishCatalog' });
  }

  cancelAction(): void {
    this.pendingAction.set(null);
  }

  confirmAction(): void {
    const action = this.pendingAction();
    if (!action) {
      return;
    }

    this.pendingAction.set(null);
    this.actionError.set(null);

    if (action.kind === 'publish' && action.product) {
      this.catalog.publish(action.product).subscribe({
        error: () => this.actionError.set('No se pudo publicar el producto.'),
      });
      return;
    }

    if (action.kind === 'unpublish' && action.product) {
      this.catalog.unpublish(action.product).subscribe({
        error: () => this.actionError.set('No se pudo despublicar el producto.'),
      });
      return;
    }

    if (action.kind === 'delete' && action.product) {
      this.catalog.remove(action.product).subscribe({
        error: () => this.actionError.set('No se pudo eliminar el producto.'),
      });
      return;
    }

    if (action.kind === 'publishCatalog') {
      this.catalog.publishCatalog().subscribe({
        error: () => this.actionError.set('No se pudo publicar el catálogo.'),
      });
    }
  }
}
