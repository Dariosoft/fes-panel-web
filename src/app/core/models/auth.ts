export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  return_to: string;
}

export interface ResendVerificationRequest {
  email: string;
  return_to: string;
}

export interface PasswordRecoveryRequest {
  email: string;
  return_to: string;
}

export interface VerifyEmailResponse {
  return_to?: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ResetPasswordResponse {
  return_to?: string;
}
