import { zodValidator } from '@app/shared/utils/zod-validator';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type {
  ConfiguracaoSalaoResponseDto,
  FusoHorarioBrasil,
  SalaoResponseDto,
} from '@fluy/schema';
import {
  atualizarRecebimentoPixSchema,
  criarSalaoSchema,
  TIPO_CHAVE_PIX,
  atualizarConfiguracaoSalaoSchema,
} from '@fluy/schema';
import {
  AlertController,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTextarea,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import { DadosSalaoFormComponent } from '@app/shared/components/dados-salao-form/dados-salao-form.component';
import { HeaderComponent } from '@app/shared/components/header/header.component';
import { LinkPublicoComponent } from '@app/shared/components/link-publico/link-publico.component';
import { CepService } from '@app/shared/services/cep.service';
import { ConfiguracaoService } from '@app/features/salao/configuracao/services/configuracao.service';

@Component({
  selector: 'app-configuracao',
  templateUrl: './configuracao.page.html',
  styleUrls: ['./configuracao.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DadosSalaoFormComponent,
    HeaderComponent,
    LinkPublicoComponent,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTextarea,
    ReactiveFormsModule,
  ],
})
export class ConfiguracaoPage implements OnInit {
  private configuracaoService = inject(ConfiguracaoService);
  private cepService = inject(CepService);
  private alertController = inject(AlertController);

  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly erroCarregamento = signal<string | null>(null);
  readonly erroFormulario = signal<string | null>(null);
  readonly mensagemSucesso = signal<string | null>(null);
  readonly salao = signal<SalaoResponseDto | null>(null);
  readonly carregandoLinkPublico = signal(true);
  readonly erroLinkPublico = signal<string | null>(null);
  readonly salvandoDadosSalao = signal(false);
  readonly buscandoCep = signal(false);
  readonly erroCep = signal<string | null>(null);
  readonly erroDadosSalao = signal<string | null>(null);
  readonly sucessoDadosSalao = signal<string | null>(null);
  readonly formularioDadosSalao = new FormGroup(
    {
      nome: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.nome),
      }),
      contato_whatsapp: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.contato_whatsapp),
      }),
      cep: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.cep),
      }),
      logradouro: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.logradouro),
      }),
      numero: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.numero),
      }),
      complemento: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.complemento),
      }),
      bairro: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.bairro),
      }),
      cidade: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.cidade),
      }),
      uf: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.uf),
      }),
      fuso_horario: new FormControl<FusoHorarioBrasil>('America/Sao_Paulo', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.fuso_horario),
      }),
      subdominio: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.subdominio),
      }),
    },
    {
      validators: zodValidator(criarSalaoSchema),
      updateOn: 'blur',
    },
  );
  readonly linkPublico = computed(() => {
    const subdominio = this.salao()?.subdominio;

    if (!subdominio) {
      return '';
    }

    return new URL(
      `/s/${encodeURIComponent(subdominio)}`,
      window.location.origin,
    ).toString();
  });

  readonly formulario = new FormGroup(
    {
      granularidade_min: new FormControl<number | null>(null),
      prazo_reserva_min: new FormControl<number | null>(null),
      tolerancia_atraso_min: new FormControl<number | null>(null),
      antecedencia_min_horas: new FormControl<number | null>(null),
      antecedencia_max_dias: new FormControl<number | null>(null),
      mensagem_confirmacao: new FormControl('', { nonNullable: true }),
      politica_atraso: new FormControl('', { nonNullable: true }),
    },
    // Evita validar campos numericos enquanto o usuario ainda esta digitando.
    { updateOn: 'blur' },
  );

  readonly tiposChave = TIPO_CHAVE_PIX;
  readonly carregandoRecebimento = signal(true);
  readonly salvandoRecebimento = signal(false);
  readonly erroRecebimento = signal<string | null>(null);
  readonly sucessoRecebimento = signal<string | null>(null);
  readonly recebimentoCarregado = signal(false);
  readonly formularioRecebimento = new FormGroup(
    {
      tipo_chave: new FormControl<(typeof TIPO_CHAVE_PIX)[number]>('email', {
        nonNullable: true,
        validators: zodValidator(
          atualizarRecebimentoPixSchema.shape.tipo_chave,
        ),
      }),
      chave: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(atualizarRecebimentoPixSchema.shape.chave),
      }),
      nome_recebedor: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(
          atualizarRecebimentoPixSchema.shape.nome_recebedor,
        ),
      }),
    },
    { validators: zodValidator(atualizarRecebimentoPixSchema) },
  );

  ngOnInit(): void {
    void this.carregarRecebimento();
    void this.carregarConfiguracao();
    void this.carregarLinkPublico();
  }

  async carregarRecebimento(): Promise<void> {
    this.carregandoRecebimento.set(true);
    this.erroRecebimento.set(null);
    this.recebimentoCarregado.set(false);
    try {
      const dados = await this.configuracaoService.getRecebimento();
      this.formularioRecebimento.reset(dados);
      this.recebimentoCarregado.set(true);
    } catch (erro) {
      if (!(erro instanceof ApiError)) throw erro;
      if (erro.status === 404) this.recebimentoCarregado.set(true);
      else this.erroRecebimento.set(erro.message);
    } finally {
      this.carregandoRecebimento.set(false);
    }
  }

  async salvarRecebimento(): Promise<void> {
    if (this.salvandoRecebimento() || !this.recebimentoCarregado()) return;
    this.sucessoRecebimento.set(null);
    this.erroRecebimento.set(null);
    this.formularioRecebimento.markAllAsTouched();
    const resultado = atualizarRecebimentoPixSchema.safeParse(
      this.formularioRecebimento.getRawValue(),
    );
    if (!resultado.success) {
      this.erroRecebimento.set(
        resultado.error.issues[0]?.message ?? 'Revise os dados.',
      );
      return;
    }
    this.salvandoRecebimento.set(true);
    try {
      const atualizado = await this.configuracaoService.updateRecebimento(
        resultado.data,
      );
      this.formularioRecebimento.reset(atualizado);
      this.sucessoRecebimento.set('Dados de recebimento salvos.');
    } catch (erro) {
      if (!(erro instanceof ApiError)) throw erro;
      this.erroRecebimento.set(erro.message);
    } finally {
      this.salvandoRecebimento.set(false);
    }
  }

  async salvarConfiguracao(): Promise<void> {
    if (this.salvando() || this.carregando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.erroFormulario.set(null);
    this.mensagemSucesso.set(null);

    // O mesmo schema usado pela API valida o objeto completo antes do PUT.
    const resultado = atualizarConfiguracaoSalaoSchema.safeParse(
      this.dadosFormulario(),
    );

    if (!resultado.success) {
      this.erroFormulario.set(
        resultado.error.issues[0]?.message ?? 'Revise os dados informados.',
      );
      return;
    }

    // Esta regra depende da combinacao de dois campos e complementa o schema.
    if (
      resultado.data.antecedencia_min_horas! >
      resultado.data.antecedencia_max_dias! * 24
    ) {
      this.erroFormulario.set(
        'A antecedência mínima não pode ser maior que a antecedência máxima.',
      );
      return;
    }

    this.salvando.set(true);

    try {
      const configuracaoAtualizada =
        await this.configuracaoService.updateEntidade(resultado.data);

      this.preencherFormulario(configuracaoAtualizada);
      this.mensagemSucesso.set('Configurações salvas com sucesso.');
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroFormulario.set(error.message);
    } finally {
      this.salvando.set(false);
    }
  }

  private async carregarConfiguracao(): Promise<void> {
    this.carregando.set(true);
    this.erroCarregamento.set(null);

    try {
      const configuracao = await this.configuracaoService.getEntidade();
      this.preencherFormulario(configuracao);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroCarregamento.set(error.message);
    } finally {
      this.carregando.set(false);
    }
  }

  private async carregarLinkPublico(): Promise<void> {
    this.carregandoLinkPublico.set(true);
    this.erroLinkPublico.set(null);

    try {
      const salao = await this.configuracaoService.getSalaoAtual();
      this.salao.set(salao);
      this.preencherDadosSalao(salao);
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroLinkPublico.set(error.message);
    } finally {
      this.carregandoLinkPublico.set(false);
    }
  }

  async buscarCep(cep: string): Promise<void> {
    this.buscandoCep.set(true);
    this.erroCep.set(null);

    try {
      const resultado = await this.cepService.buscarPorCep(cep);

      if (this.formularioDadosSalao.controls.cep.value !== cep) {
        return;
      }

      if (resultado.status === 'nao_encontrado') {
        this.erroCep.set(
          'CEP não encontrado. Preencha os campos de endereço manualmente.',
        );
        return;
      }

      if (resultado.status === 'erro') {
        this.erroCep.set(
          'Não foi possível consultar o CEP agora. Preencha os campos manualmente.',
        );
        return;
      }

      this.formularioDadosSalao.patchValue({
        logradouro: resultado.endereco.logradouro,
        bairro: resultado.endereco.bairro,
        cidade: resultado.endereco.cidade,
        uf: resultado.endereco.uf,
      });
    } finally {
      if (this.formularioDadosSalao.controls.cep.value === cep) {
        this.buscandoCep.set(false);
      }
    }
  }

  async salvarDadosSalao(): Promise<void> {
    if (this.salvandoDadosSalao() || !this.salao()) {
      return;
    }

    this.erroDadosSalao.set(null);
    this.sucessoDadosSalao.set(null);
    this.formularioDadosSalao.markAllAsTouched();
    this.formularioDadosSalao.updateValueAndValidity();

    const resultado = criarSalaoSchema.safeParse(
      this.formularioDadosSalao.getRawValue(),
    );

    if (!resultado.success) {
      this.erroDadosSalao.set(
        resultado.error.issues[0]?.message ?? 'Revise os dados do salão.',
      );
      return;
    }

    const salaoAtual = this.salao()!;
    const alterouSubdominio = resultado.data.subdominio !== salaoAtual.subdominio;
    const alterouFuso = resultado.data.fuso_horario !== salaoAtual.fuso_horario;

    if (alterouSubdominio || alterouFuso) {
      const confirmado = await this.confirmarAlteracaoCritica({
        alterouSubdominio,
        alterouFuso,
      });

      if (!confirmado) {
        return;
      }
    }

    this.salvandoDadosSalao.set(true);

    try {
      const atualizado = await this.configuracaoService.updateSalaoAtual(
        resultado.data,
      );
      this.salao.set(atualizado);
      this.preencherDadosSalao(atualizado);
      this.sucessoDadosSalao.set('Dados do salão salvos com sucesso.');
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }

      this.erroDadosSalao.set(error.message);
    } finally {
      this.salvandoDadosSalao.set(false);
    }
  }

  private async confirmarAlteracaoCritica({
    alterouSubdominio,
    alterouFuso,
  }: {
    alterouSubdominio: boolean;
    alterouFuso: boolean;
  }): Promise<boolean> {
    const mensagens: string[] = [];

    if (alterouSubdominio) {
      mensagens.push(
        'Ao mudar o link do seu salão, o link antigo deixa de funcionar imediatamente.',
      );
    }

    if (alterouFuso) {
      mensagens.push(
        'Ao mudar o horário da sua cidade, os horários já configurados passam a ser interpretados no novo fuso.',
      );
    }

    const alerta = await this.alertController.create({
      header: 'Confirmar alteração',
      message: mensagens.join(' '),
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Confirmar', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }

  private preencherDadosSalao(salao: SalaoResponseDto): void {
    this.formularioDadosSalao.reset({
      nome: salao.nome,
      contato_whatsapp: salao.contato_whatsapp,
      cep: salao.cep ?? '',
      logradouro: salao.logradouro ?? salao.endereco ?? '',
      numero: salao.numero ?? '',
      complemento: salao.complemento ?? '',
      bairro: salao.bairro ?? '',
      cidade: salao.cidade ?? '',
      uf: salao.uf ?? '',
      fuso_horario: salao.fuso_horario,
      subdominio: salao.subdominio,
    });
    this.formularioDadosSalao.markAsPristine();
  }

  private preencherFormulario(
    configuracao: ConfiguracaoSalaoResponseDto,
  ): void {
    // Campos opcionais chegam como null da API, mas o textarea trabalha com string.
    this.formulario.reset({
      ...configuracao,
      mensagem_confirmacao: configuracao.mensagem_confirmacao ?? '',
      politica_atraso: configuracao.politica_atraso ?? '',
    });
    this.formulario.markAsPristine();
  }

  private dadosFormulario(): unknown {
    const dados = this.formulario.getRawValue();

    return {
      ...dados,
      // Textos vazios viram null para representar ausencia no contrato HTTP.
      mensagem_confirmacao: dados.mensagem_confirmacao.trim() || null,
      politica_atraso: dados.politica_atraso.trim() || null,
    };
  }
}
