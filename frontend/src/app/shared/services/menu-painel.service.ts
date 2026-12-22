import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class MenuPainelService {
  private readonly _aberto = signal(false);

  readonly aberto = this._aberto.asReadonly();

  abrir(): void {
    this._aberto.set(true);
  }

  fechar(): void {
    this._aberto.set(false);
  }
}
