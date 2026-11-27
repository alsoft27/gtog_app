import { HttpClient, type HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { authApiPath } from '../../core/http/api-xsrf';

export interface AuthUserResponse {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly timeZone: string;
  readonly emailVerified: boolean;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface RegisterUserRequest {
  readonly name: string;
  readonly email: string;
  readonly rawPassword: string;
  readonly timeZone: string;
}

interface ForgotPasswordRequest { readonly email: string }
interface VerifyEmailRequest { readonly token: string }
interface ResetPasswordRequest { readonly token: string; readonly newPassword: string }

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  me() {
    return this.http.get<unknown>(authApiPath + '/me', { observe: 'response' }).pipe(
      map((response) => readAccount(response, 200)),
    );
  }

  login(credentials: LoginRequest) {
    return this.http.post<unknown>(authApiPath + '/login', credentials, { observe: 'response' }).pipe(
      map((response) => readAccount(response, 200)),
    );
  }

  register(account: RegisterUserRequest) {
    return this.http.post<unknown>(authApiPath + '/register', account, { observe: 'response' }).pipe(
      map((response) => readAccount(response, 201)),
    );
  }

  forgot(body: ForgotPasswordRequest) {
    return this.emptyResponse('/forgot-password', body, 202);
  }

  reset(body: ResetPasswordRequest) {
    return this.emptyResponse('/reset-password', body, 200);
  }

  verify(body: VerifyEmailRequest) {
    return this.emptyResponse('/verify-email', body, 200);
  }

  resend() {
    return this.emptyResponse('/resend-verification', null, 204);
  }

  logout() {
    return this.emptyResponse('/logout', null, 204);
  }

  private emptyResponse(
    path: string,
    body: ForgotPasswordRequest | VerifyEmailRequest | ResetPasswordRequest | null,
    status: number,
  ) {
    return this.http.post(authApiPath + path, body, { observe: 'response', responseType: 'text' }).pipe(
      map((response) => {
        if (response.status !== status || response.body) {
          throw new Error('Respuesta de cuenta inesperada');
        }
      }),
    );
  }
}

function readAccount(response: HttpResponse<unknown>, status: number): AuthUserResponse {
  const body = response.body;
  if (response.status !== status || !body || typeof body !== 'object') {
    throw new Error('Respuesta de cuenta inesperada');
  }
  const fields: Partial<Record<keyof AuthUserResponse, unknown>> = body;
  const { id, name, email, timeZone, emailVerified } = fields;
  if (
    typeof id !== 'string' || typeof name !== 'string' || typeof email !== 'string' ||
    typeof timeZone !== 'string' || typeof emailVerified !== 'boolean'
  ) {
    throw new Error('Respuesta de cuenta inesperada');
  }
  return { id, name, email, timeZone, emailVerified };
}
