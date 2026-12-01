import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IonInput, IonNote, IonText } from '@ionic/angular/standalone';

const MAXIMO_DIGITOS = 10;

@Component({
  selector: 'app-campo-moeda',
  templateUrl: './campo-moeda.component.html',
  styleUrls: ['./campo-moeda.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonInput, IonNote, IonText],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CampoMoedaComponent),
      multi: true,
    },
  ],
})
export class CampoMoedaComponent implements ControlValueAccessor {
  readonly label = input<string>('');
  readonly placeholder = input<string>('0,00');
  readonly prefixo = input<string>('R$');
  readonly erro = input<string | null>(null);
  readonly textoApoio = input<string | null>(null);

  readonly valorVisual = signal('');
  readonly desabilitado = signal(false);

  private onChange: (valor: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(valor: number | null | undefined): void {
    if (valor === null || valor === undefined || Number.isNaN(valor)) {
      this.valorVisual.set('');
      return;
    }

    this.valorVisual.set(this.formatarNumero(valor));
  }

  registerOnChange(fn: (valor: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.desabilitado.set(isDisabled);
  }

  aoDigitar(event: CustomEvent<{ value?: string | null }>): void {
    const valorBruto = event.detail.value ?? '';
    const digitos = valorBruto.replace(/\D/g, '').slice(0, MAXIMO_DIGITOS);
    const apagandoZero =
      valorBruto.length < this.valorVisual().length && Number(digitos) === 0;

    if (!digitos || apagandoZero) {
      this.valorVisual.set('');
      if (valorBruto !== '' && event.target) {
        (event.target as HTMLIonInputElement).value = '';
      }
      this.onChange(null);
      return;
    }

    const numero = Number(digitos) / 100;
    const formatado = this.formatarNumero(numero);

    this.valorVisual.set(formatado);
    if (valorBruto !== formatado && event.target) {
      (event.target as HTMLIonInputElement).value = formatado;
    }
    this.onChange(numero);
  }

  aoSair(): void {
    this.onTouched();
  }

  private formatarNumero(valor: number): string {
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(valor);
  }
}
