import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  criarSalaoSchema,
  subdominioIndisponivelSchema,
  type FusoHorarioBrasil,
} from '@fluy/schema';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ApiError } from '@app/core/errors/api-error';
import { AuthService } from '@app/core/services/auth/auth.service';
import { ContaService } from '@app/features/auth/services/conta.service';
import { OnboardingService } from '@app/features/salao/onboarding/services/onboarding.service';
import { DadosSalaoFormComponent } from '@app/shared/components/dados-salao-form/dados-salao-form.component';
import { CepService } from '@app/shared/services/cep.service';
import { FeedbackFormularioService } from '@app/shared/services/feedback-formulario.service';
import { ToastService } from '@app/shared/services/toast.service';
import {
  normalizarSubdominio,
  obterFusoHorarioPadrao,
} from '@app/shared/utils/salao-utils';
import { aplicarErrosZodNoFormulario } from '@app/shared/utils/zod-form-errors';
import { zodValidator } from '@app/shared/utils/zod-validator';

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [
    DadosSalaoFormComponent,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    ReactiveFormsModule,
  ],
  templateUrl: './onboarding.page.html',
  styleUrls: ['./onboarding.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnboardingPage {
  private onboardingService = inject(OnboardingService);
  private authService = inject(AuthService);
  private readonly alertController = inject(AlertController);
  private contaService = inject(ContaService);
  private cepService = inject(CepService);
  private router = inject(Router);
  private toastService = inject(ToastService);
  private feedbackFormulario = inject(FeedbackFormularioService);
  private elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly enviando = signal(false);
  readonly saindo = signal(false);
  readonly buscandoCep = signal(false);
  readonly erroCep = signal<string | null>(null);
  readonly erroGeral = signal<string | null>(null);
  readonly sugestoesSubdominio = signal<string[]>([]);
  private subdominioEditadoManualmente = false;

  readonly formulario = new FormGroup(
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
      fuso_horario: new FormControl<FusoHorarioBrasil>(
        obterFusoHorarioPadrao(),
        {
          nonNullable: true,
          validators: zodValidator(criarSalaoSchema.shape.fuso_horario),
        },
      ),
      subdominio: new FormControl('', {
        nonNullable: true,
        validators: zodValidator(criarSalaoSchema.shape.subdominio),
      }),
    },
    {
      validators: zodValidator(criarSalaoSchema),
    },
  );

  private consultaCep = 0;

  constructor() {
    this.formulario.controls.nome.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((nome) => {
        if (this.subdominioEditadoManualmente) {
          return;
        }

        this.formulario.controls.subdominio.setValue(normalizarSubdominio(nome));
      });
  }

  async criar(): Promise<void> {
    if (this.enviando()) {
      return;
    }

    this.formulario.markAllAsTouched();
    this.formulario.updateValueAndValidity();

    const resultado = criarSalaoSchema.safeParse(this.formulario.getRawValue());

    if (!resultado.success) {
      aplicarErrosZodNoFormulario({
        formulario: this.formulario,
        issues: resultado.error.issues,
      });
      this.feedbackFormulario.avisarCamposInvalidos({
        container: this.elementRef.nativeElement,
      });
      return;
    }

    this.enviando.set(true);
    this.erroGeral.set(null);
    this.sugestoesSubdominio.set([]);

    try {
      await this.onboardingService.criar(resultado.data);
    } catch (error) {
      this.enviando.set(false);

      if (!(error instanceof ApiError)) {
        throw error;
      }

      const conflitoSubdominio = this.extrairConflitoSubdominio(error);

      if (conflitoSubdominio) {
        this.sugestoesSubdominio.set(conflitoSubdominio.sugestoes);
        this.feedbackFormulario.avisarCamposInvalidos({
          container: this.elementRef.nativeElement,
          mensagem: 'Este link já está em uso. Escolha outro para continuar.',
        });
        return;
      }

      this.erroGeral.set(error.message);
      void this.toastService.erro(error.message).catch(() => {});
      return;
    }

    this.contaService.limparCache();
    await this.toastService.sucesso('Salão criado!');
    await this.router.navigate(['/painel/primeiros-passos'], {
      queryParams: { sucesso: 'true' },
      replaceUrl: true,
    });
    this.enviando.set(false);
  }

  async sair(): Promise<void> {
    if (this.saindo() || !(await this.confirmarSaida())) {
      return;
    }

    this.saindo.set(true);
    try {
      await this.authService.logout();
    } finally {
      this.saindo.set(false);
    }
  }

  private async confirmarSaida(): Promise<boolean> {
    const alerta = await this.alertController.create({
      header: 'Sair da conta',
      message: 'Para continuar o cadastro, você vai precisar entrar de novo.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Sair', role: 'confirm' },
      ],
    });

    await alerta.present();
    const { role } = await alerta.onDidDismiss();

    return role === 'confirm';
  }

  async buscarCep(cep: string): Promise<void> {
    const consulta = ++this.consultaCep;
    this.buscandoCep.set(true);
    this.erroCep.set(null);

    try {
      const resultado = await this.cepService.buscarPorCep(cep);

      if (this.formulario.controls.cep.value !== cep) {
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

      this.formulario.patchValue({
        logradouro: resultado.endereco.logradouro,
        bairro: resultado.endereco.bairro,
        cidade: resultado.endereco.cidade,
        uf: resultado.endereco.uf,
      });
    } finally {
      if (consulta === this.consultaCep) {
        this.buscandoCep.set(false);
      }
    }
  }

  aoEditarSubdominio(): void {
    this.subdominioEditadoManualmente = true;
    this.sugestoesSubdominio.set([]);
  }

  usarSugestao(sugestao: string): void {
    this.subdominioEditadoManualmente = true;
    const controle = this.formulario.controls.subdominio;
    controle.setValue(sugestao);
    controle.markAsTouched();
    controle.updateValueAndValidity();
    this.sugestoesSubdominio.set([]);
  }

  private extrairConflitoSubdominio(error: ApiError) {
    if (error.status !== 409) {
      return null;
    }

    const resultado = subdominioIndisponivelSchema.safeParse(error.body);

    return resultado.success ? resultado.data : null;
  }
}
