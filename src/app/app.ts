import { NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import {
  Boxes,
  House,
  LogIn,
  LogOut,
  LucideAngularModule,
  Menu,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Settings,
  Store,
  Tags,
  X,
} from 'lucide-angular';
import { filter, map } from 'rxjs';
import { SessionBar } from './core/components/session-bar/session-bar';
import { ToastOutlet } from './core/components/toast-outlet/toast-outlet';
import { Session } from './core/services/session/session';

const FULL_SCREEN_ROUTE_PATTERN = /^\/auth(?:\/|\?|$)/;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    NgClass,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideAngularModule,
    SessionBar,
    ToastOutlet,
  ],
  templateUrl: './app.html',
  host: {
    class: 'block h-dvh bg-background font-sans text-foreground',
  },
})
export class App {
  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError,
      ),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly session = inject(Session);
  protected readonly collapsed = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly fullScreen = computed(() =>
    FULL_SCREEN_ROUTE_PATTERN.test(this.currentUrl()),
  );
  protected readonly inicioIcon = House;
  protected readonly catalogIcon = Boxes;
  protected readonly shopIcon = Store;
  protected readonly categoriesIcon = Tags;
  protected readonly salesIcon = Receipt;
  protected readonly shopSettingsIcon = Settings;
  protected readonly collapseIcon = ChevronLeft;
  protected readonly expandIcon = ChevronRight;
  protected readonly menuIcon = Menu;
  protected readonly closeIcon = X;
  protected readonly loginIcon = LogIn;
  protected readonly logoutIcon = LogOut;

  protected toggleSidebar(): void {
    this.collapsed.update((value) => !value);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((value) => !value);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
