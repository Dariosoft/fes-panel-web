import { Component, computed, input, signal } from '@angular/core';
import { ShopTheme } from '../../../../core/models/shop';
import { ShopPreviewFrame } from './shop-preview-frame';

export type PreviewTab = 'catalog' | 'product-detail';

const PREVIEW_TABS: readonly { id: PreviewTab; label: string }[] = [
  { id: 'catalog', label: 'Catálogo' },
  { id: 'product-detail', label: 'Detalle de producto' },
];

@Component({
  selector: 'app-shop-preview',
  standalone: true,
  imports: [ShopPreviewFrame],
  templateUrl: './shop-preview.html',
  styles: [':host { display: block; min-width: 0; }'],
})
export class ShopPreview {
  readonly name = input('');
  readonly description = input<string | null>(null);
  readonly logoUrl = input<string | null>(null);
  readonly theme = input.required<ShopTheme>();

  readonly tabs = PREVIEW_TABS;
  readonly activeTab = signal<PreviewTab>('catalog');
  readonly activeIndex = computed(() =>
    PREVIEW_TABS.findIndex((tab) => tab.id === this.activeTab()),
  );

  tabId(tab: PreviewTab): string {
    return `shop-preview-tab-${tab}`;
  }

  panelId(tab: PreviewTab): string {
    return `shop-preview-panel-${tab}`;
  }

  tabClass(selected: boolean): string {
    const base =
      'inline-flex min-h-11 items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring motion-reduce:transition-none';

    return selected
      ? `${base} border-accent bg-accent text-on-accent`
      : `${base} border-border text-foreground hover:bg-muted`;
  }

  selectTab(tab: PreviewTab): void {
    this.activeTab.set(tab);
  }

  onTablistKeydown(event: KeyboardEvent): void {
    const nextIndex = this.nextTabIndex(event.key, this.activeIndex());
    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    this.selectTab(PREVIEW_TABS[nextIndex].id);

    const tabElements = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<
      HTMLElement
    >('[role="tab"]');
    tabElements?.[nextIndex]?.focus();
  }

  private nextTabIndex(key: string, currentIndex: number): number | null {
    switch (key) {
      case 'ArrowRight':
        return (currentIndex + 1) % PREVIEW_TABS.length;
      case 'ArrowLeft':
        return (currentIndex - 1 + PREVIEW_TABS.length) % PREVIEW_TABS.length;
      case 'Home':
        return 0;
      case 'End':
        return PREVIEW_TABS.length - 1;
      default:
        return null;
    }
  }
}
