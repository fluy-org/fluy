import { inject, Injectable } from '@angular/core';
import { ToastService } from '@app/shared/services/toast.service';

@Injectable({ providedIn: 'root' })
export class CompartilhamentoService {
  private readonly toastService = inject(ToastService);

  async compartilharSalao(subdominio: string): Promise<void> {
    const url = new URL(
      `/s/${encodeURIComponent(subdominio)}`,
      window.location.origin,
    ).toString();

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Agendamento online',
          text: 'Agende seu horário comigo no salão:',
          url,
        });
        return;
      } catch (error: unknown) {
        if ((error as Error)?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      void this.toastService
        .sucesso('Link copiado. Agora é só enviar às suas clientes.')
        .catch(() => {});
    } catch {
      const texto = encodeURIComponent(
        `Agende seu horário comigo no salão: ${url}`,
      );
      window.open(
        `https://wa.me/?text=${texto}`,
        '_blank',
        'noopener,noreferrer',
      );
    }
  }
}
