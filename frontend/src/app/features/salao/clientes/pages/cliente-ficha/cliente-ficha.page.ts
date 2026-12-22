import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type {
  ClienteDuplicadoDto,
  ClienteFichaResponseDto,
  CriarClienteDto,
} from '@fluy/schema';
import { normalizarWhatsappInternacional } from '@fluy/schema';
import {
  AlertController,
  IonBadge,
  IonButton,
  IonContent,
  IonHeader,
  IonModal,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import { extrairClienteDuplicado } from '@app/features/salao/clientes/clientes-utils';
import { FormularioClienteComponent } from '@app/features/salao/clientes/components/formulario-cliente/formulario-cliente.component';
import { HistoricoAgendamentosComponent } from '@app/features/salao/clientes/components/historico-agendamentos/historico-agendamentos.component';
import { MetricasClienteComponent } from '@app/features/salao/clientes/components/metricas-cliente/metricas-cliente.component';
import type { EstadoPaginaFicha } from '@app/features/salao/clientes/contracts';
import { ClientesService } from '@app/features/salao/clientes/services/clientes.service';
import { SecaoLembretesComponent } from '@app/features/salao/lembretes/components/secao-lembretes/secao-lembretes.component';
import { SecaoNotasComponent } from '@app/features/salao/notas/components/secao-notas/secao-notas.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { ToastService } from '@app/shared/services/toast.service';
import { formatarWhatsapp } from '@app/shared/utils/formatacao';
import { GaleriaClienteComponent } from '@app/features/salao/anexos/components/galeria-cliente/galeria-cliente.component';
import { addIcons } from 'ionicons';
import { calendarOutline } from 'ionicons/icons';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';

@Component({
  selector: 'app-cliente-ficha',
  templateUrl: './cliente-ficha.page.html',
  styleUrls: ['./cliente-ficha.page.scss'],
  standalone: true,
  imports: [
    EstadoVazioComponent,
    FormularioClienteComponent,
    GaleriaClienteComponent,
    HeaderComponent,
    HistoricoAgendamentosComponent,
    IonBadge,
    IonButton,
    IonContent,
    IonHeader,
    IonModal,
    IonSpinner,
    IonText,
    MetricasClienteComponent,
    NavegacaoPainelComponent,
    SecaoLembretesComponent,
    SecaoNotasComponent,
  ],
})
export class ClienteFichaPage implements OnInit {
  private readonly clientesService = inject(ClientesService);
  private readonly alertController = inject(AlertController);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  private primeiraEntrada = true;

  readonly ficha = this.clientesService.ficha;
  readonly agendamentos = this.clientesService.agendamentos;
  readonly proximoCursorAgendamentos =
    this.clientesService.proximoCursorAgendamentos;
  readonly carregando = signal(true);
  readonly carregandoMaisAgendamentos = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erroAcao = signal<string | null>(null);
  readonly formularioAberto = signal(false);
  readonly salvando = signal(false);
  readonly erroFormulario = signal<string | null>(null);
  readonly clienteDuplicado = signal<ClienteDuplicadoDto | null>(null);

  readonly estadoPagina = computed<EstadoPaginaFicha>(() => {
    if (this.carregando()) {
      return 'carregando';
    }

    return this.erro() ? 'erro' : 'ficha';
  });

  readonly whatsapp = computed(() => {
    const ficha = this.ficha();

    return ficha ? formatarWhatsapp(ficha.whatsapp) : '';
  });

  readonly linkWhatsapp = computed(() => {
    const ficha = this.ficha();

    if (!ficha) {
      return '';
    }

    const digitos = ficha.whatsapp.replace(/\D/g, '');
    return digitos ? `https://wa.me/${digitos}` : '';
  });

  constructor() {
    addIcons({ calendarOutline });
  }

  ngOnInit(): void {
    void this.carregar();
  }

  // A tela fica viva na pilha e a ficha é compartilhada: ao voltar, o histórico
  // pode ter mudado ou a ficha em memória pode ser a de outra cliente.
  ionViewWillEnter(): void {
    if (this.primeiraEntrada) {
      this.primeiraEntrada = false;
      return;
    }

    void this.carregar();
  }

  recarregar(): void {
    void this.carregar();
  }

  async carregarMaisAgendamentos(): Promise<void> {
    const ficha = this.ficha();
    const cursor = this.proximoCursorAgendamentos();

    if (!ficha || !cursor || this.carregandoMaisAgendamentos()) {
      return;
    }

    this.carregandoMaisAgendamentos.set(true);

    try {
      await this.clientesService.getAgendamentos(ficha.id, cursor);
    } catch (error) {
      this.tratarErroAcao(error, 'Não foi possível carregar o histórico.');
    } finally {
      this.carregandoMaisAgendamentos.set(false);
    }
  }

  abrirAgendamento(id: string): void {
    void this.router.navigate(['/painel/agenda', id]);
  }

  criarAgendamento(): void {
    const ficha = this.ficha();

    if (!ficha?.ativo) {
      return;
    }

    void this.router.navigate(['/painel/agenda/novo'], {
      queryParams: { cliente_id: ficha.id },
    });
  }

  abrirFormulario(): void {
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void {
    if (this.salvando()) {
      return;
    }

    this.formularioAberto.set(false);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
  }

  async salvarCliente(dados: CriarClienteDto): Promise<void> {
    const ficha = this.ficha();

    if (!ficha) {
      return;
    }

    // O formulário devolve o número já normalizado; comparar com o texto salvo
    // cru pediria confirmação de troca para qualquer cadastro em formato legado.
    const whatsappMudou =
      dados.whatsapp !== normalizarWhatsappInternacional(ficha.whatsapp);

    if (whatsappMudou) {
      const trocaConfirmada = await this.confirmarTrocaWhatsapp(
        ficha,
        dados.whatsapp,
      );

      if (!trocaConfirmada) {
        return;
      }
    }

    this.salvando.set(true);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);

    try {
      await this.clientesService.updateEntidade(ficha.id, {
        nome: dados.nome,
        // O formulário omite observação vazia; na edição, vazio significa apagar.
        observacoes: dados.observacoes ?? null,
        ...(whatsappMudou ? { whatsapp: dados.whatsapp } : {}),
      });
      this.formularioAberto.set(false);
      void this.toastService.sucesso('Cliente atualizada.');
    } catch (error) {
      const duplicada = extrairClienteDuplicado(error);

      if (duplicada) {
        this.clienteDuplicado.set(duplicada);
      } else {
        this.erroFormulario.set(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível salvar a cliente.',
        );
      }
    } finally {
      this.salvando.set(false);
    }
  }

  abrirClienteDuplicada(id: string): void {
    this.formularioAberto.set(false);
    this.erroFormulario.set(null);
    this.clienteDuplicado.set(null);
    void this.router.navigate(['/painel/clientes', id]);
  }

  async reativarClienteDuplicada(id: string): Promise<void> {
    this.salvando.set(true);
    this.erroFormulario.set(null);

    try {
      await this.clientesService.reativarEntidade(id);
      this.formularioAberto.set(false);
      this.clienteDuplicado.set(null);
      void this.toastService.sucesso('Cliente reativada.');
      void this.router.navigate(['/painel/clientes', id]);
    } catch (error) {
      this.erroFormulario.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível reativar a cliente.',
      );
    } finally {
      this.salvando.set(false);
    }
  }

  async confirmarInativacao(): Promise<void> {
    const ficha = this.ficha();

    if (!ficha) {
      return;
    }

    const alerta = await this.alertController.create({
      header: 'Inativar cliente',
      message: `Deseja inativar ${ficha.nome}? O histórico continua preservado.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Inativar', role: 'confirm' },
      ],
    });

    await alerta.present();
    const resultado = await alerta.onDidDismiss();

    if (resultado.role !== 'confirm') {
      return;
    }

    this.erroAcao.set(null);

    try {
      await this.clientesService.inativarEntidade(ficha.id);
      void this.toastService.sucesso('Cliente inativada.');
    } catch (error) {
      this.tratarErroAcao(error, 'Não foi possível inativar a cliente.');
    }
  }

  async reativar(): Promise<void> {
    const ficha = this.ficha();

    if (!ficha) {
      return;
    }

    this.erroAcao.set(null);

    try {
      await this.clientesService.reativarEntidade(ficha.id);
      void this.toastService.sucesso('Cliente reativada.');
    } catch (error) {
      this.tratarErroAcao(error, 'Não foi possível reativar a cliente.');
    }
  }

  private async confirmarTrocaWhatsapp(
    ficha: ClienteFichaResponseDto,
    novoWhatsapp: string,
  ): Promise<boolean> {
    const alerta = await this.alertController.create({
      header: 'Trocar WhatsApp',
      message: `O WhatsApp identifica ${ficha.nome} no salão. Deseja trocar ${formatarWhatsapp(ficha.whatsapp)} por ${formatarWhatsapp(novoWhatsapp)}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Trocar', role: 'confirm' },
      ],
    });

    await alerta.present();
    const resultado = await alerta.onDidDismiss();

    return resultado.role === 'confirm';
  }

  private async carregar(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      return;
    }

    this.carregando.set(true);
    this.erro.set(null);

    try {
      await Promise.all([
        this.clientesService.getEntidade(id),
        this.clientesService.getAgendamentos(id),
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

  private tratarErroAcao(error: unknown, mensagemPadrao: string): void {
    this.erroAcao.set(
      error instanceof ApiError ? error.message : mensagemPadrao,
    );
  }
}
