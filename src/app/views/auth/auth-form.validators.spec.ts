import { FormControl, FormGroup } from '@angular/forms';
import { PASSWORD_MIN_LENGTH, PHONE_MAX_LENGTH } from '../../core/constants/auth-limits';
import {
  AUTH_VALIDATION_MESSAGES,
  emailValidator,
  passwordMatchValidator,
  passwordMinLengthValidator,
  phoneMaxLengthValidator,
} from './auth-form.validators';

describe('auth form validators', () => {
  describe('emailValidator', () => {
    it('requires an email value', () => {
      expect(emailValidator(new FormControl(''))).toEqual({ required: true });
      expect(emailValidator(new FormControl('   '))).toEqual({ required: true });
      expect(emailValidator(new FormControl(null))).toEqual({ required: true });
    });

    it('rejects emails without a valid format', () => {
      expect(emailValidator(new FormControl('ada'))).toEqual({ email: true });
      expect(emailValidator(new FormControl('ada@'))).toEqual({ email: true });
      expect(emailValidator(new FormControl('ada@example'))).toEqual({ email: true });
      expect(emailValidator(new FormControl('ada @example.com'))).toEqual({ email: true });
    });

    it('accepts a valid email ignoring surrounding whitespace', () => {
      expect(emailValidator(new FormControl('ada@example.com'))).toBeNull();
      expect(emailValidator(new FormControl('  ada@example.com  '))).toBeNull();
    });
  });

  describe('passwordMinLengthValidator', () => {
    it('requires a password value', () => {
      expect(passwordMinLengthValidator(new FormControl(''))).toEqual({ required: true });
      expect(passwordMinLengthValidator(new FormControl(null))).toEqual({ required: true });
    });

    it(`rejects passwords shorter than ${PASSWORD_MIN_LENGTH} characters`, () => {
      expect(passwordMinLengthValidator(new FormControl('a'.repeat(7)))).toEqual({
        passwordMinLength: true,
      });
    });

    it(`accepts passwords of ${PASSWORD_MIN_LENGTH} characters or more`, () => {
      expect(passwordMinLengthValidator(new FormControl('a'.repeat(8)))).toBeNull();
      expect(passwordMinLengthValidator(new FormControl('contraseña-larga'))).toBeNull();
    });
  });

  describe('passwordMatchValidator', () => {
    it('accepts matching passwords', () => {
      const form = new FormGroup(
        { password: new FormControl('secreta123'), confirm: new FormControl('secreta123') },
        { validators: passwordMatchValidator },
      );

      expect(form.errors).toBeNull();
    });

    it('rejects a confirmation that does not match the password', () => {
      const form = new FormGroup(
        { password: new FormControl('secreta123'), confirm: new FormControl('secreta456') },
        { validators: passwordMatchValidator },
      );

      expect(form.errors).toEqual({ passwordMismatch: true });
    });

    it('does not report a mismatch while the confirmation is empty', () => {
      const form = new FormGroup(
        { password: new FormControl('secreta123'), confirm: new FormControl('') },
        { validators: passwordMatchValidator },
      );

      expect(form.errors).toBeNull();
    });

    it('detects a mismatch after changing the password', () => {
      const form = new FormGroup(
        { password: new FormControl('secreta123'), confirm: new FormControl('secreta123') },
        { validators: passwordMatchValidator },
      );
      expect(form.errors).toBeNull();

      form.controls.password.setValue('otra-cosa');
      expect(form.errors).toEqual({ passwordMismatch: true });
    });
  });

  describe('phoneMaxLengthValidator', () => {
    it('accepts an empty optional phone', () => {
      expect(phoneMaxLengthValidator(new FormControl(''))).toBeNull();
      expect(phoneMaxLengthValidator(new FormControl(null))).toBeNull();
    });

    it(`accepts phones of up to ${PHONE_MAX_LENGTH} characters`, () => {
      expect(phoneMaxLengthValidator(new FormControl('+54 (11) 1234-5678'))).toBeNull();
      expect(phoneMaxLengthValidator(new FormControl('1'.repeat(PHONE_MAX_LENGTH)))).toBeNull();
    });

    it(`rejects phones longer than ${PHONE_MAX_LENGTH} characters`, () => {
      expect(phoneMaxLengthValidator(new FormControl('1'.repeat(PHONE_MAX_LENGTH + 1)))).toEqual({
        phoneMaxLength: true,
      });
    });
  });

  describe('Spanish validation messages', () => {
    it('provides Spanish messages for every validation error', () => {
      expect(AUTH_VALIDATION_MESSAGES.required).toBe('Este campo es obligatorio.');
      expect(AUTH_VALIDATION_MESSAGES.email).toBe('Ingresá un correo electrónico válido.');
      expect(AUTH_VALIDATION_MESSAGES.passwordMinLength).toContain('8');
      expect(AUTH_VALIDATION_MESSAGES.passwordMismatch).toBe('Las contraseñas no coinciden.');
      expect(AUTH_VALIDATION_MESSAGES.phoneMaxLength).toContain('30');
    });
  });
});
