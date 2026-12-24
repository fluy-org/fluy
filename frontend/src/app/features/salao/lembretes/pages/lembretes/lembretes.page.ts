import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ORIGEM_LEMBRETE,
  PERIODO_LEMBRETE,
  type ClienteListaItemResponseDto,
  type LembreteResponseDto,
} from '@fluy/schema';
import {
  AlertController,
  InfiniteScrollCustomEvent,
  IonContent,
  IonHeader,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonButton,
  IonIcon,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import type {
  EstadoPaginaLembretes,
  FiltrosListaLembretes,
} from '@app/features/salao/lembretes/contracts';
import {
  FILTROS_PADRAO_LISTA_LEMBRETES,
  ROTULO_ORIGEM_LEMBRETE,
  ROTULO_PERIODO_LEMBRETE,
} from '@app/features/salao/lembretes/lembretes-data';
import { LembretesService } from '@app/features/salao/lembretes/services/lembretes.service';
import { FormularioLembreteComponent } from '@app/features/salao/lembretes/components/formulario-lembrete/formulario-lembrete.component';
import { ItemLembreteComponent } from '@app/features/salao/lembretes/components/item-lembrete/item-lembrete.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { ToastService } from '@app/shared/services/toast.service';
import { extrairDataCivil } from '@app/shared/utils/data-civil';
import { addIcons } from 'ionicons';
import { addOutline, notificationsOutline } from 'ionicons/icons';
import { FILTROS_PADRAO_LISTA_CLIENTES } from '@app/features/salao/clientes/clientes-data';
import { SeletorClienteComponent } from '@app/features/salao/clientes/components/seletor-cliente/seletor-cliente.component';
import { ClientesService } from '@app/features/salao/clientes/services/clientes.service';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';
import { acumularPagina } from '@app/shared/utils/paginacao';

@Component({
  selector: 'app-lembretes',
  templateUrl: './lembretes.page.html',
  styleUrls: ['./lembretes.page.scss'],
  standalone: true,
  imports: [
    FormularioLembreteComponent,
    HeaderComponent,
    NavegacaoPainelComponent,
    EstadoVazioComponent,
    SeletorClienteComponent,
    IonButton,
    IonIcon,
    IonContent,
    IonHeader,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    ItemLembreteComponent,
  ],
})
export class LembretesPage implements OnInit {
  private readonly lembretesService = inject(LembretesService);
  private readonly clientesService = inject(ClientesService);
  private readonly router = inject(Router);
  private readonly alertController = inject(AlertController);
  private readonly toastService = inject(ToastService);

  readonly periodos = PERIODO_LEMBRETE;
  readonly origens = ORIGEM_LEMBRETE;
  readonly rotuloPeriodo = ROTULO_PERIODO_LEMBRETE;
  readonly rotuloOrigem = ROTULO_ORIGEM_LEMBRETE;

  readonly lembretes = this.lembretesService.lembretes;
  readonly proximoCursor = this.lembretesService.proximoCursor;
  readonly fusoHorario = this.lembretesService.fusoHorario;
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly erroAcao = signal<string | null>(null);
  readonly filtros = signal<FiltrosListaLembretes>(
    FILTROS_PADRAO_LISTA_LEMBRETES,
  );
  readonly lembreteEmEdicao = signal<LembreteResponseDto | null>(null);
  readonly salvando = signal(false);
  readonly erroFormulario = signal<string | null>(null);
  readonly novoLembreteAberto = signal(false);
  readonly clienteDoNovoLembrete = signal<ClienteListaItemResponseDto | null>(
    null,
  );
  readonly clientes = signal<ClienteListaItemResponseDto[]>([]);
  readonly carregandoClientes = signal(false);
  readonly erroClientes = signal<string | null>(null);
  readonly cursorClientes = signal<string | null>(null);
  readonly rascunhoIniciado = signal(false);
  private buscaClientes = '';
  private consultaClientes = 0;
  private primeiraEntrada = true;

  readonly hoje = computed(() => {
    const fusoHorario = this.lembretesService.fusoHorario();

    return fusoHorario
      ? extrairDataCivil({ instante: new Date().toISOString(), fusoHorario })
      : '';
  });

  readonly estadoPagina = computed<EstadoPaginaLembretes>(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    if (this.erro()) {
      return 'erro';
    }

    if (this.lembretes().length > 0) {
      return 'lista';
    }

    return this.usaFiltrosPadrao() ? 'vazio' : 'sem-resultados';
  });

  constructor() {
    addIcons({ addOutline, notificationsOutline });
  }

  ngOnInit(): void {
    void this.carregar();
  }

  // A tela fica viva na pilha: ao voltar da ficha, a lista pode ter mudado.
  ionViewWillEnter(): void {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }

    if (this.erro()) {
      void this.carregar();
      return;
    }

    // Se falhar, a lista atual continua na tela.
    void this.lembretesService.atualizarLista().catch(() => {});
  }

  async atualizarPesquisa(valor: string | null | undefined): Promise<void> {
    const busca = valor?.trim() || undefined;

    this.filtros.update((filtros) => ({ ...filtros, busca }));
    await this.carregar();
  }

  // A opção "Todos" chega vazia do select e significa não filtrar.
  async alterarFiltro<Campo extends 'periodo' | 'origem'>({
    campo,
    valor,
  }: {
    campo: Campo;
    valor: FiltrosListaLembretes[Campo] | '';
  }): Promise<void> {
    this.filtros.update((filtros) => ({
      ...filtros,
      [campo]: valor || undefined,
    }));
    await this.carregar();
  }

  async carregarMais(evento: InfiniteScrollCustomEvent): Promise<void> {
    try {
      await this.lembretesService.getProximaPagina();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erro.set(error.message);
    } finally {
      await evento.target.complete();
    }
  }

  abrirFicha(id: string): void {
    void this.router.navigate(['/painel/clientes', id]);
  }

  async concluir(id: string): Promise<void> {
    this.erroAcao.set(null);

    try {
      await this.lembretesService.concluir(id);
      void this.toastService.sucessoComDesfazer({
        mensagem: 'Lembrete concluído',
        aoDesfazer: () => this.desfazerConclusao(id),
      });
    } catch (error) {
      this.tratarErroAcao({
        error,
        mensagemPadrao: 'Não foi possível concluir o lembrete.',
      });
    }
  }

  private async desfazerConclusao(id: string): Promise<void> {
    try {
      await this.lembretesService.reabrir(id);
    } catch (error) {
      const mensagem =
        error instanceof ApiError && error.status !== 0
          ? error.message
          : 'Não foi possível reabrir o lembrete.';
      void this.toastService.erro(mensagem);
    }
  }

  async confirmarExclusao(lembrete: LembreteResponseDto): Promise<void> {
    const alerta = await this.alertController.create({
      header: 'Excluir lembrete',
      message: 'Deseja excluir este lembrete? Esta ação não pode ser desfeita.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Excluir', role: 'confirm' },
      ],
    });

    await alerta.present();
    const resultado = await alerta.onDidDismiss();

    if (resultado.role !== 'confirm') {
      return;
    }

    this.erroAcao.set(null);

    try {
      await this.lembretesService.deleteEntidade(lembrete.id);
      void this.toastService.sucesso('Lembrete excluído').catch(() => {});
    } catch (error) {
      this.tratarErroAcao({
        error,
        mensagemPadrao: 'Não foi possível excluir o lembrete.',
      });
    }
  }

  abrirNovoLembrete(): void {
    this.erroFormulario.set(null);
    this.clienteDoNovoLembrete.set(null);
    this.clientes.set([]);
    this.novoLembreteAberto.set(true);
    void this.buscarClientes();
  }

  escolherCliente(cliente: ClienteListaItemResponseDto): void {
    this.clienteDoNovoLembrete.set(cliente);
    this.rascunhoIniciado.set(true);
  }

  trocarCliente(): void {
    this.clienteDoNovoLembrete.set(null);
    void this.buscarClientes();
  }

  irParaClientes(): void {
    this.novoLembreteAberto.set(false);
    void this.router.navigate(['/painel/clientes']);
  }

  fecharNovoLembrete(): void {
    if (!this.salvando()) {
      this.novoLembreteAberto.set(false);
    }
  }

  aoFecharNovoLembrete(): void {
    this.novoLembreteAberto.set(false);
    this.clienteDoNovoLembrete.set(null);
    this.rascunhoIniciado.set(false);
    this.erroFormulario.set(null);
  }

  async buscarClientes(busca = ''): Promise<void> {
    // Só a consulta mais recente pode preencher a lista enquanto a pessoa digita.
    const consulta = ++this.consultaClientes;
    this.buscaClientes = busca;
    this.carregandoClientes.set(true);
    this.erroClientes.set(null);

    try {
      const pagina = await this.clientesService.getPagina({
        ...FILTROS_PADRAO_LISTA_CLIENTES,
        busca: busca || undefined,
      });

      if (consulta === this.consultaClientes) {
        this.clientes.set(pagina.itens);
        this.cursorClientes.set(pagina.proximo_cursor);
      }
    } catch (error) {
      if (consulta === this.consultaClientes) {
        this.erroClientes.set(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar as clientes.',
        );
      }
    } finally {
      if (consulta === this.consultaClientes) {
        this.carregandoClientes.set(false);
      }
    }
  }

  async carregarMaisClientes(event: InfiniteScrollCustomEvent): Promise<void> {
    const cursor = this.cursorClientes();
    const consulta = this.consultaClientes;

    try {
      if (!cursor) {
        return;
      }

      const pagina = await this.clientesService.getPagina(
        {
          ...FILTROS_PADRAO_LISTA_CLIENTES,
          busca: this.buscaClientes || undefined,
        },
        cursor,
      );

      if (consulta === this.consultaClientes) {
        this.clientes.update((itens) =>
          acumularPagina({ itens, novos: pagina.itens }),
        );
        this.cursorClientes.set(pagina.proximo_cursor);
      }
    } catch (error) {
      void this.toastService
        .erro(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar mais clientes.',
        )
        .catch(() => {});
    } finally {
      await event.target.complete();
    }
  }

  async criarLembrete(dados: {
    texto: string;
    data_alvo: string;
  }): Promise<void> {
    const cliente = this.clienteDoNovoLembrete();

    if (!cliente || this.salvando()) {
      return;
    }

    this.salvando.set(true);
    this.erroFormulario.set(null);

    try {
      await this.lembretesService.setEntidade({
        cliente_id: cliente.id,
        ...dados,
      });
      this.novoLembreteAberto.set(false);
      void this.toastService.sucesso('Lembrete criado').catch(() => {});
      // A lista é ordenada e filtrada no servidor, então é refeita.
      void this.carregar();
    } catch (error) {
      this.erroFormulario.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível criar o lembrete.',
      );
    } finally {
      this.salvando.set(false);
    }
  }

  abrirEdicao(lembrete: LembreteResponseDto): void {
    this.erroFormulario.set(null);
    this.lembreteEmEdicao.set(lembrete);
  }

  fecharEdicao(): void {
    if (this.salvando()) {
      return;
    }

    this.lembreteEmEdicao.set(null);
    this.erroFormulario.set(null);
  }

  async salvarEdicao(dados: {
    texto: string;
    data_alvo: string;
  }): Promise<void> {
    const lembrete = this.lembreteEmEdicao();

    if (!lembrete) {
      return;
    }

    this.salvando.set(true);
    this.erroFormulario.set(null);

    try {
      await this.lembretesService.updateEntidade({ id: lembrete.id, dados });
      this.lembreteEmEdicao.set(null);
      void this.toastService.sucesso('Lembrete atualizado').catch(() => {});
      // A data nova pode tirar o lembrete do período filtrado ou mudar sua
      // posição na ordem: a lista é refeita no servidor.
      void this.carregar();
    } catch (error) {
      this.erroFormulario.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar o lembrete.',
      );
    } finally {
      this.salvando.set(false);
    }
  }

  async carregar(): Promise<void> {
    this.carregando.set(true);
    this.erro.set(null);

    try {
      await this.lembretesService.getLista(this.filtros());
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erro.set(error.message);
    } finally {
      this.carregando.set(false);
    }
  }

  private usaFiltrosPadrao(): boolean {
    const filtros = this.filtros();

    return !filtros.busca && !filtros.periodo && !filtros.origem;
  }

  private tratarErroAcao({
    error,
    mensagemPadrao,
  }: {
    error: unknown;
    mensagemPadrao: string;
  }): void {
    this.erroAcao.set(
      error instanceof ApiError ? error.message : mensagemPadrao,
    );
  }
}
