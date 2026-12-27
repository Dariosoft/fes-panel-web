import { Component, ElementRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule, LogIn } from 'lucide-angular';
import { AuthReturnRoute } from '../../core/services/auth/auth-return-route';
import { Session } from '../../core/services/session/session';
import { LoginForm } from './components/login-form/login-form';
import { RecoveryForm } from './components/recovery-form/recovery-form';
import { RegisterForm } from './components/register-form/register-form';

type AuthTab = 'login' | 'register';

@Component({
  selector: 'app-auth-view',
  standalone: true,
  imports: [LucideAngularModule, LoginForm, RegisterForm, RecoveryForm],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class AuthView implements OnInit {
  protected readonly session = inject(Session);
  protected readonly returnRoute = inject(AuthReturnRoute);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly activeTab = signal<AuthTab>('login');
  protected readonly recoveryOpen = signal(false);
  protected readonly googleIcon = LogIn;

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('mode') === 'recovery') {
      this.recoveryOpen.set(true);
    }
    if (this.session.authenticated()) {
      void this.router.navigateByUrl(this.returnRoute.current(), { replaceUrl: true });
    }
  }

  protected selectTab(tab: AuthTab): void {
    this.activeTab.set(tab);
    this.recoveryOpen.set(false);
  }

  protected onTabKeydown(event: KeyboardEvent, tab: AuthTab): void {
    const nextTab = this.nextTabForKey(event.key, tab);
    if (!nextTab) {
      return;
    }
    event.preventDefault();
    this.selectTab(nextTab);
    this.focusTab(nextTab);
  }

  protected openRecovery(): void {
    this.activeTab.set('login');
    this.recoveryOpen.set(true);
  }

  protected closeRecovery(): void {
    this.activeTab.set('login');
    this.recoveryOpen.set(false);
  }

  protected cancel(): void {
    void this.router.navigateByUrl(this.returnRoute.current());
  }

  protected continueWithGoogle(): void {
    this.session.enterWithGoogle();
  }

  private nextTabForKey(key: string, current: AuthTab): AuthTab | null {
    const order: readonly AuthTab[] = ['login', 'register'];
    if (key === 'Home') {
      return order[0];
    }
    if (key === 'End') {
      return order[order.length - 1];
    }
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') {
      return null;
    }
    const index = order.indexOf(current);
    const delta = key === 'ArrowRight' ? 1 : -1;
    return order[(index + delta + order.length) % order.length];
  }

  private focusTab(tab: AuthTab): void {
    const tabButton = this.host.nativeElement.querySelector<HTMLElement>(
      `[role="tab"][data-tab="${tab}"]`,
    );
    tabButton?.focus();
  }
}
