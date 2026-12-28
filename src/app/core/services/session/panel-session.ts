import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  LoginRequest,
  PasswordRecoveryRequest,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  ResetPasswordResponse,
  VerifyEmailResponse,
} from '../../models/auth';
import { SessionProfile } from '../../models/session-profile';
import { ExternalNavigation } from '../navigation/external-navigation';

@Injectable({ providedIn: 'root' })
export class PanelSession {
  private readonly http = inject(HttpClient);
  private readonly externalNavigation = inject(ExternalNavigation);
  private readonly identityBaseUrl = `${environment.apiBaseUrl}/panel/identity`;

  getSession(): Observable<SessionProfile> {
    return this.http.get<SessionProfile>(`${this.identityBaseUrl}/session`, {
      withCredentials: true,
    });
  }

  logout(): Observable<SessionProfile> {
    return this.http.delete<SessionProfile>(`${this.identityBaseUrl}/session`, {
      withCredentials: true,
    });
  }

  login(input: LoginRequest): Observable<void> {
    return this.http.post<void>(`${this.identityBaseUrl}/login`, input, {
      withCredentials: true,
    });
  }

  register(input: RegisterRequest): Observable<VerifyEmailResponse> {
    return this.http.post<VerifyEmailResponse>(`${this.identityBaseUrl}/register`, input, {
      withCredentials: true,
    });
  }

  resendVerification(input: ResendVerificationRequest): Observable<void> {
    return this.http.post<void>(`${this.identityBaseUrl}/verify-email/resend`, input, {
      withCredentials: true,
    });
  }

  requestPasswordRecovery(input: PasswordRecoveryRequest): Observable<void> {
    return this.http.post<void>(`${this.identityBaseUrl}/password/forgot`, input, {
      withCredentials: true,
    });
  }

  verifyEmail(token: string): Observable<VerifyEmailResponse> {
    return this.http.post<VerifyEmailResponse>(
      `${this.identityBaseUrl}/verify-email`,
      { token },
      { withCredentials: true },
    );
  }

  resetPassword(input: ResetPasswordRequest): Observable<ResetPasswordResponse> {
    return this.http.post<ResetPasswordResponse>(
      `${this.identityBaseUrl}/password/reset`,
      { token: input.token, password: input.password },
      { withCredentials: true },
    );
  }

  enterWithGoogle(returnTo: string): void {
    const url = `${this.identityBaseUrl}/login/google?return_to=${encodeURIComponent(returnTo)}`;
    this.externalNavigation.navigateTo(url);
  }
}
