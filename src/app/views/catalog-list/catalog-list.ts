import { NgClass, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { Select, SelectOption } from '../../core/components/select/select';
import { StatusPill } from '../../core/components/status-pill/status-pill';
import { PageHeaderContent } from '../../core/layouts/page-layout/page-header-slots';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import {
  CATALOG_PAGE_SIZE_OPTIONS,
  normalizeCatalogSearchTerm,
} from '../../core/constants/catalog-pagination';
import { PRODUCT_ORIGIN } from '../../core/constants/product-origin';
import { PRODUCT_STAGE } from '../../core/constants/product-stage';
import { CatalogProduct } from '../../core/models/catalog-product';
import { Catalog } from '../../core/services/catalog/catalog';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { resolveBackendErrorMessage } from '../../core/utils/backend-error-message';
import {
  buildCatalogQueryParams,
  readCatalogSearch,
  type CatalogSearchQuery,
} from '../../core/utils/catalog-search';
import { CatalogAction, CatalogActionKind } from 'src/app/core/models/catalog-action';
import { CatalogPagination } from './components/catalog-pagination/catalog-pagination';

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
const SAVED_PRODUCT_NOTICE = 'Producto guardado.';
const LOCAL_PRODUCTS_NOTICE =
  'Tenés productos guardados solo en este navegador. Si cerrás la página se pueden perder: guardalos o publicalos para conservarlos.';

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
    FormsModule,
    RouterLink,
    LucideAngularModule,
    Select,
    StatusPill,
    CatalogPagination,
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
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  readonly authenticated = this.session.authenticated;
  readonly loading = this.catalog.loading;
  readonly error = this.catalog.error;
  readonly filter = this.catalog.filter;
  readonly page = this.catalog.page;
  readonly size = this.catalog.size;
  readonly totalPages = this.catalog.totalPages;
  readonly pageSizeOptions: readonly SelectOption[] = CATALOG_PAGE_SIZE_OPTIONS.map((option) => ({
    value: String(option),
    label: String(option),
  }));
  readonly pageSizeValue = computed(() => String(this.size()));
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
  readonly collapsedGroupKeys = signal<ReadonlySet<string>>(new Set());

  constructor() {
    effect(() => {
      const error = this.catalog.error();
      if (error) {
        this.toast.error(error);
      }
    });

    effect(() => {
      if (!this.authenticated() || this.loading() || this.error() !== null) {
        return;
      }
      const totalPages = this.totalPages();
      const page = this.page();
      const isOutOfRange = totalPages === 0 ? page > 1 : page > totalPages;
      if (isOutOfRange) {
        this.navigateToSearch(
          { name: this.catalog.filter(), page: 1, size: this.catalog.size() },
          true,
        );
      }
    });
  }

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
    const initialSearch = readCatalogSearch(this.route.snapshot.queryParamMap);
    this.filterDraft.set(initialSearch.name);
    this.catalog.load({
      name: initialSearch.name,
      page: initialSearch.page,
      size: initialSearch.size,
    });
    if (this.hasLocalProducts()) {
      this.toast.info(LOCAL_PRODUCTS_NOTICE);
    }
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const search = readCatalogSearch(params);
        this.filterDraft.set(search.name);
        this.catalog.setQuery({ name: search.name, page: search.page, size: search.size });
        if (search.shouldCanonicalizeSearch) {
          this.navigateToSearch(
            { name: search.name, page: search.page, size: search.size },
            true,
          );
        }
      });
    this.showSavedNotice();
  }

  private navigateToSearch(query: CatalogSearchQuery, replaceUrl = false): void {
    void this.router.navigate([], {
      queryParams: buildCatalogQueryParams(query),
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  onPageSizeChange(rawSize: string): void {
    const size = Number(rawSize);
    if (!Number.isSafeInteger(size) || size < 1) {
      return;
    }
    this.navigateToSearch({ name: this.catalog.filter(), page: 1, size });
  }

  selectPage(page: number): void {
    this.navigateToSearch({
      name: this.catalog.filter(),
      page,
      size: this.catalog.size(),
    });
  }

  private showSavedNotice(): void {
    if (this.route.snapshot.queryParamMap.get('guardado') !== 'producto') {
      return;
    }

    this.toast.success(SAVED_PRODUCT_NOTICE);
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
    const name = normalizeCatalogSearchTerm(this.filterDraft());
    this.navigateToSearch({ name, page: 1, size: this.catalog.size() });
  }

  clearFilters(): void {
    this.filterDraft.set('');
    this.navigateToSearch({ name: '', page: 1, size: this.catalog.size() });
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

    if (action.kind === 'publish' && action.product) {
      this.catalog.publish(action.product).subscribe({
        error: (error: unknown) =>
          this.toast.error(
            resolveBackendErrorMessage(error, 'No se pudo publicar el producto.'),
          ),
      });
      return;
    }

    if (action.kind === 'unpublish' && action.product) {
      this.catalog.unpublish(action.product).subscribe({
        error: (error: unknown) =>
          this.toast.error(
            resolveBackendErrorMessage(error, 'No se pudo despublicar el producto.'),
          ),
      });
      return;
    }

    if (action.kind === 'delete' && action.product) {
      this.catalog.remove(action.product).subscribe({
        error: (error: unknown) =>
          this.toast.error(
            resolveBackendErrorMessage(error, 'No se pudo eliminar el producto.'),
          ),
      });
      return;
    }

    if (action.kind === 'publishCatalog') {
      this.catalog.publishCatalog().subscribe({
        error: (error: unknown) =>
          this.toast.error(
            resolveBackendErrorMessage(error, 'No se pudo publicar el catálogo.'),
          ),
      });
    }
  }
}
