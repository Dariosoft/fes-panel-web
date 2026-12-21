import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CircleQuestionMark, LucideAngularModule, type LucideIconData } from 'lucide-angular';

const VIEWPORT_MARGIN_PX = 8;
const PANEL_GAP_PX = 8;
const PANEL_WIDTH_PX = 256;

@Component({
  selector: 'app-help-hint',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './help-hint.html',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'close()',
  },
})
export class HelpHint {
  private static nextId = 0;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly text = input.required<string>();
  readonly label = input('Más información');
  readonly icon = input<LucideIconData>(CircleQuestionMark);

  readonly panelId = `help-hint-${HelpHint.nextId++}`;
  readonly open = signal(false);
  readonly panelLeft = computed(() => this.panelPosition()?.left ?? null);
  readonly panelTop = computed(() => this.panelPosition()?.top ?? null);

  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly panelPosition = signal<{ left: number; top: number } | null>(null);

  private readonly onViewportChange = (): void => {
    this.positionPanel();
  };

  constructor() {
    effect(() => {
      if (!this.open()) {
        this.panelPosition.set(null);
        return;
      }

      const trigger = this.trigger()?.nativeElement;
      const panel = this.panel()?.nativeElement;
      if (!trigger || !panel) {
        return;
      }

      this.positionPanel();
    });

    this.document.addEventListener('scroll', this.onViewportChange, true);
    this.document.defaultView?.addEventListener('resize', this.onViewportChange);
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('scroll', this.onViewportChange, true);
      this.document.defaultView?.removeEventListener('resize', this.onViewportChange);
    });
  }

  toggle(): void {
    this.open.update((value) => !value);
  }

  close(): void {
    this.open.set(false);
  }

  onDocumentClick(event: MouseEvent): void {
    if (!this.open() || this.host.nativeElement.contains(event.target as Node)) {
      return;
    }
    this.close();
  }

  private positionPanel(): void {
    if (!this.open()) {
      return;
    }

    const trigger = this.trigger()?.nativeElement;
    const panel = this.panel()?.nativeElement;
    if (!trigger || !panel) {
      return;
    }

    const viewportWidth =
      this.document.defaultView?.innerWidth ?? this.document.documentElement.clientWidth;
    const viewportHeight =
      this.document.defaultView?.innerHeight ?? this.document.documentElement.clientHeight;
    const triggerRect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const panelWidth =
      panelRect.width || Math.min(PANEL_WIDTH_PX, viewportWidth - VIEWPORT_MARGIN_PX * 2);
    const panelHeight = panelRect.height;
    const maxLeft = Math.max(
      VIEWPORT_MARGIN_PX,
      viewportWidth - panelWidth - VIEWPORT_MARGIN_PX,
    );
    const left = Math.min(Math.max(triggerRect.left, VIEWPORT_MARGIN_PX), maxLeft);
    const belowTop = triggerRect.bottom + PANEL_GAP_PX;
    const aboveTop = triggerRect.top - panelHeight - PANEL_GAP_PX;
    const fitsBelow = belowTop + panelHeight <= viewportHeight - VIEWPORT_MARGIN_PX;
    const fitsAbove = aboveTop >= VIEWPORT_MARGIN_PX;

    let top: number;
    if (fitsBelow) {
      top = belowTop;
    } else if (fitsAbove) {
      top = aboveTop;
    } else {
      top = Math.max(
        VIEWPORT_MARGIN_PX,
        Math.min(belowTop, viewportHeight - panelHeight - VIEWPORT_MARGIN_PX),
      );
    }

    this.panelPosition.set({ left, top });
  }
}
