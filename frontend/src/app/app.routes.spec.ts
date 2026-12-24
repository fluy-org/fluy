import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';

describe('Rotas do app', () => {
  // Configuração inválida só estoura ao criar o roteador e impede o app de abrir.
  it('formam uma configuração válida', () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    expect(TestBed.inject(Router).config.length).toBe(routes.length);
  });
});
