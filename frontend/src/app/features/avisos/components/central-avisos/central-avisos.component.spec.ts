import { TestBed } from '@angular/core/testing';
import { AvisosService } from '@app/features/avisos/services/avisos.service';
import { CalendarioAgendamentoService } from '@app/features/avisos/services/calendario-agendamento.service';
import {
  CentralAvisosComponent,
  type EscopoCentralAvisos,
} from './central-avisos.component';

describe('CentralAvisosComponent - receber no celular', () => {
  function abrir(escopo: EscopoCentralAvisos) {
    const lista = { itens: [], proximo_cursor: null, fuso_horario: 'UTC' };
    TestBed.configureTestingModule({
      imports: [CentralAvisosComponent],
      providers: [
        {
          provide: AvisosService,
          useValue: {
            listarSalao: () => Promise.resolve(lista),
            listarCliente: () => Promise.resolve(lista),
          },
        },
        { provide: CalendarioAgendamentoService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(CentralAvisosComponent);
    fixture.componentRef.setInput('escopo', escopo);
    fixture.componentRef.setInput('subdominio', 'studio');
    fixture.componentRef.setInput('credencial', 'credencial');
    fixture.detectChanges();
    fixture.componentInstance.abrir();
    fixture.detectChanges();

    return {
      fixture,
      atalho: fixture.nativeElement.querySelector(
        '.receber-celular',
      ) as HTMLButtonElement | null,
    };
  }

  it('leva o salao para a tela de notificacoes e fecha a central', () => {
    const { fixture, atalho } = abrir('salao');
    const configurar = jasmine.createSpy('configurar');
    fixture.componentInstance.configurarCelular.subscribe(configurar);

    atalho?.click();

    expect(configurar).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.aberto()).toBeFalse();
  });

  it('nao aparece para a cliente', () => {
    expect(abrir('cliente').atalho).toBeNull();
  });
});
