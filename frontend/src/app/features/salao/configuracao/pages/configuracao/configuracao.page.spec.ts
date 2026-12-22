import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type {
  ConfiguracaoSalaoResponseDto,
  PagamentosSalaoResponseDto,
  SalaoResponseDto,
} from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';
import { CepService } from '@app/shared/services/cep.service';
import { ToastService } from '@app/shared/services/toast.service';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { ConfiguracaoPage } from './configuracao.page';

@Component({ template: '' })
class PaginaVaziaComponent {}

describe('ConfiguracaoPage', () => {
  const configuracao: ConfiguracaoSalaoResponseDto = {
    granularidade_min: 30,
    prazo_reserva_min: 15,
    tolerancia_atraso_min: 15,
    antecedencia_min_horas: 2,
    antecedencia_max_dias: 60,
    mensagem_confirmacao: null,
    politica_atraso: null,
  };
  const salao: SalaoResponseDto = {
    id: '00000000-0000-4000-8000-000000000001',
    nome: 'Salão da Ana',
    subdominio: 'salao-da-ana',
    contato_whatsapp: '+5511999999999',
    endereco: 'Rua das Flores, 1 · Centro · São Paulo/SP',
    cep: '01001000',
    logradouro: 'Rua das Flores',
    numero: '1',
    complemento: null,
    bairro: 'Centro',
    cidade: 'São Paulo',
    uf: 'SP',
    fuso_horario: 'America/Sao_Paulo',
    criado_em: '2026-10-22T12:30:00.000Z',
  };
  const pagamentos: PagamentosSalaoResponseDto = {
    receber_pelo_site: true,
    modalidade_cobranca_online: 'sinal',
    pagamento_online_obrigatorio: true,
    forma_pagamento_offline: 'no_salao',
    pagamento_configurado_em: '2026-10-22T12:30:00.000Z',
    provedor_pagamento_ativo: true,
    pix: {
      tipo_chave: 'email',
      chave: 'contato@salao.com',
      nome_recebedor: 'Ana Silva',
      atualizado_em: '2026-10-22T12:30:00.000Z',
    },
  };

  let getEntidade: jasmine.Spy;
  let getSalaoAtual: jasmine.Spy;
  let updateSalaoAtual: jasmine.Spy;
  let getPagamentos: jasmine.Spy;
  let updatePagamentos: jasmine.Spy;
  let buscarPorCep: jasmine.Spy;
  let toastSucesso: jasmine.Spy;

  beforeEach(async () => {
    getEntidade = jasmine.createSpy().and.resolveTo(configuracao);
    getSalaoAtual = jasmine.createSpy().and.resolveTo(salao);
    updateSalaoAtual = jasmine.createSpy().and.resolveTo(salao);
    getPagamentos = jasmine.createSpy().and.resolveTo(pagamentos);
    updatePagamentos = jasmine.createSpy().and.resolveTo(pagamentos);
    buscarPorCep = jasmine
      .createSpy()
      .and.resolveTo({ status: 'nao_encontrado' });
    toastSucesso = jasmine.createSpy().and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [ConfiguracaoPage],
      providers: [
        provideRouter([
          { path: 'painel/configuracao', component: ConfiguracaoPage },
          { path: 'painel/primeiros-passos', component: PaginaVaziaComponent },
        ]),
        {
          provide: ConfiguracaoService,
          useValue: {
            getEntidade,
            getSalaoAtual,
            updateSalaoAtual,
            getPagamentos,
            updateEntidade: jasmine.createSpy().and.resolveTo(configuracao),
            updatePagamentos,
          },
        },
        {
          provide: CepService,
          useValue: {
            buscarPorCep,
          },
        },
        {
          provide: ToastService,
          useValue: {
            sucesso: toastSucesso,
            erro: jasmine.createSpy().and.resolveTo(),
            info: jasmine.createSpy().and.resolveTo(),
          },
        },
      ],
    }).compileComponents();
  });

  it('monta o link publico e preenche os dados do salao', async () => {
    const fixture = TestBed.createComponent(ConfiguracaoPage);
    const component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.linkPublico()).toBe(
      `${window.location.origin}/s/salao-da-ana`,
    );
    expect(component.formularioDadosSalao.controls.nome.value).toBe(
      'Salão da Ana',
    );
    expect(component.erroLinkPublico()).toBeNull();
  });

  it('salva dados do salao sem pedir confirmacao quando link e fuso nao mudam', async () => {
    const fixture = TestBed.createComponent(ConfiguracaoPage);
    const component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();

    component.formularioDadosSalao.controls.nome.setValue('Studio Ana');
    await component.salvarDadosSalao();

    expect(updateSalaoAtual).toHaveBeenCalledWith(
      jasmine.objectContaining({ nome: 'Studio Ana', complemento: null }),
    );
    expect(component.sucessoDadosSalao()).toBe('Dados do salão salvos com sucesso.');
    expect(toastSucesso).toHaveBeenCalledWith('Dados do salão salvos');
  });

  it('mantem o link publico disponivel mesmo quando a consulta das regras falha', async () => {
    getEntidade.and.rejectWith(new ApiError('Falha nas regras', 500, null));
    const fixture = TestBed.createComponent(ConfiguracaoPage);
    const component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.erroCarregamento()).toBe('Falha nas regras');
    expect(component.linkPublico()).toBe(
      `${window.location.origin}/s/salao-da-ana`,
    );
  });

  it('exibe resumo mascarado da chave Pix e normaliza CPF ao salvar', async () => {
    updatePagamentos.and.resolveTo({
      ...pagamentos,
      pix: {
        tipo_chave: 'cpf',
        chave: '52998224725',
        nome_recebedor: 'Ana Silva',
      },
    });

    const fixture = TestBed.createComponent(ConfiguracaoPage);
    const component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.resumoPixCadastrado()).toBe(
      'E-mail co•••@salao.com · Ana Silva',
    );

    component.iniciarEdicaoPix();
    component.formularioRecebimento.controls.tipo_chave.setValue('cpf');
    component.formularioRecebimento.controls.chave.setValue('529.982.247-25');
    await component.salvarRecebimento();

    expect(updatePagamentos).toHaveBeenCalledWith(
      jasmine.objectContaining({
        pix: {
          tipo_chave: 'cpf',
          chave: '52998224725',
          nome_recebedor: 'Ana Silva',
        },
      }),
    );
    expect(component.resumoPixCadastrado()).toBe(
      'CPF •••.982.247-•• · Ana Silva',
    );
    expect(toastSucesso).toHaveBeenCalledWith('Pagamentos salvos');
  });

  it('abre a aba da URL, inclusive em links antigos', async () => {
    const harness = await RouterTestingHarness.create();
    let component = await harness.navigateByUrl(
      '/painel/configuracao?aba=dados',
      ConfiguracaoPage,
    );
    expect(component.abaAtiva()).toBe('dados');

    await component.abrirAba('regras');
    expect(component.abaAtiva()).toBe('regras');
    expect(TestBed.inject(Router).url).toBe('/painel/configuracao?aba=regras');

    component = await harness.navigateByUrl(
      '/painel/configuracao?secao=pagamentos',
      ConfiguracaoPage,
    );
    expect(component.abaAtiva()).toBe('recebimento');
  });

  it('so volta depois de salvar quando veio de outra tela', async () => {
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    let component = await harness.navigateByUrl(
      '/painel/configuracao?aba=dados',
      ConfiguracaoPage,
    );
    await harness.fixture.whenStable();
    await component.salvarDadosSalao();
    expect(router.url).toBe('/painel/configuracao?aba=dados');

    component = await harness.navigateByUrl(
      '/painel/configuracao?aba=dados&retorno=/painel/primeiros-passos',
      ConfiguracaoPage,
    );
    await component.salvarDadosSalao();
    expect(router.url).toBe('/painel/primeiros-passos');
  });

  it('permite sair sem alerta quando nenhum formulario esta sujo', async () => {
    const fixture = TestBed.createComponent(ConfiguracaoPage);
    const component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.temAlteracoesNaoSalvas()).toBeFalse();
    expect(await component.podeSair()).toBeTrue();
  });
});
