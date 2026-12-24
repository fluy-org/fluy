import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type {
  AcaoAgendamento,
  AgendamentoDetalheResponseDto,
  AvaliacaoHorarioAgendamentoResponseDto,
  CancelarAgendamentoDto,
  ConcluirAgendamentoDto,
  HorariosLivresResponseDto,
  RemarcarAgendamentoDto,
} from '@fluy/schema';
import {
  ActionSheetController,
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonLabel,
  IonModal,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { ellipsisHorizontal, logoWhatsapp } from 'ionicons/icons';
import { ApiError } from '@app/core/errors/api-error';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { ToastService } from '@app/shared/services/toast.service';
import { formatarValor } from '@app/shared/utils/formatacao';
import {
  extrairMesDaData,
  gerarGradeDoMes,
} from '@app/shared/utils/calendario';
import {
  extrairDataCivil,
  formatarDataHoraCurta,
  formatarDiaMesCivil,
} from '@app/shared/utils/data-civil';
import { ROTULO_METODO_PAGAMENTO_MANUAL } from '@app/shared/utils/pagamento';
import { DetalheAgendamentoComponent } from '@app/features/salao/agenda/components/detalhe-agendamento/detalhe-agendamento.component';
import { ConfirmacaoFaltaComponent } from '@app/features/salao/agenda/components/confirmacao-falta/confirmacao-falta.component';
import { FormularioCancelamentoComponent } from '@app/features/salao/agenda/components/formulario-cancelamento/formulario-cancelamento.component';
import { FormularioConclusaoComponent } from '@app/features/salao/agenda/components/formulario-conclusao/formulario-conclusao.component';
import { FormularioRemarcacaoComponent } from '@app/features/salao/agenda/components/formulario-remarcacao/formulario-remarcacao.component';
import { AgendaService } from '@app/features/salao/agenda/services/agenda.service';
import { SecaoLembretesComponent } from '@app/features/salao/lembretes/components/secao-lembretes/secao-lembretes.component';
import { SecaoNotasComponent } from '@app/features/salao/notas/components/secao-notas/secao-notas.component';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { LembretesService } from '@app/features/salao/lembretes/services/lembretes.service';
import { SecaoAnexosComponent } from '@app/features/salao/anexos/components/secao-anexos/secao-anexos.component';
import { SecaoReferenciasComponent } from '@app/features/salao/anexos/components/secao-referencias/secao-referencias.component';
import {
  ACOES_DO_ATENDIMENTO,
  ACOES_SEM_ATENDIMENTO,
  ESTILO_ACAO_AGENDAMENTO,
} from '@app/features/salao/agenda/agenda-data';

import { gerarUrlAvisoAlteracao } from '@app/features/salao/agenda/agenda-utils';
import type {
  AlteracaoParaAvisar,
  EstadoPaginaDetalhe,
} from '@app/features/salao/agenda/contracts';

@Component({
  selector: 'app-agendamento-detalhe',
  templateUrl: './agendamento-detalhe.page.html',
  styleUrls: ['./agendamento-detalhe.page.scss'],
  standalone: true,
  imports: [
    ConfirmacaoFaltaComponent,
    DetalheAgendamentoComponent,
    FormularioCancelamentoComponent,
    FormularioConclusaoComponent,
    FormularioRemarcacaoComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonLabel,
    IonModal,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonText,
    IonToolbar,
    SecaoLembretesComponent,
    SecaoNotasComponent,
    SecaoAnexosComponent,
    SecaoReferenciasComponent,
  ],
})
export class AgendamentoDetalhePage implements OnInit {
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly agendaService = inject(AgendaService);
  private readonly configuracaoService = inject(ConfiguracaoService);
  private readonly lembretesService = inject(LembretesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  private primeiraEntrada = true;

  readonly agendamento = this.agendaService.agendamento;
  readonly conteudo = viewChild(IonContent);
  readonly secaoAnexos = viewChild(SecaoAnexosComponent);
  readonly abaAtiva = signal<'fotos' | 'notas'>('fotos');
  readonly quantidadeReferencias = signal(0);
  readonly totalFotos = computed(
    () =>
      this.quantidadeReferencias() +
      (this.agendamento()?.quantidade_anexos ?? 0),
  );
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly offline = signal(false);
  // O modal aberto é identificado pela própria ação que o abriu, o mesmo enum
  // que `acionar()` recebe do contrato de `acoes_permitidas`.
  readonly acaoAberta = signal<AcaoAgendamento | null>(null);
  readonly executando = signal(false);
  readonly erroAcao = signal<string | null>(null);
  readonly horariosDaRemarcacao = signal<HorariosLivresResponseDto['horarios']>(
    [],
  );
  readonly carregandoHorarios = signal(false);
  readonly avaliandoRemarcacao = signal(false);
  readonly mesDaRemarcacao = signal(extrairMesDaData(new Date().toISOString()));
  readonly diasDisponiveisRemarcacao = signal<string[]>([]);
  readonly diasBloqueadosRemarcacao = signal<string[]>([]);
  readonly carregandoDiasRemarcacao = signal(false);
  readonly erroDiasRemarcacao = signal<string | null>(null);
  readonly erroHorariosRemarcacao = signal<string | null>(null);
  readonly gradeDaRemarcacao = computed(() => {
    const fusoHorario = this.agendamento()?.fuso_horario;
    const dataMinima = fusoHorario
      ? extrairDataCivil({
          instante: new Date().toISOString(),
          fusoHorario,
        })
      : null;

    return gerarGradeDoMes({
      mes: this.mesDaRemarcacao(),
      diasDisponiveis: this.diasDisponiveisRemarcacao(),
      diasBloqueados: this.diasBloqueadosRemarcacao(),
      modoSalao: true,
      dataMinima,
    });
  });
  readonly avaliacaoDaRemarcacao =
    signal<AvaliacaoHorarioAgendamentoResponseDto | null>(null);
  private requisicaoDiasRemarcacaoId = 0;
  private requisicaoHorariosRemarcacaoId = 0;
  private requisicaoAvaliacaoRemarcacaoId = 0;

  readonly estadoPagina = computed<EstadoPaginaDetalhe>(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    if (this.offline()) {
      return 'offline';
    }

    return this.erro() ? 'erro' : 'detalhe';
  });

  private readonly nomeSalao = signal<string | null>(null);
  private readonly alteracaoRecente = signal<{
    id: string;
    alteracao: AlteracaoParaAvisar;
  } | null>(null);

  readonly avisoParaCliente = computed(() => {
    const agendamento = this.agendamento();
    const recente = this.alteracaoRecente();

    // Correção de atendimento que já passou não interessa à cliente.
    if (
      !agendamento ||
      recente?.id !== agendamento.id ||
      new Date(agendamento.inicio_em).getTime() <= Date.now()
    ) {
      return null;
    }

    const url = gerarUrlAvisoAlteracao({
      agendamento,
      alteracao: recente.alteracao,
      nomeSalao: this.nomeSalao(),
    });

    return url
      ? {
          url,
          titulo:
            recente.alteracao === 'remarcado'
              ? 'Avise a cliente do novo horário'
              : 'Avise a cliente do cancelamento',
        }
      : null;
  });

  readonly temAcoes = computed(
    () => (this.agendamento()?.acoes_permitidas ?? []).length > 0,
  );

  readonly acoesDoAtendimento = computed(() =>
    this.montarAcoes(ACOES_DO_ATENDIMENTO),
  );

  readonly acoesSemAtendimento = computed(() =>
    this.montarAcoes(ACOES_SEM_ATENDIMENTO),
  );

  constructor() {
    addIcons({ ellipsisHorizontal, logoWhatsapp });
  }

  ngOnInit(): void {
    void this.carregar();
  }

  // O agendamento em memória é compartilhado: ao voltar pela pilha, ele pode ser
  // outro, aberto depois deste.
  ionViewWillEnter(): void {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id || this.agendamento()?.id !== id) {
      void this.carregar();
      return;
    }

    // A cliente pode ter cancelado enquanto a tela estava na pilha. Se falhar,
    // o que já está na tela continua.
    void this.agendaService.getEntidade(id).catch(() => {});
  }

  trocarAba(valor: string | number | undefined): void {
    if (valor === 'fotos' || valor === 'notas') {
      this.abaAtiva.set(valor);
    }
  }

  atualizarQuantidadeReferencias(quantidade: number): void {
    this.quantidadeReferencias.set(quantidade);
  }

  async abrirMaisAcoes(): Promise<void> {
    const permitidas = this.agendamento()?.acoes_permitidas ?? [];
    const botoes: Array<{
      text: string;
      role?: 'destructive' | 'cancel';
      handler?: () => void;
    }> = [];

    if (permitidas.includes('remarcar')) {
      botoes.push({
        text: 'Remarcar',
        handler: () => this.acionar('remarcar'),
      });
    }

    if (permitidas.includes('marcar_falta')) {
      botoes.push({
        text: 'Não compareceu',
        handler: () => this.acionar('marcar_falta'),
      });
    }

    if (permitidas.includes('cancelar')) {
      botoes.push({
        text: 'Cancelar agendamento',
        role: 'destructive',
        handler: () => this.acionar('cancelar'),
      });
    }

    botoes.push({ text: 'Fechar', role: 'cancel' });

    const sheet = await this.actionSheetController.create({
      header: 'Mais ações',
      buttons: botoes,
    });

    await sheet.present();
  }

  recarregar(): void {
    void this.carregar();
  }

  acionar(acao: AcaoAgendamento): void {
    if (acao === 'remarcar') {
      const agendamento = this.agendamento();
      const agora = new Date().toISOString();
      // Abre no mês do atendimento; o que já passou não aceita remarcação.
      const referencia =
        agendamento && agendamento.inicio_em > agora
          ? agendamento.inicio_em
          : agora;
      this.mesDaRemarcacao.set(
        extrairMesDaData(
          agendamento
            ? extrairDataCivil({
                instante: referencia,
                fusoHorario: agendamento.fuso_horario,
              })
            : agora,
        ),
      );
      this.erroHorariosRemarcacao.set(null);
      this.dataDaRemarcacao.set('');
      this.horariosDaRemarcacao.set([]);
      this.avaliacaoDaRemarcacao.set(null);
      void this.carregarDiasDaRemarcacao();
    }

    this.erroAcao.set(null);
    this.acaoAberta.set(acao);
  }

  fecharAcao(): void {
    if (this.executando()) {
      return;
    }

    this.acaoAberta.set(null);
  }

  aoFecharAcao(): void {
    // Sincroniza o signal quando o usuário fecha o modal por gesto ou backdrop.
    // Sem isso, um fechamento durante o envio deixaria o signal preenchido e o
    // botão da ação pararia de reabrir o modal.
    this.erroAcao.set(null);
    this.acaoAberta.set(null);
  }

  // A conclusão pode criar o lembrete de manutenção no backend; as listas de
  // lembretes abertas são recarregadas para mostrá-lo, sem que uma falha nisso
  // pareça falha da conclusão.
  confirmarConclusao(dados: ConcluirAgendamentoDto): Promise<void> {
    return this.executarAcao<AgendamentoDetalheResponseDto>({
      operacao: async (id) => {
        const agendamento = await this.agendaService.concluir({ id, dados });

        await this.lembretesService.recarregarListas({
          clienteId: agendamento.cliente.id,
          agendamentoId: id,
        });

        return agendamento;
      },
      mensagemOffline: 'Sem conexão. A conclusão não foi registrada.',
      montarToast: (agendamento) => {
        const desfecho = agendamento.desfecho;
        const pagamentoRegistrado =
          desfecho?.forma_pagamento &&
          desfecho.valor_recebido_conclusao !== null &&
          desfecho.valor_recebido_conclusao > 0;

        const mensagem = pagamentoRegistrado
          ? `Atendimento concluído · ${formatarValor(desfecho.valor_recebido_conclusao!)} em ${ROTULO_METODO_PAGAMENTO_MANUAL[desfecho.forma_pagamento!]} registrado`
          : 'Atendimento concluído';

        const lembreteAutomatico = this.lembretesService
          .listaDoEscopo({
            clienteId: agendamento.cliente.id,
            agendamentoId: agendamento.id,
          })
          .lembretes()
          .find(
            (lembrete) =>
              lembrete.origem === 'automatica' && lembrete.status === 'ativo',
          );

        return {
          mensagem,
          ...(lembreteAutomatico
            ? {
                aposDispensar: () =>
                  this.toastService.info(
                    `Lembrete de retorno criado para ${formatarDiaMesCivil(lembreteAutomatico.data_alvo)}`,
                  ),
              }
            : {}),
        };
      },
    });
  }

  atualizarObservacao({
    id,
    temObservacoes,
  }: {
    id: string;
    temObservacoes: boolean;
  }): void {
    this.agendaService.atualizarObservacao({ id, temObservacoes });
  }

  atualizarQuantidadeAnexos({
    id,
    quantidade,
  }: {
    id: string;
    quantidade: number;
  }): void {
    this.agendaService.atualizarQuantidadeAnexos({ id, quantidade });
    this.secaoAnexos()?.recarregar();
  }

  confirmarFalta(): Promise<void> {
    const valorPago = this.agendamento()?.valor_pago ?? 0;
    const mensagemSucesso =
      valorPago > 0
        ? `Falta registrada · ${formatarValor(valorPago)} de sinal retido`
        : 'Falta registrada.';

    return this.executarAcao({
      operacao: (id) => this.agendaService.marcarFalta(id),
      mensagemOffline: 'Sem conexão. A falta não foi registrada.',
      mensagemSucesso,
    });
  }

  confirmarCancelamento(dados: CancelarAgendamentoDto): Promise<void> {
    return this.executarAcao({
      operacao: (id) => this.agendaService.cancelar({ id, dados }),
      mensagemOffline: 'Sem conexão. O cancelamento não foi registrado.',
      mensagemSucesso: 'Agendamento cancelado.',
      alteracaoParaAvisar: 'cancelado',
    });
  }

  confirmarRemarcacao(dados: RemarcarAgendamentoDto): Promise<void> {
    return this.executarAcao<AgendamentoDetalheResponseDto>({
      operacao: (id) => this.agendaService.remarcar({ id, dados }),
      mensagemOffline: 'Sem conexão. A remarcação não foi registrada.',
      alteracaoParaAvisar: 'remarcado',
      montarToast: (agendamento) => {
        const dataHora = formatarDataHoraCurta({
          instante: agendamento.inicio_em,
          fusoHorario: agendamento.fuso_horario,
        });
        const dataAgenda = extrairDataCivil({
          instante: agendamento.inicio_em,
          fusoHorario: agendamento.fuso_horario,
        });

        return {
          mensagem: `Remarcado para ${dataHora}`,
          acao: {
            texto: 'Ver na agenda',
            aoClicar: () => {
              this.agendaService.solicitarDia(dataAgenda);
              return this.router.navigate(['/painel/agenda'], {
                queryParams: { data: dataAgenda },
              });
            },
          },
        };
      },
    });
  }

  async carregarHorariosDaRemarcacao(data: string): Promise<void> {
    const id = this.agendamento()?.id;
    const requisicaoId = ++this.requisicaoHorariosRemarcacaoId;

    this.dataDaRemarcacao.set(data);
    this.horariosDaRemarcacao.set([]);
    this.avaliacaoDaRemarcacao.set(null);

    if (!id || !data) {
      this.carregandoHorarios.set(false);
      return;
    }

    this.carregandoHorarios.set(true);
    this.erroHorariosRemarcacao.set(null);
    this.erroAcao.set(null);

    try {
      const resposta = await this.agendaService.getHorariosLivresParaRemarcacao(
        { id, dados: { data } },
      );

      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        this.horariosDaRemarcacao.set(resposta.horarios);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        if (!(error instanceof ApiError)) {
          throw error;
        }

        this.erroHorariosRemarcacao.set(error.message);
      }
    } finally {
      if (requisicaoId === this.requisicaoHorariosRemarcacaoId) {
        this.carregandoHorarios.set(false);
      }
    }
  }

  mudarMesDaRemarcacao(mes: string): void {
    this.mesDaRemarcacao.set(mes);
    void this.carregarDiasDaRemarcacao();
  }

  async carregarDiasDaRemarcacao(): Promise<void> {
    const id = this.agendamento()?.id;
    const mes = this.mesDaRemarcacao();
    const requisicaoId = ++this.requisicaoDiasRemarcacaoId;

    if (!id) {
      this.carregandoDiasRemarcacao.set(false);
      return;
    }

    this.carregandoDiasRemarcacao.set(true);
    this.erroDiasRemarcacao.set(null);

    try {
      const resposta = await this.agendaService.getDiasDisponiveisParaRemarcacao({
        id,
        dados: { mes },
      });

      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        this.diasDisponiveisRemarcacao.set(resposta.dias);
        this.diasBloqueadosRemarcacao.set(resposta.dias_bloqueados ?? []);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        if (!(error instanceof ApiError)) {
          throw error;
        }

        this.erroDiasRemarcacao.set(error.message);
      }
    } finally {
      if (requisicaoId === this.requisicaoDiasRemarcacaoId) {
        this.carregandoDiasRemarcacao.set(false);
      }
    }
  }

  async avaliarHorarioDaRemarcacao(horaInicio: string): Promise<void> {
    const id = this.agendamento()?.id;
    const data = this.dataDaRemarcacao();
    const requisicaoId = ++this.requisicaoAvaliacaoRemarcacaoId;

    this.avaliacaoDaRemarcacao.set(null);

    if (!id || !data || !horaInicio) {
      this.avaliandoRemarcacao.set(false);
      return;
    }

    this.erroAcao.set(null);
    this.avaliandoRemarcacao.set(true);

    try {
      const avaliacao = await this.agendaService.avaliarHorarioParaRemarcacao({
        id,
        dados: {
          data,
          hora_inicio: horaInicio,
        },
      });
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.avaliacaoDaRemarcacao.set(avaliacao);
      }
    } catch (error) {
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.tratarErroDaAcao({
          error,
          mensagemOffline: 'Sem conexão. O horário não foi avaliado.',
        });
      }
    } finally {
      if (requisicaoId === this.requisicaoAvaliacaoRemarcacaoId) {
        this.avaliandoRemarcacao.set(false);
      }
    }
  }

  private readonly dataDaRemarcacao = signal('');

  private async executarAcao<T = unknown>({
    operacao,
    mensagemOffline,
    mensagemSucesso,
    montarToast,
    alteracaoParaAvisar,
  }: {
    operacao: (id: string) => Promise<T>;
    mensagemOffline: string;
    mensagemSucesso?: string;
    montarToast?: (resultado: T) => Parameters<ToastService['sucesso']>[0];
    alteracaoParaAvisar?: AlteracaoParaAvisar;
  }): Promise<void> {
    const id = this.agendamento()?.id;

    if (!id) {
      return;
    }

    this.executando.set(true);
    this.erroAcao.set(null);

    try {
      const resultado = await operacao(id);
      this.acaoAberta.set(null);
      if (alteracaoParaAvisar) {
        this.alteracaoRecente.set({ id, alteracao: alteracaoParaAvisar });
        void this.carregarNomeSalao();
      }
      await this.conteudo()?.scrollToTop(300);
      const toast = montarToast
        ? montarToast(resultado)
        : (mensagemSucesso ?? 'Ação concluída');
      await this.toastService.sucesso(toast);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        void this.atualizarAposConflito(id);
      }
      this.tratarErroDaAcao({ error, mensagemOffline });
    } finally {
      this.executando.set(false);
    }
  }

  // O conflito indica que a cliente mudou o agendamento com esta tela aberta:
  // sem recarregar, ela seguiria mostrando "Agendado" e as mesmas ações.
  private async atualizarAposConflito(id: string): Promise<void> {
    try {
      const agendamento = await this.agendaService.getEntidade(id);

      if (agendamento.estado !== 'agendado') {
        this.alteracaoRecente.set(null);
      }
    } catch {
      // A mensagem do conflito já está na tela.
    }
  }

  private async carregarNomeSalao(): Promise<void> {
    if (this.nomeSalao()) {
      return;
    }

    try {
      const salao = await this.configuracaoService.getSalaoAtual();
      this.nomeSalao.set(salao.nome);
    } catch {
      // Sem o nome, a mensagem segue com uma apresentação genérica.
    }
  }

  private tratarErroDaAcao({
    error,
    mensagemOffline,
  }: {
    error: unknown;
    mensagemOffline: string;
  }): void {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    // Status 0 é falha de rede: o painel bloqueia a operação em vez de
    // bufferizar, então a mensagem diz que nada foi gravado.
    this.erroAcao.set(error.status === 0 ? mensagemOffline : error.message);
  }

  private montarAcoes(ordemDeExibicao: AcaoAgendamento[]) {
    const permitidas = this.agendamento()?.acoes_permitidas ?? [];

    return ordemDeExibicao
      .filter((acao) => permitidas.includes(acao))
      .map((acao) => ({ acao, ...ESTILO_ACAO_AGENDAMENTO[acao] }));
  }

  async carregar(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);
    this.offline.set(false);

    try {
      await this.agendaService.getEntidade(id);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      // Status 0 é falha de rede: o painel bloqueia a operação em vez de
      // bufferizar, então a tela pede nova tentativa.
      if (error.status === 0) {
        this.offline.set(true);
      } else {
        this.erro.set(error.message);
      }
    } finally {
      this.carregando.set(false);
    }
  }
}
