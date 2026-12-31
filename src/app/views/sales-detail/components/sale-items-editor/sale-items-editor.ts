import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select, SelectOption } from '../../../../core/components/select/select';
import { CATALOG_MAX_PAGE_SIZE } from '../../../../core/constants/catalog-pagination';
import { PRODUCT_STAGE } from '../../../../core/constants/product-stage';
import { CatalogProduct } from '../../../../core/models/catalog-product';
import { SaleDraftItem } from '../../../../core/models/sale';
import { PanelCatalog } from '../../../../core/services/catalog/panel-catalog';
import {
  addProductToDraft,
  canRemoveDraftItem,
  validateDraft,
} from '../../../../core/utils/sale-items';
import { formatSaleMoney } from '../../../../core/utils/sale-format';

const UNOWNED_PRODUCT_MESSAGE = 'Solo podés agregar productos de tu catálogo.';

@Component({
  selector: 'app-sale-items-editor',
  standalone: true,
  imports: [FormsModule, Select],
  templateUrl: './sale-items-editor.html',
  host: { class: 'block min-w-0' },
})
export class SaleItemsEditor implements OnInit {
  private readonly panelCatalog = inject(PanelCatalog);

  readonly draft = input.required<SaleDraftItem[]>();
  readonly disabled = input(false);
  readonly draftChange = output<SaleDraftItem[]>();

  private readonly catalogProductsSignal = signal<CatalogProduct[]>([]);
  private readonly addErrorSignal = signal<string | null>(null);
  readonly selectedProductId = signal('');
  readonly loadingCatalog = signal(false);

  readonly validation = computed(() => validateDraft(this.draft()));
  readonly addError = this.addErrorSignal.asReadonly();
  readonly productOptions = computed<readonly SelectOption[]>(() =>
    this.addableProducts().map((product) => ({
      value: product.id,
      label: `${product.name} · ${formatSaleMoney(product.price, product.currency)}`,
    })),
  );
  readonly hasAvailableProducts = computed(() => this.productOptions().length > 0);

  private readonly ownedPublishedProducts = computed(() =>
    this.catalogProductsSignal().filter(
      (product) => product.owned && product.stage === PRODUCT_STAGE.published,
    ),
  );

  private readonly addableProducts = computed(() => {
    const present = new Set(this.draft().map((item) => item.productId));
    return this.ownedPublishedProducts().filter((product) => !present.has(product.id));
  });

  ngOnInit(): void {
    this.loadCatalogPage(1);
  }

  formatMoney(total: number, currency: string): string {
    return formatSaleMoney(total, currency);
  }

  quantityError(index: number): string | null {
    return this.validation().itemErrors[index] ?? null;
  }

  canRemove(index: number): boolean {
    return canRemoveDraftItem(this.draft(), index);
  }

  onQuantityInput(index: number, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const quantity = raw.trim() === '' ? Number.NaN : Number(raw);
    this.updateItem(index, { quantity });
  }

  removeItem(index: number): void {
    if (!this.canRemove(index)) {
      return;
    }
    this.draftChange.emit(this.draft().filter((_item, itemIndex) => itemIndex !== index));
  }

  onProductSelected(productId: string): void {
    this.selectedProductId.set(productId);
    this.addErrorSignal.set(null);
  }

  addSelectedProduct(): void {
    const productId = this.selectedProductId();
    if (productId === '') {
      return;
    }
    this.addProduct(productId);
  }

  addProduct(productId: string): void {
    const product = this.ownedPublishedProducts().find((candidate) => candidate.id === productId);
    if (!product) {
      this.addErrorSignal.set(UNOWNED_PRODUCT_MESSAGE);
      return;
    }

    const result = addProductToDraft(this.draft(), product);
    if (!result.added) {
      this.addErrorSignal.set(result.message);
      return;
    }

    this.addErrorSignal.set(null);
    this.selectedProductId.set('');
    this.draftChange.emit(result.draft);
  }

  private updateItem(index: number, patch: Partial<SaleDraftItem>): void {
    this.draftChange.emit(
      this.draft().map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  private loadCatalogPage(page: number): void {
    this.loadingCatalog.set(true);
    this.panelCatalog.list({ page, size: CATALOG_MAX_PAGE_SIZE }).subscribe({
      next: (result) => {
        this.catalogProductsSignal.update((products) => [...products, ...result.items]);
        if (page < result.totalPages) {
          this.loadCatalogPage(page + 1);
          return;
        }
        this.loadingCatalog.set(false);
      },
      error: () => this.loadingCatalog.set(false),
    });
  }
}
