import { encontrarPrimeiroCampoInvalido } from './campo-invalido';

describe('encontrarPrimeiroCampoInvalido', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => container.remove());

  it('segue a ordem da tela e ignora campo oculto e formulario', () => {
    container.innerHTML = `
      <form class="ng-invalid">
        <div style="display: none"><ion-input class="ng-invalid">a</ion-input></div>
        <ion-input class="ng-valid">b</ion-input>
        <div id="cep" data-invalido="true">c</div>
        <ion-input class="ng-invalid">d</ion-input>
      </form>
    `;

    expect(encontrarPrimeiroCampoInvalido(container)?.id).toBe('cep');
  });

  it('devolve nulo quando nao ha campo invalido', () => {
    container.innerHTML = '<ion-input class="ng-valid">a</ion-input>';

    expect(encontrarPrimeiroCampoInvalido(container)).toBeNull();
  });
});
