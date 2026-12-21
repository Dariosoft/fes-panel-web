import { NgClass } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ImageSelector } from '../../core/components/image-selector/image-selector';
import { Select, SelectOption } from '../../core/components/select/select';
import { PRODUCT_ORIGIN } from '../../core/constants/product-origin';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_IMAGES,
  MAX_IMAGES_WITHOUT_SESSION,
  MAX_IMAGE_BYTES,
} from '../../core/constants/product-limits';
import { Currency, EditableProduct } from '../../core/models/catalog-product';
import { Category } from '../../core/models/category';
import { ImageItem } from '../../core/models/image-item';
import { Catalog } from '../../core/services/catalog/catalog';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { resolveBackendErrorMessage } from '../../core/utils/backend-error-message';
import { CategorySelector } from './components/category-selector/category-selector';

@Component({
  selector: 'app-catalog-form-view',
  standalone: true,
  imports: [
    NgClass,
    ReactiveFormsModule,
    RouterLink,
    ImageSelector,
    Select,
    PageLayout,
    CategorySelector,
  ],
  templateUrl: './catalog-form.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class CatalogFormView implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalog = inject(Catalog);
  private readonly session = inject(Session);
  private readonly toast = inject(ToastService);
  readonly categoriesStore = inject(CategoriesStore);

  readonly authenticated = this.session.authenticated;
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly images = signal<ImageItem[]>([]);
  readonly initialServerImageIds = signal<string[]>([]);
  readonly localProduct = signal(false);
  readonly selectedCategory = signal<Category | null>(null);
  readonly categoryQuery = signal('');
  readonly selectorVisible = computed(
    () => this.authenticated() && !this.localProduct(),
  );
  readonly maxImages = computed(() =>
    this.authenticated() && !this.localProduct() ? MAX_IMAGES : MAX_IMAGES_WITHOUT_SESSION,
  );
  readonly maxImageBytes = MAX_IMAGE_BYTES;
  readonly currencyOptions: readonly SelectOption[] = [
    { value: 'ARS', label: 'ARS' },
    { value: 'USD', label: 'USD' },
  ];
  readonly imageHelperText = computed(() => {
    if (this.localProduct()) {
      return 'Este producto todavía es local. Publicalo para adjuntar hasta 10 imágenes.';
    }
    return this.authenticated()
      ? 'Hasta 10 imágenes de 10 MB cada una.'
      : 'Sin sesión podés adjuntar 1 imagen. Iniciá sesión para adjuntar hasta 10.';
  });
  readonly imageLimitExceededMessage = computed(() => {
    if (this.localProduct()) {
      return 'Este producto todavía es local. Podés adjuntar solo 1 imagen hasta publicarlo.';
    }
    return this.authenticated()
      ? undefined
      : 'Sin sesión podés adjuntar solo 1 imagen. Iniciá sesión para adjuntar hasta 10.';
  });

  readonly form = this.formBuilder.group({
    name: ['', Validators.required],
    price: [0, [Validators.required, Validators.min(0)]],
    currency: ['ARS' as Currency, Validators.required],
    stock: [null as number | null, Validators.min(0)],
    description: ['', Validators.maxLength(MAX_DESCRIPTION_LENGTH)],
  });

  private productId?: string;

  constructor() {
    effect(() => {
      const loadError = this.loadError();
      if (loadError) {
        this.toast.error(loadError);
      }
    });

    effect(() => {
      const categoriesError = this.categoriesStore.loadError();
      if (categoriesError) {
        this.toast.error(categoriesError);
      }
    });
  }

  get heading(): string {
    return this.productId ? 'Editar producto' : 'Nuevo producto';
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadCategoriesIfVisible();
      return;
    }

    this.productId = id;
    this.catalog.getProduct(id).subscribe({
      next: (product) => {
        if (!product) {
          this.loadError.set('No encontramos el producto que querés editar.');
          return;
        }
        this.productId = product.id;
        this.localProduct.set(product.origin === PRODUCT_ORIGIN.local || !product.owned);
        this.images.set(product.images);
        this.initialServerImageIds.set(
          product.images.filter((image) => Boolean(image.url)).map((image) => image.id),
        );
        if (product.category && this.selectorVisible()) {
          this.selectedCategory.set(product.category);
          this.categoryQuery.set(product.category.name);
        }
        this.form.patchValue({
          name: product.name,
          price: product.price,
          currency: product.currency,
          stock: product.stock ?? null,
          description: product.description ?? '',
        });
        this.loadCategoriesIfVisible();
      },
      error: (error: unknown) =>
        this.loadError.set(
          resolveBackendErrorMessage(error, 'No se pudo cargar el producto.'),
        ),
    });
  }

  onCategoryQueryChange(value: string): void {
    this.categoryQuery.set(value);
    const selected = this.selectedCategory();
    if (selected && value !== selected.name) {
      this.selectedCategory.set(null);
    }
  }

  onCategorySelected(category: Category): void {
    this.selectedCategory.set(category);
    this.categoryQuery.set(category.name);
  }

  onCategorySelectionCleared(): void {
    this.selectedCategory.set(null);
    this.categoryQuery.set('');
  }

  retryCategories(): void {
    this.categoriesStore.retry();
  }

  private loadCategoriesIfVisible(): void {
    if (this.selectorVisible()) {
      this.categoriesStore.load();
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const description = (value.description ?? '').trim();
    const currentImageIds = new Set(this.images().map((image) => image.id));
    const removeImageIds = this.initialServerImageIds().filter((id) => !currentImageIds.has(id));
    const product: EditableProduct = {
      id: this.productId,
      name: value.name ?? '',
      price: value.price ?? 0,
      currency: value.currency ?? 'ARS',
      stock: value.stock ?? undefined,
      description: description.length > 0 ? description : null,
      images: this.images(),
      ...(removeImageIds.length > 0 ? { removeImageIds } : {}),
    };

    if (this.selectorVisible()) {
      const selected = this.selectedCategory();
      if (selected) {
        product.categoryId = selected.id;
      } else {
        const categoryName = this.categoryQuery().trim();
        if (categoryName.length > 0) {
          product.categoryName = categoryName;
        }
      }
    }

    this.saving.set(true);
    this.catalog.save(product).subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (saved.category) {
          this.categoriesStore.upsert(saved.category);
          this.selectedCategory.set(saved.category);
          this.categoryQuery.set(saved.category.name);
        }
        void this.router.navigate(['/catalog'], { queryParams: { guardado: 'producto' } });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.toast.error(
          resolveBackendErrorMessage(error, 'No se pudo guardar el producto. Intentá nuevamente.'),
        );
      },
    });
  }
}
