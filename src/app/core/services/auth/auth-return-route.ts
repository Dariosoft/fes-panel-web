import { Injectable, signal } from '@angular/core';
import { safePanelPath } from '../../utils/return-to';

const PANEL_ROOT_PATH = '/';

@Injectable({ providedIn: 'root' })
export class AuthReturnRoute {
  private readonly routeSignal = signal<string | null>(null);

  remember(url: string): void {
    const safePath = safePanelPath(url);
    if (safePath) {
      this.routeSignal.set(safePath);
    }
  }

  current(): string {
    return this.routeSignal() ?? PANEL_ROOT_PATH;
  }
}
