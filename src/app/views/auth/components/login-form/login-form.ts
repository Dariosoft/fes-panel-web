import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Eye, EyeOff, LucideAngularModule } from 'lucide-angular';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { Session } from '../../../../core/services/session/session';
import {
  AUTH_ERROR_MESSAGES,
  isAuthError,
  resolveAuthErrorMessage,
} from '../../../../core/utils/auth-error';
import {
  AUTH_VALIDATION_MESSAGES,
  emailValidator,
} from '../../auth-form.validators';
import { ResendVerification } from '../resend-verification/resend-verification';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, ResendVerification],
  templateUrl: './login-form.html',
})
export class LoginForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly panelSession = inject(PanelSession);
  private readonly session = inject(Session);
  private readonly returnRoute = inject(AuthReturnRoute);
  private readonly router = inject(Router);

  protected readonly messages = AUTH_VALIDATION_MESSAGES;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly emailNotVerified = signal(false);
  protected readonly eyeIcon = Eye;
  protected readonly eyeOffIcon = EyeOff;
  readonly recoveryRequested = output<void>();

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [emailValidator]],
    password: ['', [Validators.required]],
  });

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.emailNotVerified.set(false);
    const { email, password } = this.form.getRawValue();

    this.panelSession.login({ email: email.trim(), password }).subscribe({
      next: () => this.refreshSession(),
      error: (error: unknown) => {
        this.submitting.set(false);
        this.handleLoginError(error);
      },
    });
  }

  private refreshSession(): void {
    this.session.refresh().subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigateByUrl(this.returnRoute.current());
      },
      error: () => {
        this.submitting.set(false);
        this.errorMessage.set(AUTH_ERROR_MESSAGES.GENERAL);
      },
    });
  }

  private handleLoginError(error: unknown): void {
    if (isAuthError(error, 'EMAIL_NOT_VERIFIED')) {
      this.emailNotVerified.set(true);
    }
    this.errorMessage.set(resolveAuthErrorMessage(error));
  }
}
