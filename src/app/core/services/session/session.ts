import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { timeout } from 'rxjs';
import { SESSION_STATUS, SessionStatus } from '../../constants/session-status';
import { AuthenticatedSessionProfile } from '../../models/session-profile';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { ExternalNavigation } from '../navigation/external-navigation';
import { ToastService } from '../toast/toast.service';
import { PanelSession } from './panel-session';

const LOGIN_ERROR_PARAM = 'login_error';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly panelSession = inject(PanelSession);
  private readonly router = inject(Router);
  private readonly externalNavigation = inject(ExternalNavigation);
  private readonly toast = inject(ToastService);

  private readonly statusSignal = signal<SessionStatus>(SESSION_STATUS.anonymous);
  private readonly profileSignal = signal<AuthenticatedSessionProfile | null>(null);

  readonly status = this.statusSignal.asReadonly();
  readonly profile = this.profileSignal.asReadonly();
  readonly authenticated = computed(() => this.statusSignal() === SESSION_STATUS.authenticated);

  private resolveHydrated!: () => void;

  readonly whenHydrated = new Promise<void>((resolve) => {
    this.resolveHydrated = resolve;
  });

  hydrate(): void {
    this.panelSession
      .getSession()
      .pipe(timeout(5000))
      .subscribe({
        next: (session) => {
          if (session.authenticated && session.name && session.email) {
            this.setAuthenticated(session);
          } else {
            this.setAnonymous();
          }
          this.applyLoginErrorFromUrl();
          this.resolveHydrated();
        },
        error: (error: unknown) => {
          this.setAnonymous();
          if (!this.applyLoginErrorFromUrl()) {
            this.toast.error(
              resolveBackendErrorMessage(error, 'No se pudo comprobar la sesión.'),
            );
          }
          this.resolveHydrated();
        },
      });
  }

  enterWithGoogle(): void {
    this.panelSession.enterWithGoogle(this.currentPath());
  }

  logout(): void {
    this.panelSession.logout().subscribe({
      next: () => {
        this.setAnonymous();
        this.externalNavigation.reload();
      },
      error: (error: unknown) =>
        this.toast.error(resolveBackendErrorMessage(error, 'No se pudo salir.')),
    });
  }

  private currentPath(): string {
    const url = this.router.url;
    return url.startsWith('/') ? url : `/${url}`;
  }

  private applyLoginErrorFromUrl(): boolean {
    const urlTree = this.router.parseUrl(this.router.url);
    if (!(LOGIN_ERROR_PARAM in urlTree.queryParams)) {
      return false;
    }

    this.setAnonymous();
    this.toast.error('No se pudo entrar.');
    void this.router.navigate([], {
      queryParams: { [LOGIN_ERROR_PARAM]: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    return true;
  }

  private setAuthenticated(profile: AuthenticatedSessionProfile): void {
    this.statusSignal.set(SESSION_STATUS.authenticated);
    this.profileSignal.set(profile);
  }

  private setAnonymous(): void {
    this.statusSignal.set(SESSION_STATUS.anonymous);
    this.profileSignal.set(null);
  }
}
