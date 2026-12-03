import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton, IonImg, IonSpinner, IonText } from '@ionic/angular/standalone';
import type { AnexoAgendamentoVisual } from '@app/features/salao/anexos/contracts';
import { AnexosAgendamentoService } from '@app/features/salao/anexos/services/anexos-agendamento.service';
import { ModalImagemAmpliadaComponent } from '@app/features/salao/anexos/components/modal-imagem-ampliada/modal-imagem-ampliada.component';

@Component({
  selector: 'app-secao-referencias',
  templateUrl: './secao-referencias.component.html',
  styleUrls: ['./secao-referencias.component.scss'],
  standalone: true,
  imports: [IonButton, IonImg, IonSpinner, IonText, ModalImagemAmpliadaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecaoReferenciasComponent implements OnInit, OnDestroy {
  private readonly anexosService = inject(AnexosAgendamentoService);
  private destruido = false;

  readonly agendamentoId = input.required<string>();
  readonly quantidadeAlterada = output<number>();
  readonly referencias = signal<AnexoAgendamentoVisual[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly imagemAmpliada = signal<{ url: string; titulo: string } | null>(null);

  ngOnInit(): void {
    void this.carregar();
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.revogarUrls();
  }

  recarregar(): void {
    void this.carregar();
  }

  ampliarImagem({ url, indice }: { url: string; indice: number }): void {
    this.imagemAmpliada.set({
      url,
      titulo: `Imagem de referência ${indice + 1}`,
    });
  }

  fecharImagem(): void {
    this.imagemAmpliada.set(null);
  }

  private async carregar(): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);

    try {
      const resposta = await this.anexosService.getReferencias(
        this.agendamentoId(),
      );
      const referencias = await Promise.all(
        resposta.anexos.map(async (anexo) => {
          const conteudo = await this.anexosService.getConteudoReferencia({
            agendamentoId: this.agendamentoId(),
            id: anexo.id,
          });

          return { ...anexo, url: URL.createObjectURL(conteudo) };
        }),
      );

      if (this.destruido) {
        referencias.forEach(({ url }) => URL.revokeObjectURL(url));
        return;
      }

      this.revogarUrls();
      this.referencias.set(referencias);
      this.quantidadeAlterada.emit(referencias.length);
    } catch {
      this.erro.set('Não foi possível carregar as imagens de referência.');
    } finally {
      this.carregando.set(false);
    }
  }

  private revogarUrls(): void {
    this.referencias().forEach(({ url }) => URL.revokeObjectURL(url));
    this.referencias.set([]);
  }
}
