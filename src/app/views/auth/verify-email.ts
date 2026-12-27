import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PanelSession } from '../../core/services/session/panel-session';
import { Session } from '../../core/services/session/session';
import {
  AUTH_ERROR_MESSAGES,
  isAuthError,
  resolveAuthErrorMessage,
} from '../../core/utils/auth-error';
import { resolveReturnPath } from '../../core/utils/return-to';

@Component({
  selector: 'app-verify-email-view',
  standalone: true,
  templateUrl: './verify-email.html',
})
export class VerifyEmailView implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly panelSession = inject(PanelSession);
  private readonly session = inject(Session);

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly offerAuthentication = signal(false);
  protected readonly retryRefresh = signal(false);

  private resolvedReturnPath = '/';

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.errorMessage.set(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
      this.offerAuthentication.set(true);
      return;
    }

    this.loading.set(true);
    this.panelSession.verifyEmail(token).subscribe({
      next: (response) => {
        this.resolvedReturnPath = resolveReturnPath(response?.return_to, '/');
        this.refreshSession();
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.handleVerificationError(error);
      },
    });
  }

  protected retrySessionRefresh(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.retryRefresh.set(false);
    this.refreshSession();
  }

  protected goToAuthentication(): void {
    void this.router.navigateByUrl('/auth');
  }

  private refreshSession(): void {
    this.session.refresh().subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigateByUrl(this.resolvedReturnPath);
      },
      error: () => {
        this.loading.set(false);
        this.retryRefresh.set(true);
        this.errorMessage.set(AUTH_ERROR_MESSAGES.GENERAL);
      },
    });
  }

  private handleVerificationError(error: unknown): void {
    if (isAuthError(error, 'EXPIRED_TOKEN')) {
      this.errorMessage.set(AUTH_ERROR_MESSAGES.EXPIRED_TOKEN);
      this.offerAuthentication.set(true);
      return;
    }
    if (isAuthError(error, 'INVALID_TOKEN')) {
      this.errorMessage.set(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
      return;
    }
    this.errorMessage.set(resolveAuthErrorMessage(error));
  }
}
