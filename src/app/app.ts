import { NgClass } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Boxes,
  House,
  LogIn,
  LogOut,
  LucideAngularModule,
  Menu,
  ChevronLeft,
  ChevronRight,
  Store,
  Tags,
  X,
} from 'lucide-angular';
import { SessionBar } from './core/components/session-bar/session-bar';
import { ToastOutlet } from './core/components/toast-outlet/toast-outlet';
import { Session } from './core/services/session/session';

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
  protected readonly session = inject(Session);
  protected readonly collapsed = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly inicioIcon = House;
  protected readonly catalogIcon = Boxes;
  protected readonly shopIcon = Store;
  protected readonly categoriesIcon = Tags;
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
