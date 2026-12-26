import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  LucideAngularModule,
  Menu,
  Search,
  ShoppingCart,
} from 'lucide-angular';
import { ShopTheme } from '../../../../core/models/shop';
import {
  deriveMutedTextColor,
  pickReadableText,
} from '../../../../core/utils/color-contrast';
import {
  CATALOG_SAMPLE_PRODUCTS,
  PRODUCT_DETAIL_SAMPLE,
  PreviewCatalogProduct,
  PreviewProductDetail,
} from './shop-preview-samples';

export type PreviewPage = 'catalog' | 'product-detail';
export type PreviewVariant = 'desktop' | 'mobile';

@Component({
  selector: 'app-shop-preview-frame',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './shop-preview-frame.html',
  styleUrl: './shop-preview-frame.css',
})
export class ShopPreviewFrame {
  private readonly domSanitizer = inject(DomSanitizer);

  readonly page = input.required<PreviewPage>();
  readonly variant = input.required<PreviewVariant>();
  readonly name = input('');
  readonly description = input<string | null>(null);
  readonly logoUrl = input<string | null>(null);
  readonly theme = input.required<ShopTheme>();

  readonly catalogProducts: readonly PreviewCatalogProduct[] = CATALOG_SAMPLE_PRODUCTS;
  readonly visibleProducts = computed<readonly PreviewCatalogProduct[]>(() =>
    this.variant() === 'desktop' ? this.catalogProducts.slice(0, 5) : this.catalogProducts.slice(0, 3),
  );
  readonly product: PreviewProductDetail = PRODUCT_DETAIL_SAMPLE;
  readonly paginationPages = [1, 2, 3, 4, 5] as const;
  readonly currentPage = 4;
  readonly menuIcon = Menu;
  readonly searchIcon = Search;
  readonly cartIcon = ShoppingCart;
  readonly chevronDownIcon = ChevronDown;
  readonly arrowLeftIcon = ArrowLeft;
  readonly arrowRightIcon = ArrowRight;

  readonly variantLabel = computed(() =>
    this.variant() === 'desktop' ? 'Escritorio' : 'Celular',
  );
  readonly headerTextColor = computed(() =>
    pickReadableText(this.theme().headerBackground),
  );
  readonly backgroundTextColor = computed(() =>
    pickReadableText(this.theme().background),
  );
  readonly backgroundMutedTextColor = computed(() =>
    deriveMutedTextColor(this.theme().background),
  );
  readonly cardTextColor = computed(() => pickReadableText(this.theme().card));
  readonly cardMutedTextColor = computed(() =>
    deriveMutedTextColor(this.theme().card),
  );
  readonly primaryTextColor = computed(() =>
    pickReadableText(this.theme().primary),
  );
  readonly highlightTextColor = computed(() =>
    pickReadableText(this.theme().highlight),
  );
  readonly shopName = computed(() => {
    const name = this.name().trim();
    return name.length > 0 ? name : 'Mi tienda';
  });
  readonly logoInitial = computed(() => this.shopName().slice(0, 1).toUpperCase());
  readonly safeDescription = computed<SafeHtml | null>(() => {
    const html = this.description();

    if (html === null || html.trim() === '') {
      return null;
    }

    const sanitized = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'a', 'span'],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'style', 'class', 'data-list'],
    });

    // DOMPurify already sanitized the HTML above; trusting it here keeps the
    // rich-text formatting that Angular's built-in sanitizer would strip.
    return this.domSanitizer.bypassSecurityTrustHtml(sanitized); // NOSONAR
  });
}
