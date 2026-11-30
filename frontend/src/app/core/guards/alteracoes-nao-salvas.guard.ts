import type { CanDeactivateFn } from '@angular/router';

export interface PodeDesativarPagina {
  podeSair: () => boolean | Promise<boolean>;
}

export const alteracoesNaoSalvasGuard: CanDeactivateFn<
  PodeDesativarPagina
> = (component) => {
  if (!component || typeof component.podeSair !== 'function') {
    return true;
  }

  return component.podeSair();
};
