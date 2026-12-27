import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { resolveAuthErrorMessage } from '../../../../core/utils/auth-error';
import { AUTH_VALIDATION_MESSAGES, emailValidator } from '../../auth-form.validators';

const RESEND_CONFIRMATION_MESSAGE =
  'Te enviamos un nuevo correo de verificación. Revisá tu bandeja de entrada.';

@Component({
  selector: 'app-resend-verification',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './resend-verification.html',
})
export class ResendVerification implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly panelSession = inject(PanelSession);
  private readonly returnRoute = inject(AuthReturnRoute);

  readonly email = input('');

  protected readonly messages = AUTH_VALIDATION_MESSAGES;
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly confirmationMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [emailValidator]],
  });

  ngOnInit(): void {
    this.form.controls.email.setValue(this.email());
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
    this.confirmationMessage.set(null);

    this.panelSession
      .resendVerification({
        email: this.form.controls.email.value.trim(),
        return_to: this.returnRoute.current(),
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.confirmationMessage.set(RESEND_CONFIRMATION_MESSAGE);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(resolveAuthErrorMessage(error));
        },
      });
  }
}
