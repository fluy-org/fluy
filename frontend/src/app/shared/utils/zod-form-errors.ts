import { type FormGroup } from '@angular/forms';
import { validationError } from './validation-error';

export interface IssueZod {
  path: ReadonlyArray<PropertyKey>;
  message: string;
}

export function aplicarErrosZodNoFormulario({
  formulario,
  issues,
  container,
}: {
  formulario: FormGroup;
  issues: ReadonlyArray<IssueZod>;
  container?: HTMLElement | null;
}): string | null {
  let primeiroCampoInvalido: string | null = null;

  for (const issue of issues) {
    const nomeCampo = issue.path[0] !== undefined ? String(issue.path[0]) : '';
    if (!nomeCampo) continue;

    const controle = formulario.get(nomeCampo);
    if (!controle) continue;

    if (!primeiroCampoInvalido) {
      primeiroCampoInvalido = nomeCampo;
    }

    if (!controle.errors?.['validation']) {
      controle.setErrors({
        ...(controle.errors ?? {}),
        ...validationError(issue.message),
      });
    }
    controle.markAsTouched();
  }

  if (primeiroCampoInvalido && container) {
    const seletor = `[formControlName="${primeiroCampoInvalido}"], [data-campo="${primeiroCampoInvalido}"]`;
    const elemento = container.querySelector<HTMLElement>(seletor);
    elemento?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return issues[0]?.message ?? null;
}
