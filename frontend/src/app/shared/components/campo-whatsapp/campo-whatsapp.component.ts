import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { normalizarWhatsappInternacional } from '@fluy/schema';
import { IonInput, IonNote, IonText } from '@ionic/angular/standalone';

@Component({
  selector: 'app-campo-whatsapp',
  templateUrl: './campo-whatsapp.component.html',
  styleUrls: ['./campo-whatsapp.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonInput, IonNote, IonText],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CampoWhatsappComponent),
      multi: true,
    },
  ],
})
export class CampoWhatsappComponent implements ControlValueAccessor {
  readonly label = input<string>('WhatsApp');
  readonly exibirLabel = input<boolean>(true);
  readonly placeholder = input<string>('(11) 99999-9999');
  readonly textoApoio = input<string>('Com DDD. Ex.: (11) 98765-4321');

  readonly valorVisual = signal('');
  readonly desabilitado = signal(false);

  private onChange: (valor: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(valor: string | null | undefined): void {
    const texto = (valor ?? '').trim();
    if (this.ehPrefixoEstrangeiro(texto)) {
      this.valorVisual.set(texto);
      return;
    }

    const digitos = this.extrairDigitosNacionais(texto);
    this.valorVisual.set(this.formatarMascaraNacional(digitos));
  }

  registerOnChange(fn: (valor: string) => void): void {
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
    const texto = valorBruto.trim();

    if (this.ehPrefixoEstrangeiro(texto)) {
      const digitos = texto.replace(/\D/g, '');
      const internacional = digitos ? `+${digitos}` : '+';
      this.valorVisual.set(internacional);
      if (valorBruto !== internacional && event.target) {
        (event.target as HTMLIonInputElement).value = internacional;
      }
      this.onChange(internacional);
      return;
    }

    const digitos = this.extrairDigitosNacionais(valorBruto);
    const formatado = this.formatarMascaraNacional(digitos);

    this.valorVisual.set(formatado);
    if (valorBruto !== formatado && event.target) {
      (event.target as HTMLIonInputElement).value = formatado;
    }
    this.onChange(this.normalizarParaFormulario(digitos));
  }

  aoSair(): void {
    const texto = this.valorVisual().trim();
    if (this.ehPrefixoEstrangeiro(texto)) {
      const digitos = texto.replace(/\D/g, '');
      const internacional = digitos ? `+${digitos}` : '+';
      this.valorVisual.set(internacional);
      this.onChange(internacional);
      this.onTouched();
      return;
    }

    const digitos = this.extrairDigitosNacionais(texto);
    this.valorVisual.set(this.formatarMascaraNacional(digitos));
    this.onChange(this.normalizarParaFormulario(digitos));
    this.onTouched();
  }

  private ehPrefixoEstrangeiro(texto: string): boolean {
    return texto.startsWith('+') && !texto.startsWith('+55');
  }

  private extrairDigitosNacionais(valor: string): string {
    const texto = valor.trim();
    const digitos = texto.replace(/\D/g, '');

    if (!digitos) {
      return '';
    }

    if (texto.startsWith('+55')) {
      return digitos.slice(2, 13);
    }

    if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
      return digitos.slice(2, 13);
    }

    if ((digitos.length === 11 || digitos.length === 12) && digitos.startsWith('0')) {
      return digitos.slice(1, 12);
    }

    return digitos.slice(0, 11);
  }

  private formatarMascaraNacional(digitos: string): string {
    if (!digitos) {
      return '';
    }

    if (digitos.length <= 2) {
      return `(${digitos}`;
    }

    const ddd = digitos.slice(0, 2);
    const numero = digitos.slice(2);
    const tamanhoPrefixo = numero.length > 8 ? 5 : 4;
    const prefixo = numero.slice(0, tamanhoPrefixo);
    const sufixo = numero.slice(tamanhoPrefixo);

    return `(${ddd}) ${prefixo}${sufixo ? `-${sufixo}` : ''}`;
  }

  private normalizarParaFormulario(digitos: string): string {
    if (!digitos) {
      return '';
    }

    return normalizarWhatsappInternacional(digitos);
  }
}
