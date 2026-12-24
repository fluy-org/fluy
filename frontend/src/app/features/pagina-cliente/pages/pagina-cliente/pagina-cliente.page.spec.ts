import { signal, ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import type { ProcedimentoPublicoResponseDto } from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';
import { CalendarioAgendamentoService } from '@app/features/avisos/services/calendario-agendamento.service';
import { CheckoutService } from '@app/features/pagina-cliente/services/checkout.service';
import { HistoricoEtapasService } from '@app/features/pagina-cliente/services/historico-etapas.service';
import { PaginaClienteService } from '@app/features/pagina-cliente/services/pagina-cliente.service';
import { PaginaClientePage } from './pagina-cliente.page';

describe('Calendário público: respostas concorrentes', () => {
  let pagina: PaginaClientePage;
  let listarDias: jasmine.Spy;
  let listarHorarios: jasmine.Spy;
  let criarAgendamento: jasmine.Spy;
  const procedimento = {
    id: 'procedimento-a',
  } as ProcedimentoPublicoResponseDto;

  beforeEach(() => {
    listarDias = jasmine.createSpy();
    listarHorarios = jasmine.createSpy();
    criarAgendamento = jasmine.createSpy();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['subdominio', 'salao']]) } },
        },
        { provide: CheckoutService, useValue: {} },
        HistoricoEtapasService,
        {
          provide: ElementRef,
          useValue: new ElementRef(document.createElement('div')),
        },
        { provide: CalendarioAgendamentoService, useValue: {} },
        {
          provide: PaginaClienteService,
          useValue: {
            salao: signal(null),
            procedimentos: signal([]),
            agendamentos: signal([]),
            fusoHorarioAgendamentos: signal(null),
            proximoCursorAgendamentos: signal(null),
            obterCredencial: () => 'credencial',
            criarAgendamento,
            listarDiasDisponiveis: listarDias,
            listarHorariosLivres: listarHorarios,
          },
        },
      ],
    });
    pagina = TestBed.runInInjectionContext(() => new PaginaClientePage());
    pagina.subdominio.set('salao');
    pagina.selecionarProcedimento(procedimento);
    pagina.mesDoCalendario.set('2030-01');
  });

  it('descarta resposta de mês anterior sem remover o carregamento do mês atual', async () => {
    let resolverAnterior!: (valor: { dias: string[] }) => void;
    let resolverAtual!: (valor: { dias: string[] }) => void;
    listarDias.and.returnValues(
      new Promise((resolve) => {
        resolverAnterior = resolve;
      }),
      new Promise((resolve) => {
        resolverAtual = resolve;
      }),
    );
    const primeira = pagina.carregarDiasDisponiveis();
    pagina.mesDoCalendario.set('2030-02');
    const segunda = pagina.carregarDiasDisponiveis();
    resolverAnterior({ dias: ['2030-01-01'] });
    await primeira;
    expect(pagina.diasDisponiveis()).toBeNull();
    expect(pagina.carregandoDias()).toBeTrue();
    listarHorarios.and.resolveTo({ horarios: [{ hora_inicio: '09:00' }] });
    resolverAtual({ dias: ['2030-02-01'] });
    await segunda;
    expect(pagina.diasDisponiveis()).toEqual(['2030-02-01']);
    expect(pagina.dataSelecionada()).toBe('2030-02-01');
  });

  it('ignora resposta após trocar procedimento no mesmo mês', async () => {
    let resolver!: (valor: { dias: string[] }) => void;
    listarDias.and.returnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    const consulta = pagina.carregarDiasDisponiveis();
    pagina.selecionarProcedimento({ ...procedimento, id: 'procedimento-b' });
    resolver({ dias: ['2030-01-01'] });
    await consulta;
    expect(pagina.diasDisponiveis()).toBeNull();
    expect(pagina.dataSelecionada()).toBe('');
    expect(listarHorarios).not.toHaveBeenCalled();
  });

  it('descarta horários de uma data anterior', async () => {
    let resolver!: (valor: { horarios: { hora_inicio: string }[] }) => void;
    listarHorarios.and.returnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    const primeira = pagina.alterarData('2030-01-01');
    listarHorarios.and.resolveTo({ horarios: [{ hora_inicio: '10:00' }] });
    await pagina.alterarData('2030-01-02');
    resolver({ horarios: [{ hora_inicio: '09:00' }] });
    await primeira;
    expect(pagina.horarios()).toEqual([{ hora_inicio: '10:00' }]);
    expect(pagina.dataSelecionada()).toBe('2030-01-02');
  });

  it('explica que o procedimento saiu do ar em vez de culpar o horário', async () => {
    const mensagem =
      'Este procedimento não está mais disponível. Escolha outro.';
    criarAgendamento.and.rejectWith(
      new ApiError(mensagem, 409, { messages: [mensagem] }),
    );
    pagina.dataSelecionada.set('2030-01-01');
    pagina.selecionarHora('10:00');
    pagina.revisarAgendamento();

    await pagina.confirmarAgendamento({
      referencias: [],
      opcaoPagamento: 'no_salao',
    });

    expect(pagina.erroAgendamento()).toBe(mensagem);
    expect(pagina.revisandoAgendamento()).toBeTrue();
    expect(pagina.erroHorarios()).toBeNull();
  });

  it('voltar do celular desfaz uma etapa e mantém as escolhas', async () => {
    const historico = TestBed.inject(HistoricoEtapasService);
    const voltar = async () => {
      const navegou = new Promise((resolver) =>
        window.addEventListener('popstate', resolver, { once: true }),
      );
      window.history.back();
      await navegou;
      pagina.aoNavegarNoHistorico();
      TestBed.tick();
    };
    pagina.estado.set('pronto');
    pagina.ionViewDidEnter();
    pagina.catalogoAberto.set(true);
    pagina.escolhendoHorario.set(true);
    pagina.dataSelecionada.set('2030-01-01');
    pagina.selecionarHora('10:00');
    pagina.revisarAgendamento();
    TestBed.tick();

    await voltar();
    expect(pagina.revisandoAgendamento()).toBeFalse();
    expect(pagina.escolhendoHorario()).toBeTrue();
    expect(pagina.horaSelecionada()).toBe('10:00');

    await voltar();
    expect(pagina.escolhendoHorario()).toBeFalse();
    expect(pagina.catalogoAberto()).toBeTrue();
    expect(pagina.procedimentoSelecionado()).toEqual(procedimento);

    await voltar();
    expect(pagina.catalogoAberto()).toBeFalse();
    expect(historico.voltarPara()).toEqual({ profundidade: 0 });
  });
});
