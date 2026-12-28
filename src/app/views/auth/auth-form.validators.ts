import { AbstractControl, ValidationErrors } from '@angular/forms';
import { PASSWORD_MIN_LENGTH, PHONE_MAX_LENGTH } from '../../core/constants/auth-limits';

function isValidEmail(email: string): boolean {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@') || atIndex === email.length - 1) {
    return false;
  }
  for (const character of email) {
    if (character.trim() === '') {
      return false;
    }
  }
  const domain = email.slice(atIndex + 1);
  const lastDotIndex = domain.lastIndexOf('.');
  return lastDotIndex > 0 && lastDotIndex < domain.length - 1;
}

export const AUTH_VALIDATION_MESSAGES = {
  required: 'Este campo es obligatorio.',
  email: 'Ingresá un correo electrónico válido.',
  passwordMinLength: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
  passwordMismatch: 'Las contraseñas no coinciden.',
  phoneMaxLength: `El teléfono no puede superar los ${PHONE_MAX_LENGTH} caracteres.`,
} as const;

function controlText(control: AbstractControl): string {
  return typeof control.value === 'string' ? control.value : '';
}

export function emailValidator(control: AbstractControl): ValidationErrors | null {
  const email = controlText(control).trim();
  if (email === '') {
    return { required: true };
  }
  return isValidEmail(email) ? null : { email: true };
}

export function passwordMinLengthValidator(control: AbstractControl): ValidationErrors | null {
  const password = controlText(control);
  if (password === '') {
    return { required: true };
  }
  return password.length < PASSWORD_MIN_LENGTH ? { passwordMinLength: true } : null;
}

export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = (control.get('password')?.value as string | null) ?? '';
  const confirmation = (control.get('confirm')?.value as string | null) ?? '';

  if (confirmation === '') {
    return null;
  }
  return password === confirmation ? null : { passwordMismatch: true };
}

export function phoneMaxLengthValidator(control: AbstractControl): ValidationErrors | null {
  const phone = controlText(control).trim();
  return phone.length > PHONE_MAX_LENGTH ? { phoneMaxLength: true } : null;
}
