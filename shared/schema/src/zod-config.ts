import { z } from 'zod';

let configurado = false;

export function configurarZodPortugues(): void {
  if (configurado) {
    return;
  }

  z.config(z.locales.pt());
  configurado = true;
}

configurarZodPortugues();
