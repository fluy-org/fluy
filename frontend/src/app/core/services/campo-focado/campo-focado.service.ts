import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, fromEvent } from 'rxjs';

// Espera o teclado terminar de abrir e o Ionic fazer a própria rolagem.
const ESPERA_TECLADO_MS = 350;

@Injectable({ providedIn: 'root' })
export class CampoFocadoService {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  // O Ionic calcula a rolagem antes de a tela encolher e não considera as
  // barras fixas, então o campo em edição pode acabar escondido atrás delas.
  manterVisivel(): void {
    const janela = this.document.defaultView;
    if (!janela) return;

    fromEvent(janela, 'resize')
      .pipe(
        debounceTime(ESPERA_TECLADO_MS),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.revelarCampo());
  }

  private revelarCampo(): void {
    const campo = this.document.activeElement;
    if (!campo?.matches('input, textarea')) return;

    const conteudo = campo.closest('ion-content');
    if (!conteudo) return;

    const areaVisivel = conteudo.getBoundingClientRect();
    const areaCampo = campo.getBoundingClientRect();

    if (
      areaCampo.top < areaVisivel.top ||
      areaCampo.bottom > areaVisivel.bottom
    ) {
      campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}
