import { type FormGroup } from '@angular/forms';
import { validationError } from './validation-error';

export interface IssueZod {
  path: ReadonlyArray<PropertyKey>;
  message: string;
}

export function aplicarErrosZodNoFormulario({
  formulario,
  issues,
}: {
  formulario: FormGroup;
  issues: ReadonlyArray<IssueZod>;
}): string | null {
  for (const issue of issues) {
    const nomeCampo = issue.path[0] !== undefined ? String(issue.path[0]) : '';
    if (!nomeCampo) continue;

    const controle = formulario.get(nomeCampo);
    if (!controle) continue;

    if (!controle.errors?.['validation']) {
      controle.setErrors({
        ...(controle.errors ?? {}),
        ...validationError(issue.message),
      });
    }
    controle.markAsTouched();
  }

  return issues[0]?.message ?? null;
}
