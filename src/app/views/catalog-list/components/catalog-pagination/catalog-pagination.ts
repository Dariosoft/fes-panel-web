import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

const MIN_VISIBLE_PAGES = 5;
const MAX_VISIBLE_PAGES = 9;
const ELLIPSIS_SLOTS = 2;

const PAGE_BUTTON_CLASS =
  'inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card font-mono text-sm font-medium text-foreground transition-colors duration-200 ease-out hover:bg-muted focus-visible:outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring sm:size-11 motion-reduce:transition-none';
const ACTIVE_PAGE_BUTTON_CLASS =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-accent font-mono text-sm font-medium text-on-accent focus-visible:outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring sm:size-11';

function buildVisiblePages(page: number, totalPages: number, maxVisiblePages: number): number[] {
  if (totalPages <= maxVisiblePages) {
    return Array.from({ length: totalPages }, (_value, index) => index + 1);
  }

  const innerPages = maxVisiblePages - 2;
  const firstInnerPage = Math.min(
    Math.max(page - Math.floor(innerPages / 2), 2),
    totalPages - innerPages,
  );

  return [
    1,
    ...Array.from({ length: innerPages }, (_value, index) => firstInnerPage + index),
    totalPages,
  ];
}

function largestOdd(value: number): number {
  return value % 2 === 0 ? value - 1 : value;
}

function resolveVisiblePageCount(availableWidth: number, buttonWidth: number, gap: number): number {
  if (availableWidth <= 0 || buttonWidth <= 0) {
    return MIN_VISIBLE_PAGES;
  }

  const capacity = Math.floor((availableWidth + gap) / (buttonWidth + gap));
  const forPages = largestOdd(capacity - ELLIPSIS_SLOTS);

  return Math.min(Math.max(forPages, MIN_VISIBLE_PAGES), MAX_VISIBLE_PAGES);
}

@Component({
  selector: 'app-catalog-pagination',
  standalone: true,
  templateUrl: './catalog-pagination.html',
  host: { class: 'block min-w-0' },
})
export class CatalogPagination implements AfterViewInit, OnDestroy {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly pageSelected = output<number>();

  readonly pageButtonClass = PAGE_BUTTON_CLASS;
  readonly activePageButtonClass = ACTIVE_PAGE_BUTTON_CLASS;
  readonly maxVisiblePages = signal(MIN_VISIBLE_PAGES);

  private readonly navRef = viewChild<ElementRef<HTMLElement>>('nav');
  private resizeObserver?: ResizeObserver;

  readonly visiblePages = computed(() =>
    buildVisiblePages(this.page(), this.totalPages(), this.maxVisiblePages()),
  );

  ngAfterViewInit(): void {
    this.updateVisiblePageCount();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const nav = this.navRef()?.nativeElement;
    if (!nav) {
      return;
    }

    this.resizeObserver = new ResizeObserver(() => this.updateVisiblePageCount());
    this.resizeObserver.observe(nav);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  previousPage(visiblePage: number): number {
    const index = this.visiblePages().indexOf(visiblePage);
    return index > 0 ? this.visiblePages()[index - 1] : visiblePage;
  }

  selectPage(target: number): void {
    if (target !== this.page()) {
      this.pageSelected.emit(target);
    }
  }

  private updateVisiblePageCount(): void {
    const nav = this.navRef()?.nativeElement;
    if (!nav) {
      return;
    }
    const list = nav.querySelector('ul');
    const sampleButton = list?.querySelector('button');
    const gap = Number.parseFloat(list ? getComputedStyle(list).columnGap : '0') || 0;

    this.maxVisiblePages.set(
      resolveVisiblePageCount(nav.clientWidth, sampleButton?.offsetWidth ?? 0, gap),
    );
  }
}
