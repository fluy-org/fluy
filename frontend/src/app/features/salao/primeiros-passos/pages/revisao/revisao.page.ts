import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  DisponibilidadeSemanalResponseDto,
  PagamentosSalaoResponseDto,
  SalaoResponseDto,
} from '@fluy/schema';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cutOutline,
  storefrontOutline,
  timeOutline,
  walletOutline,
} from 'ionicons/icons';
import { ApiError } from '@app/core/errors/api-error';
import { OPCOES_FORMA_PAGAMENTO_OFFLINE } from '@app/features/salao/configuracao/configuracao-data';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { DIAS_SEMANA } from '@app/features/salao/disponibilidade/disponibilidade.data';
import { DisponibilidadeService } from '@app/features/salao/disponibilidade/services/disponibilidade.service';
import { StatusOperacaoComponent } from '@app/features/salao/primeiros-passos/components/status-operacao/status-operacao.component';
import { PrimeirosPassosService } from '@app/features/salao/primeiros-passos/services/primeiros-passos.service';
import { ProcedimentosService } from '@app/features/salao/procedimentos/services/procedimentos.service';
import { EstadoVazioComponent } from '@app/shared/components/estado-vazio/estado-vazio.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { CompartilhamentoService } from '@app/shared/services/compartilhamento.service';
import {
  formatarDuracao,
  formatarValor,
  formatarWhatsapp,
} from '@app/shared/utils/formatacao';
import { PARAMETRO_RETORNO } from '@app/shared/utils/retorno';

@Component({
  selector: 'app-revisao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EstadoVazioComponent,
    HeaderComponent,
    IonButton,
    IonContent,
    IonHeader,
    IonSpinner,
    IonText,
    NavegacaoPainelComponent,
    RouterLink,
    StatusOperacaoComponent,
  ],
  templateUrl: './revisao.page.html',
  styleUrls: ['./revisao.page.scss'],
})
export class RevisaoPage {
  private readonly primeirosPassosService = inject(PrimeirosPassosService);
  private readonly procedimentosService = inject(ProcedimentosService);
  private readonly disponibilidadeService = inject(DisponibilidadeService);
  private readonly configuracaoService = inject(ConfiguracaoService);
  private readonly compartilhamentoService = inject(CompartilhamentoService);

  readonly formatarDuracao = formatarDuracao;
  readonly formatarValor = formatarValor;
  readonly formatarWhatsapp = formatarWhatsapp;
  readonly retorno = { [PARAMETRO_RETORNO]: '/painel/revisao' };

  readonly setup = this.primeirosPassosService.setup;
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly salao = signal<SalaoResponseDto | null>(null);
  readonly pagamentos = signal<PagamentosSalaoResponseDto | null>(null);
  private readonly semanas = signal<
    Array<{ nome: string; semana: DisponibilidadeSemanalResponseDto }>
  >([]);

  readonly procedimentosAtivos = computed(() =>
    this.procedimentosService
      .procedimentos()
      .filter((procedimento) => procedimento.ativo),
  );

  readonly agendas = computed(() =>
    this.semanas().map(({ nome, semana }) => ({
      nome,
      dias: DIAS_SEMANA.map((dia) => ({
        nome: dia.nome,
        horarios: semana.janelas
          .filter((janela) => janela.dia_semana === dia.valor)
          .map((janela) => `${janela.hora_inicio} – ${janela.hora_fim}`)
          .join(' · '),
      })),
    })),
  );

  readonly temHorarios = computed(() =>
    this.semanas().some(({ semana }) => semana.janelas.length > 0),
  );

  readonly formaRecebimento = computed(() => {
    const pagamentos = this.pagamentos();

    if (!pagamentos || !this.setup()?.pagamento_configurado) {
      return null;
    }

    if (pagamentos.receber_pelo_site) {
      return 'Pix pelo site';
    }

    return (
      OPCOES_FORMA_PAGAMENTO_OFFLINE.find(
        ({ valor }) => valor === pagamentos.forma_pagamento_offline,
      )?.titulo ?? null
    );
  });

  constructor() {
    addIcons({ cutOutline, storefrontOutline, timeOutline, walletOutline });
  }

  ionViewWillEnter(): void {
    void this.carregar();
  }

  async compartilhar(): Promise<void> {
    const subdominio = this.setup()?.subdominio;

    if (subdominio) {
      await this.compartilhamentoService.compartilharSalao(subdominio);
    }
  }

  async carregar(): Promise<void> {
    this.erro.set(null);
    // Com dados já na tela, atualiza sem piscar o carregamento.
    this.carregando.set(this.salao() === null);

    try {
      const [, , salao, pagamentos] = await Promise.all([
        this.primeirosPassosService.carregar(),
        this.procedimentosService.getLista(),
        this.configuracaoService.getSalaoAtual(),
        this.configuracaoService.getPagamentos(),
        this.carregarSemanas(),
      ]);
      this.salao.set(salao);
      this.pagamentos.set(pagamentos);
    } catch (error) {
      this.erro.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar a revisão do salão.',
      );
    } finally {
      this.carregando.set(false);
    }
  }

  private async carregarSemanas(): Promise<void> {
    const profissionais = await this.disponibilidadeService.getLista();
    const semanas = await Promise.all(
      profissionais
        .filter((profissional) => profissional.ativo)
        .map(async (profissional) => ({
          nome: profissional.nome,
          semana: await this.disponibilidadeService.getEntidade(
            profissional.id,
          ),
        })),
    );
    this.semanas.set(semanas);
  }
}
