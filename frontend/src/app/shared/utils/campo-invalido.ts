const ELEMENTOS_CAMPO = [
  'ion-input',
  'ion-textarea',
  'ion-select',
  'ion-checkbox',
  'app-campo-whatsapp',
  'app-campo-moeda',
];

// `data-invalido` cobre campos que não usam a diretiva de formulário e, por
// isso, não recebem a classe `ng-invalid` do Angular.
const SELETOR_CAMPO_INVALIDO = [
  '[data-invalido="true"]',
  '.campo-invalido',
  ...ELEMENTOS_CAMPO.map((elemento) => `${elemento}.ng-invalid`),
].join(', ');

const ESPERA_ROLAGEM_MS = 350;

type ElementoFocavel = HTMLElement & { setFocus?: () => Promise<void> };

export function encontrarPrimeiroCampoInvalido(
  container: HTMLElement,
): HTMLElement | null {
  const candidatos = Array.from(
    container.querySelectorAll<HTMLElement>(SELETOR_CAMPO_INVALIDO),
  );

  return (
    candidatos.find((campo) => campo.getClientRects().length > 0) ?? null
  );
}

export function rolarEFocarCampo(campo: HTMLElement): void {
  campo.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // Focar durante a rolagem suave interrompe a animação e deixa o campo
  // encoberto pelo teclado.
  setTimeout(() => void focarCampo(campo), ESPERA_ROLAGEM_MS);
}

async function focarCampo(campo: HTMLElement): Promise<void> {
  const seletorFocavel = 'ion-input, ion-textarea, ion-select, ion-checkbox';
  const alvo: ElementoFocavel = campo.matches(seletorFocavel)
    ? campo
    : (campo.querySelector<HTMLElement>(`${seletorFocavel}, button`) ?? campo);

  if (alvo.setFocus) {
    await alvo.setFocus();
    return;
  }

  const interno = alvo.shadowRoot?.querySelector<HTMLElement>('button, input');
  (interno ?? alvo).focus({ preventScroll: true });
}
