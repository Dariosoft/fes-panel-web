import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import {
  AUTH_ERROR_MESSAGES,
  isPasswordRecoveryNotFound,
  resolveAuthErrorMessage,
} from '../../../../core/utils/auth-error';
import { AUTH_VALIDATION_MESSAGES, emailValidator } from '../../auth-form.validators';

const RECOVERY_CONFIRMATION_MESSAGE =
  'Se enviaron las instrucciones para restablecer la contraseña.';

@Component({
  selector: 'app-recovery-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './recovery-form.html',
})
export class RecoveryForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly panelSession = inject(PanelSession);
  private readonly returnRoute = inject(AuthReturnRoute);

  protected readonly messages = AUTH_VALIDATION_MESSAGES;
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  readonly backToLogin = output<void>();

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [emailValidator]],
  });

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
    this.confirmationMessage.set(null);

    this.panelSession
      .requestPasswordRecovery({
        email: this.form.controls.email.value.trim(),
        return_to: this.returnRoute.current(),
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.confirmationMessage.set(RECOVERY_CONFIRMATION_MESSAGE);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.handleRecoveryError(error);
        },
      });
  }

  private handleRecoveryError(error: unknown): void {
    if (isPasswordRecoveryNotFound(error)) {
      this.errorMessage.set(AUTH_ERROR_MESSAGES.PASSWORD_RECOVERY_NOT_FOUND);
      return;
    }
    this.errorMessage.set(resolveAuthErrorMessage(error));
  }
}
