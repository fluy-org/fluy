import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  InfiniteScrollCustomEvent,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonProgressBar,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, peopleOutline } from 'ionicons/icons';
import {
  ORDENACAO_CLIENTE,
  SEGMENTO_CLIENTE,
  STATUS_FILTRO_CLIENTE,
  type ClienteDuplicadoDto,
  type CriarClienteDto,
} from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';
import {
  FILTROS_PADRAO_LISTA_CLIENTES,
  ROTULO_ORDENACAO_CLIENTE,
  ROTULO_SEGMENTO_CLIENTE,
  ROTULO_STATUS_FILTRO_CLIENTE,
} from '@app/features/salao/clientes/clientes-data';
import { extrairClienteDuplicado } from '@app/features/salao/clientes/clientes-utils';
import { FormularioClienteComponent } from '@app/features/salao/clientes/components/formulario-cliente/formulario-cliente.component';
import { ResumoClienteComponent } from '@app/features/salao/clientes/components/resumo-cliente/resumo-cliente.component';
import type {
  EstadoPaginaClientes,
  FiltrosListaClientes,
} from '@app/features/salao/clientes/contracts';
import { ClientesService } from '@app/features/salao/clientes/services/clientes.service';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { ToastService } from '@app/shared/services/toast.service';

@Component({
  selector: 'app-clientes',
  templateUrl: './clientes.page.html',
  styleUrls: ['./clientes.page.scss'],
  standalone: true,
  imports: [
    NavegacaoPainelComponent,
    EstadoVazioComponent,
    FormularioClienteComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonProgressBar,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    ResumoClienteComponent,
  ],
})
export class ClientesPage implements OnInit {
  constructor() {
    addIcons({ addOutline, peopleOutline });
  }

  private readonly clientesService = inject(ClientesService);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  private requisicaoAtual = 0;
  private carregouUmaVez = false;
  private primeiraEntrada = true;

  readonly statusFiltro = STATUS_FILTRO_CLIENTE;
  readonly segmentos = SEGMENTO_CLIENTE;
  readonly ordenacoes = ORDENACAO_CLIENTE;
  readonly rotuloStatus = ROTULO_STATUS_FILTRO_CLIENTE;
  readonly rotuloSegmento = ROTULO_SEGMENTO_CLIENTE;
  readonly rotuloOrdenacao = ROTULO_ORDENACAO_CLIENTE;

  readonly clientes = this.clientesService.clientes;
  readonly proximoCursor = this.clientesService.proximoCursor;
  readonly fusoHorario = this.clientesService.fusoHorario;
  readonly carregandoInicial = signal(true);
  readonly atualizando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly filtros = signal<FiltrosListaClientes>(
    FILTROS_PADRAO_LISTA_CLIENTES,
  );
  readonly formularioAberto = signal(false);
  readonly salvandoCliente = signal(false);
  readonly erroFormulario = signal<string | null>(null);
  readonly clienteDuplicado = signal<ClienteDuplicadoDto | null>(null);

  readonly estadoPagina = computed<EstadoPaginaClientes>(() => {
    if (this.carregandoInicial()) {
      return 'carregando';
    }

    if (this.erro()) {
      return 'erro';
    }

    if (this.clientes().length > 0) {
      return 'lista';
    }

    return this.usaFiltrosPadrao() ? 'vazio' : 'sem-resultados';
  });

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
    void this.clientesService.atualizarLista().catch(() => {});
  }

  async atualizarPesquisa(valor: string | null | undefined): Promise<void> {
    const busca = valor?.trim() || undefined;

    this.filtros.update((filtros) => ({ ...filtros, busca }));
    await this.carregar();
  }

  async alterarFiltro<Campo extends 'status' | 'segmento' | 'ordenacao'>(
    campo: Campo,
    valor: FiltrosListaClientes[Campo],
  ): Promise<void> {
    this.filtros.update((filtros) => ({ ...filtros, [campo]: valor }));
    await this.carregar();
  }

  async carregarMais(evento: InfiniteScrollCustomEvent): Promise<void> {
    try {
      await this.clientesService.getProximaPagina();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      void this.toastService.erro(error.message);
    } finally {
      await evento.target.complete();
    }
  }

  abrirFicha(id: string): void {
    void this.router.navigate(['/painel/clientes', id]);
  }

  abrirFormulario(): void {
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void {
    if (this.salvandoCliente()) {
      return;
    }

    this.formularioAberto.set(false);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
  }

  async salvarCliente(dados: CriarClienteDto): Promise<void> {
    this.salvandoCliente.set(true);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);

    try {
      const criada = await this.clientesService.setEntidade(dados);
      this.formularioAberto.set(false);
      void this.toastService.sucesso('Cliente cadastrada.');
      await this.carregar();
      this.abrirFicha(criada.id);
    } catch (error) {
      const duplicada = extrairClienteDuplicado(error);

      if (duplicada) {
        this.clienteDuplicado.set(duplicada);
      } else {
        this.erroFormulario.set(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível cadastrar a cliente.',
        );
      }
    } finally {
      this.salvandoCliente.set(false);
    }
  }

  abrirClienteDuplicada(id: string): void {
    this.formularioAberto.set(false);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
    this.abrirFicha(id);
  }

  async reativarClienteDuplicada(id: string): Promise<void> {
    this.salvandoCliente.set(true);
    this.erroFormulario.set(null);

    try {
      await this.clientesService.reativarEntidade(id);
      this.formularioAberto.set(false);
      this.clienteDuplicado.set(null);
      void this.toastService.sucesso('Cliente reativada.');
      await this.carregar();
      this.abrirFicha(id);
    } catch (error) {
      this.erroFormulario.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível reativar a cliente.',
      );
    } finally {
      this.salvandoCliente.set(false);
    }
  }

  async carregar(): Promise<void> {
    const requisicao = ++this.requisicaoAtual;
    const inicial = !this.carregouUmaVez;

    if (inicial) {
      this.carregandoInicial.set(true);
    } else {
      this.atualizando.set(true);
    }

    this.erro.set(null);

    try {
      await this.clientesService.getLista(this.filtros());
      if (requisicao === this.requisicaoAtual) {
        this.carregouUmaVez = true;
      }
    } catch (error) {
      if (requisicao !== this.requisicaoAtual) {
        return;
      }

      if (!(error instanceof ApiError)) {
        throw error;
      }

      if (inicial) {
        this.erro.set(error.message);
      } else {
        void this.toastService.erro(error.message);
      }
    } finally {
      if (requisicao === this.requisicaoAtual) {
        this.carregandoInicial.set(false);
        this.atualizando.set(false);
      }
    }
  }

  private usaFiltrosPadrao(): boolean {
    const filtros = this.filtros();

    return (
      !filtros.busca &&
      filtros.status === FILTROS_PADRAO_LISTA_CLIENTES.status &&
      filtros.segmento === FILTROS_PADRAO_LISTA_CLIENTES.segmento
    );
  }
}
