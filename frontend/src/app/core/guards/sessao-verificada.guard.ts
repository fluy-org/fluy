import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';

export function ehRotaDaCliente(caminho: string): boolean {
  return /^\/(s\/|cliente\/?$|retorno-pagamento)/.test(caminho);
}

// Quem entra pela página da cliente pode chegar ao painel antes de a sessão ser
// verificada; sem a espera, uma conta logada cairia no login.
export const sessaoVerificadaGuard: CanMatchFn = async () => {
  await inject(AuthService).initialize();
  return true;
};
