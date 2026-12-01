import { NgClass } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Boxes,
  ChartColumn,
  House,
  LogIn,
  LogOut,
  LucideAngularModule,
  Menu,
  ChevronLeft,
  ChevronRight,
  Store,
  X,
} from 'lucide-angular';
import { SessionBar } from './core/components/session-bar/session-bar';
import { saleEventLabel } from './core/constants/sale-event';
import { shortId } from './core/formatting/sales-format';
import { SellerFeedStore } from './core/services/notifications/seller-feed-store';
import { Session } from './core/services/session/session';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NgClass, RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule, SessionBar],
  templateUrl: './app.html',
  host: {
    class: 'block h-dvh bg-background font-sans text-foreground',
  },
})
export class App {
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  protected readonly feed = inject(SellerFeedStore);
  protected readonly collapsed = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly inicioIcon = House;
  protected readonly catalogIcon = Boxes;
  protected readonly shopIcon = Store;
  protected readonly salesIcon = ChartColumn;
  protected readonly collapseIcon = ChevronLeft;
  protected readonly expandIcon = ChevronRight;
  protected readonly menuIcon = Menu;
  protected readonly closeIcon = X;
  protected readonly loginIcon = LogIn;
  protected readonly logoutIcon = LogOut;
  protected readonly shortId = shortId;

  protected readonly toastLabel = computed(() => {
    const event = this.feed.toast();
    return event ? saleEventLabel(event.eventType) : '';
  });

  constructor() {
    effect(() => {
      if (this.session.authenticated()) {
        this.feed.connect();
      } else {
        this.feed.disconnect();
      }
    });
  }

  protected toggleSidebar(): void {
    this.collapsed.update((value) => !value);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((value) => !value);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected dismissToast(): void {
    this.feed.dismissToast();
  }

  protected openToast(): void {
    this.feed.dismissToast();
    void this.router.navigate(['/sales']);
  }
}
