import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { addIcons } from 'ionicons';
import { cutOutline, ellipsisVertical, addOutline } from 'ionicons/icons';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiError } from '@app/core/errors/api-error';
import { FormularioProcedimentoComponent } from '@app/features/salao/procedimentos/components/formulario-procedimento/formulario-procedimento.component';
import { ProcedimentosService } from '@app/features/salao/procedimentos/services/procedimentos.service';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { ToastService } from '@app/shared/services/toast.service';
import { formatarDuracao, formatarValor } from '@app/shared/utils/formatacao';
import type {
  CriarProcedimentoDto,
  PagamentosSalaoResponseDto,
  ProcedimentoResponseDto,
} from '@fluy/schema';
import {
  AlertController,
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonIcon,
  IonPopover,
  IonModal,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { RetornoService } from '@app/shared/services/retorno.service';
import { obterUltimoSinal } from '@app/features/salao/procedimentos/procedimentos-utils';

@Component({
  selector: 'app-procedimentos',
  templateUrl: './procedimentos.page.html',
  styleUrls: ['./procedimentos.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NavegacaoPainelComponent,
    HeaderComponent,
    FormularioProcedimentoComponent,
    IonBadge,
    IonButton,
    IonCard,
    IonCardContent,
    EstadoVazioComponent,
    IonContent,
    IonHeader,
    IonIcon,
    IonPopover,
    IonModal,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
  ],
})
export class ProcedimentosPage implements OnInit {
  constructor() {
    addIcons({ cutOutline, ellipsisVertical, addOutline });
  }
  private procedimentosService = inject(ProcedimentosService);
  private configuracaoService = inject(ConfiguracaoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private alertController = inject(AlertController);
  private toastService = inject(ToastService);
  private retornoService = inject(RetornoService);

  readonly formatarDuracao = formatarDuracao;
  readonly formatarValor = formatarValor;

  readonly voltarPara = signal<string | null>(null);
  readonly procedimentos = this.procedimentosService.procedimentos;
  readonly ultimoSinal = computed(() => obterUltimoSinal(this.procedimentos()));
  readonly pagamentosSalao = signal<PagamentosSalaoResponseDto | null>(null);
  readonly salaoCobraValorTotalOnline = computed(() => {
    const config = this.pagamentosSalao();
    return Boolean(
      config?.provedor_pagamento_ativo &&
        config.receber_pelo_site &&
        config.pix &&
        config.modalidade_cobranca_online === 'total',
    );
  });
  // O sinal só é cobrado quando o salão recebe Pix pelo site.
  readonly sinalSemCobranca = computed(() => {
    const config = this.pagamentosSalao();
    return (
      !!config &&
      !(
        config.provedor_pagamento_ativo &&
        config.receber_pelo_site &&
        config.pix
      )
    );
  });
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly formularioAberto = signal(false);
  readonly procedimentoEmEdicao = signal<ProcedimentoResponseDto | null>(null);
  readonly imagemSelecionada = signal<File | null>(null);
  readonly removerImagemAoSalvar = signal(false);
  readonly salvandoFormulario = signal(false);
  readonly erroFormulario = signal<string | null>(null);
  readonly procedimentoAlterandoStatusId = signal<string | null>(null);
  private confirmandoAlteracaoStatus = false;
  private voltarAoSalvar = false;
  readonly erroAcao = signal<string | null>(null);
  readonly termoPesquisa = signal('');
  readonly filtroStatus = signal<'todos' | 'ativos' | 'inativos'>('todos');

  // Mantem a lista original no service e deriva somente o que deve aparecer.
  readonly procedimentosFiltrados = computed(() => {
    const termo = this.normalizarTexto(this.termoPesquisa());
    const status = this.filtroStatus();

    return this.procedimentos().filter((procedimento) => {
      const correspondeAoStatus =
        status === 'todos' ||
        (status === 'ativos' && procedimento.ativo) ||
        (status === 'inativos' && !procedimento.ativo);
      const conteudoPesquisavel = this.normalizarTexto(
        `${procedimento.nome} ${procedimento.descricao ?? ''}`,
      );

      return correspondeAoStatus && conteudoPesquisavel.includes(termo);
    });
  });

  readonly totalProcedimentos = computed(() => {
    const total = this.procedimentosFiltrados().length;
    return total === 1 ? '1 procedimento' : `${total} procedimentos`;
  });

  // Centraliza no TypeScript a decisao de qual estado visual a pagina deve exibir.
  readonly estadoPagina = computed(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    if (this.erro()) {
      return 'erro';
    }

    if (this.procedimentos().length === 0) {
      return 'vazio';
    }

    return this.procedimentosFiltrados().length === 0
      ? 'sem-resultados'
      : 'lista';
  });

  ionViewWillEnter(): void {
    this.voltarPara.set(this.retornoService.obterDestino());

    if (this.route.snapshot.queryParamMap.get('novo') === 'true') {
      this.voltarAoSalvar = true;
      this.abrirFormulario();
      void this.router.navigate([], {
        queryParams: { novo: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  ngOnInit(): void {
    void this.carregar();
  }

  textoSinal(procedimento: ProcedimentoResponseDto): string {
    return procedimento.tipo_sinal === 'percentual'
      ? `Sinal de ${procedimento.valor_sinal}%`
      : `Sinal de ${formatarValor(procedimento.valor_sinal)}`;
  }

  atualizarPesquisa(valor: string | null | undefined): void {
    this.termoPesquisa.set(valor?.trim() ?? '');
  }

  atualizarFiltroStatus(valor: string | null | undefined): void {
    if (valor === 'ativos' || valor === 'inativos') {
      this.filtroStatus.set(valor);
      return;
    }

    this.filtroStatus.set('todos');
  }

  abrirFormulario(procedimento: ProcedimentoResponseDto | null = null): void {
    // Sem procedimento abre em criacao; com procedimento abre preenchido para edicao.
    this.procedimentoEmEdicao.set(procedimento);
    this.imagemSelecionada.set(null);
    this.removerImagemAoSalvar.set(false);
    this.erroFormulario.set(null);
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void {
    if (this.salvandoFormulario()) {
      return;
    }

    this.erroFormulario.set(null);
    this.imagemSelecionada.set(null);
    this.removerImagemAoSalvar.set(false);
    this.procedimentoEmEdicao.set(null);
    this.formularioAberto.set(false);
  }

  aoFecharFormulario(): void {
    this.voltarAoSalvar = false;
    // Sincroniza o signal quando o usuario fecha o modal por gesto ou backdrop.
    this.erroFormulario.set(null);
    this.imagemSelecionada.set(null);
    this.removerImagemAoSalvar.set(false);
    this.procedimentoEmEdicao.set(null);
    this.formularioAberto.set(false);
  }

  definirImagem(arquivo: File | null): void {
    // A page guarda o arquivo porque ela e responsavel por orquestrar o upload.
    this.imagemSelecionada.set(arquivo);

    if (arquivo) {
      this.removerImagemAoSalvar.set(false);
    }
  }

  marcarRemocaoImagem(): void {
    this.imagemSelecionada.set(null);
    this.removerImagemAoSalvar.set(true);
  }

  async confirmarFormulario(dados: CriarProcedimentoDto): Promise<void> {
    if (this.salvandoFormulario()) {
      return;
    }

    this.salvandoFormulario.set(true);
    this.erroFormulario.set(null);

    try {
      // A page orquestra a mutacao; o componente cuida somente do formulario.
      const procedimento = this.procedimentoEmEdicao();
      const imagem = this.imagemSelecionada();
      let dadosComImagem: CriarProcedimentoDto = dados;

      if (imagem) {
        // Primeiro envia o binario; depois vincula o arquivo ao procedimento.
        const arquivo = await this.procedimentosService.enviarImagem(imagem);
        dadosComImagem = {
          ...dados,
          imagem: { arquivo_id: arquivo.arquivo_id },
        };
      }

      if (procedimento) {
        await this.procedimentosService.updateEntidade(
          procedimento.id,
          {
            ...dadosComImagem,
            // Sem a chave, a API entende "não alterar" e o período apagado volta.
            periodo_manutencao_dias:
              dadosComImagem.periodo_manutencao_dias ?? null,
          },
        );
        if (this.removerImagemAoSalvar()) {
          await this.procedimentosService.removerImagem(procedimento.id);
        }
      } else {
        await this.procedimentosService.setEntidade(dadosComImagem);
      }

      this.imagemSelecionada.set(null);
      this.removerImagemAoSalvar.set(false);
      this.formularioAberto.set(false);
      await this.toastService.sucesso('Procedimento salvo');
      if (this.voltarAoSalvar) {
        this.voltarAoSalvar = false;
        await this.retornoService.voltarParaOrigem();
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroFormulario.set(error.message);
    } finally {
      this.salvandoFormulario.set(false);
    }
  }

  async alterarStatus(procedimento: ProcedimentoResponseDto): Promise<void> {
    if (
      this.procedimentoAlterandoStatusId() ||
      this.confirmandoAlteracaoStatus
    ) {
      return;
    }

    if (procedimento.ativo) {
      this.confirmandoAlteracaoStatus = true;
      try {
        const alerta = await this.alertController.create({
          header: 'Desativar procedimento?',
          message: 'Ele deixará de aparecer na sua página de agendamento.',
          buttons: [
            { text: 'Cancelar', role: 'cancel' },
            {
              text: 'Desativar',
              role: 'destructive',
              handler: () => {
                void this.executarAlteracaoStatus(procedimento);
              },
            },
          ],
        });
        await alerta.present();
        await alerta.onDidDismiss();
      } finally {
        this.confirmandoAlteracaoStatus = false;
      }
      return;
    }

    await this.executarAlteracaoStatus(procedimento);
  }

  private async executarAlteracaoStatus(
    procedimento: ProcedimentoResponseDto,
  ): Promise<void> {
    this.procedimentoAlterandoStatusId.set(procedimento.id);
    this.erroAcao.set(null);

    try {
      if (procedimento.ativo) {
        // DELETE representa inativacao no dominio; o registro nao e removido.
        await this.procedimentosService.deleteEntidade(procedimento.id);
        await this.toastService.sucesso(
          'Procedimento desativado. Ele não aparece mais na sua página.',
        );
      } else {
        await this.procedimentosService.updateEntidade(procedimento.id, {
          ativo: true,
        });
        await this.toastService.sucesso('Procedimento reativado');
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroAcao.set(error.message);
    } finally {
      this.procedimentoAlterandoStatusId.set(null);
    }
  }

  async carregar(): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);

    try {
      await Promise.all([
        this.procedimentosService.getLista(),
        this.configuracaoService
          .getPagamentos()
          .then((dados) => this.pagamentosSalao.set(dados))
          .catch(() => {}),
      ]);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erro.set(error.message);
    } finally {
      this.carregando.set(false);
    }
  }

  private normalizarTexto(valor: string): string {
    // Permite encontrar, por exemplo, "coloracao" ao pesquisar "Coloração".
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR');
  }
}
