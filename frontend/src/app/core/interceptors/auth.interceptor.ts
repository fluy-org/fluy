import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import {
  catchError,
  from,
  identity,
  switchMap,
  throwError,
  timeout,
} from 'rxjs';
import { AuthService } from '../services/auth/auth.service';

// Sem internet, o Clerk insiste por uns 15 segundos antes de desistir.
const ESPERA_TOKEN_OFFLINE_MS = 2_000;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  return from(authService.getToken()).pipe(
    navigator.onLine ? identity : timeout(ESPERA_TOKEN_OFFLINE_MS),
    // Sem internet, a renovação do token falha antes de a requisição sair. Para
    // as telas é a mesma falha de rede, com a mesma mensagem.
    catchError(() =>
      throwError(() => new HttpErrorResponse({ status: 0, url: req.url })),
    ),
    switchMap((token) => next(token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req,
    )),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        authService.handleUnauthorized();
      }

      return throwError(() => error);
    }),
  );
};
