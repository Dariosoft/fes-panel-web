import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Eye, EyeOff, LucideAngularModule } from 'lucide-angular';
import { RegisterRequest } from '../../../../core/models/auth';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import {
  AUTH_ERROR_MESSAGES,
  isAuthError,
  resolveAuthErrorMessage,
} from '../../../../core/utils/auth-error';
import {
  AUTH_VALIDATION_MESSAGES,
  emailValidator,
  passwordMatchValidator,
  passwordMinLengthValidator,
  phoneMaxLengthValidator,
} from '../../auth-form.validators';
import { ResendVerification } from '../resend-verification/resend-verification';

@Component({
  selector: 'app-register-form',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, ResendVerification],
  templateUrl: './register-form.html',
})
export class RegisterForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly panelSession = inject(PanelSession);
  private readonly returnRoute = inject(AuthReturnRoute);

  protected readonly messages = AUTH_VALIDATION_MESSAGES;
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly showConfirmation = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly emailAlreadyExists = signal(false);
  protected readonly registeredEmail = signal<string | null>(null);
  protected readonly eyeIcon = Eye;
  protected readonly eyeOffIcon = EyeOff;

  readonly loginRequested = output<void>();
  readonly recoveryRequested = output<void>();

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      email: ['', [emailValidator]],
      password: ['', [passwordMinLengthValidator]],
      confirm: ['', [Validators.required]],
      name: ['', [Validators.required]],
      surname: ['', [Validators.required]],
      phone: ['', [phoneMaxLengthValidator]],
    },
    { validators: passwordMatchValidator },
  );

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
    if (this.form.invalid) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.emailAlreadyExists.set(false);
    const payload = this.buildRequest();

    this.panelSession.register(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.registeredEmail.set(payload.email);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.handleRegisterError(error);
      },
    });
  }

  private buildRequest(): RegisterRequest {
    const value = this.form.getRawValue();
    const request: RegisterRequest = {
      firstName: value.name.trim(),
      lastName: value.surname.trim(),
      email: value.email.trim(),
      password: value.password,
      return_to: this.returnRoute.current(),
    };
    const phone = value.phone.trim();
    if (phone) {
      request.phone = phone;
    }
    return request;
  }

  private handleRegisterError(error: unknown): void {
    if (isAuthError(error, 'EMAIL_ALREADY_EXISTS')) {
      this.emailAlreadyExists.set(true);
      this.errorMessage.set(AUTH_ERROR_MESSAGES.EMAIL_ALREADY_EXISTS);
      return;
    }
    this.errorMessage.set(resolveAuthErrorMessage(error));
  }
}
