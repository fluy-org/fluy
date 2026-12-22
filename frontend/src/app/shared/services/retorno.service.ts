import { inject, Injectable, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';
import { PARAMETRO_RETORNO, validarRetorno } from '@app/shared/utils/retorno';

@Injectable({ providedIn: 'root' })
export class RetornoService {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  // Lê da URL atual, e não do snapshot da rota: as telas ficam vivas na pilha
  // do Ionic e podem ser reabertas por outra origem.
  obterDestino(): string | null {
    return validarRetorno(
      this.router.parseUrl(this.router.url).queryParamMap.get(
        PARAMETRO_RETORNO,
      ),
    );
  }

  async voltarParaOrigem(): Promise<boolean> {
    const destino = this.obterDestino();

    if (!destino) {
      return false;
    }

    return this.injector.get(NavController).navigateBack(destino);
  }
}
