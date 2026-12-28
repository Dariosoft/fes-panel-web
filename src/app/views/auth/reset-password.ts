import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Eye, EyeOff, LucideAngularModule } from 'lucide-angular';
import { PanelSession } from '../../core/services/session/panel-session';
import { Session } from '../../core/services/session/session';
import {
  AUTH_ERROR_MESSAGES,
  isAuthError,
  resolveAuthErrorMessage,
} from '../../core/utils/auth-error';
import { resolveReturnPath } from '../../core/utils/return-to';
import {
  AUTH_VALIDATION_MESSAGES,
  passwordMatchValidator,
  passwordMinLengthValidator,
} from './auth-form.validators';

type TokenRejection = 'invalid' | 'expired';

@Component({
  selector: 'app-reset-password-view',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule],
  templateUrl: './reset-password.html',
})
export class ResetPasswordView implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly panelSession = inject(PanelSession);
  private readonly session = inject(Session);

  protected readonly messages = AUTH_VALIDATION_MESSAGES;
  protected readonly invalidMessage = AUTH_ERROR_MESSAGES.INVALID_TOKEN;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly showConfirmation = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly tokenRejected = signal<TokenRejection | null>(null);
  protected readonly retryRefresh = signal(false);
  protected readonly eyeIcon = Eye;
  protected readonly eyeOffIcon = EyeOff;
  protected hasToken = false;

  private token: string | null = null;
  private resolvedReturnPath = '/';

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      password: ['', [passwordMinLengthValidator]],
      confirm: ['', [Validators.required]],
    },
    { validators: passwordMatchValidator },
  );

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token');
    this.hasToken = Boolean(this.token);
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected toggleConfirmation(): void {
    this.showConfirmation.update((visible) => !visible);
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid || !this.token) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.tokenRejected.set(null);
    const { password } = this.form.getRawValue();

    this.panelSession.resetPassword({ token: this.token, password }).subscribe({
      next: (response) => {
        this.resolvedReturnPath = resolveReturnPath(response?.return_to, '/');
        this.refreshSession();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.handleResetError(error);
      },
    });
  }

  protected retrySessionRefresh(): void {
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.refreshSession();
  }

  protected requestNewRecovery(): void {
    void this.router.navigateByUrl('/auth?mode=recovery');
  }

  private refreshSession(): void {
    this.session.refresh().subscribe({
      next: () => {
        this.submitting.set(false);
        this.retryRefresh.set(false);
        void this.router.navigateByUrl(this.resolvedReturnPath);
      },
      error: () => {
        this.submitting.set(false);
        this.retryRefresh.set(true);
        this.errorMessage.set(AUTH_ERROR_MESSAGES.GENERAL);
      },
    });
  }

  private handleResetError(error: unknown): void {
    if (isAuthError(error, 'EXPIRED_TOKEN')) {
      this.tokenRejected.set('expired');
      this.errorMessage.set(AUTH_ERROR_MESSAGES.EXPIRED_TOKEN);
      return;
    }
    if (isAuthError(error, 'INVALID_TOKEN')) {
      this.tokenRejected.set('invalid');
      this.errorMessage.set(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
      return;
    }
    this.errorMessage.set(resolveAuthErrorMessage(error));
  }
}
