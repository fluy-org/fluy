import { inject, Injectable } from '@angular/core';
import { ToastService } from '@app/shared/services/toast.service';
import {
  encontrarPrimeiroCampoInvalido,
  rolarEFocarCampo,
} from '@app/shared/utils/campo-invalido';

@Injectable({ providedIn: 'root' })
export class FeedbackFormularioService {
  private readonly toastService = inject(ToastService);

  avisarCamposInvalidos({
    container,
    mensagem = 'Revise os campos destacados.',
  }: {
    container: HTMLElement;
    mensagem?: string;
  }): void {
    void this.toastService.erro(mensagem).catch(() => {});

    // O estado de erro só chega ao DOM depois da detecção de mudanças que
    // sucede o envio.
    setTimeout(() => {
      const campo = encontrarPrimeiroCampoInvalido(container);
      if (campo) {
        rolarEFocarCampo(campo);
      }
    });
  }
}
