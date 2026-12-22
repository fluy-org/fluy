import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonProgressBar,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowForwardOutline,
  checkmarkCircle,
  ellipseOutline,
  qrCodeOutline,
  sparklesOutline,
  storefrontOutline,
} from 'ionicons/icons';
import type { FormaPagamentoOffline } from '@fluy/schema';
import { ApiError } from '@app/core/errors/api-error';
import { OPCOES_FORMA_PAGAMENTO_OFFLINE } from '@app/features/salao/configuracao/configuracao-data';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { LinkPublicoComponent } from '@app/shared/components/link-publico/link-publico.component';
import { NavegacaoPainelComponent } from '@app/shared/components/navegacao-painel/navegacao-painel.component';
import { ToastService } from '@app/shared/services/toast.service';
import { PrimeirosPassosService } from '@app/features/salao/primeiros-passos/services/primeiros-passos.service';

@Component({
  selector: 'app-primeiros-passos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    HeaderComponent,
    NavegacaoPainelComponent,
    LinkPublicoComponent,
    IonBadge,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonProgressBar,
    IonSpinner,
    IonText,
  ],
  templateUrl: './primeiros-passos.page.html',
  styleUrls: ['./primeiros-passos.page.scss'],
})
export class PrimeirosPassosPage implements OnInit {
  private readonly primeirosPassosService = inject(PrimeirosPassosService);
  private readonly configuracaoService = inject(ConfiguracaoService);
  private readonly toastService = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly setup = this.primeirosPassosService.setup;
  readonly carregando = this.primeirosPassosService.carregando;
  readonly erro = this.primeirosPassosService.erro;
  readonly salaoCriadoRecentemente = signal(false);

  readonly opcoesOffline = OPCOES_FORMA_PAGAMENTO_OFFLINE;
  readonly escolhendoOffline = signal(false);
  readonly formaOfflineSelecionada = signal<FormaPagamentoOffline>('no_salao');
  readonly salvandoPagamento = signal(false);
  readonly erroPagamento = signal<string | null>(null);

  readonly totalConcluidos = computed(() => {
    const s = this.setup();
    if (!s) return 0;
    let count = 0;
    if (s.tem_procedimento_ativo) count++;
    if (s.tem_disponibilidade) count++;
    if (s.pagamento_configurado) count++;
    if (s.tem_procedimento_ativo && s.tem_disponibilidade && s.subdominio) count++;
    return count;
  });

  readonly progressoPercentual = computed(() => {
    return this.totalConcluidos() / 4;
  });

  constructor() {
    addIcons({
      checkmarkCircle,
      ellipseOutline,
      arrowForwardOutline,
      qrCodeOutline,
      sparklesOutline,
      storefrontOutline,
    });
  }

  ngOnInit(): void {
    const sucesso = this.route.snapshot.queryParamMap.get('sucesso');
    if (sucesso === 'true') {
      this.salaoCriadoRecentemente.set(true);
    }
    void this.primeirosPassosService.carregar().catch(() => {});
  }

  ionViewDidEnter(): void {
    void this.primeirosPassosService.carregar().catch(() => {});
  }

  recarregar(): void {
    void this.primeirosPassosService.carregar().catch(() => {});
  }

  abrirEscolhaOffline(): void {
    this.erroPagamento.set(null);
    this.escolhendoOffline.set(true);
  }

  selecionarFormaOffline(forma: FormaPagamentoOffline): void {
    this.formaOfflineSelecionada.set(forma);
  }

  async confirmarPagamentoOffline(): Promise<void> {
    if (this.salvandoPagamento()) return;
    this.salvandoPagamento.set(true);
    this.erroPagamento.set(null);
    try {
      await this.configuracaoService.updatePagamentos({
        receber_pelo_site: false,
        modalidade_cobranca_online: 'sinal',
        pagamento_online_obrigatorio: true,
        forma_pagamento_offline: this.formaOfflineSelecionada(),
      });
      await this.primeirosPassosService.carregar();
      this.escolhendoOffline.set(false);
      void this.toastService.sucesso('Forma de recebimento salva').catch(() => {});
    } catch (error) {
      this.erroPagamento.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar a forma de recebimento.',
      );
    } finally {
      this.salvandoPagamento.set(false);
    }
  }

  irParaProcedimentos(): void {
    void this.router.navigate(['/painel/procedimentos'], {
      queryParams: { novo: 'true' },
    });
  }

  irParaDisponibilidade(): void {
    void this.router.navigate(['/painel/disponibilidade']);
  }

  irParaConfiguracaoPagamentos(ativarPix = false): void {
    void this.router.navigate(['/painel/configuracao'], {
      queryParams: ativarPix
        ? { secao: 'pagamentos', ativarPix: 'true' }
        : { secao: 'pagamentos' },
    });
  }
}
