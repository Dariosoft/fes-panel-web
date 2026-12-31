import { NgClass } from '@angular/common';
import { Component, computed, input } from '@angular/core';

export type StatusTone =
  | 'accent'
  | 'muted'
  | 'destructive'
  | 'sky'
  | 'amber'
  | 'green'
  | 'black';

const TONE_CLASSES: Record<StatusTone, string> = {
  accent: 'border-accent text-accent',
  muted: 'border-muted-foreground text-muted-foreground',
  destructive: 'border-destructive text-destructive',
  sky: 'border-sky-300 bg-sky-100 text-sky-950',
  amber: 'border-amber-400 bg-amber-200 text-amber-950',
  green: 'border-green-400 bg-green-200 text-green-950',
  black: 'border-black bg-black text-white',
};

@Component({
  selector: 'app-status-pill',
  standalone: true,
  imports: [NgClass],
  templateUrl: './status-pill.html',
})
export class StatusPill {
  readonly label = input.required<string>();
  readonly tone = input<StatusTone>('muted');
  readonly toneClasses = computed(() => TONE_CLASSES[this.tone()]);
}
