import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  effect,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonButton,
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

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    IonButton,
    IonContent,
    IonHeader,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage implements AfterViewInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly contaService = inject(ContaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('clerkSignInHost')
  private clerkSignInHost?: ElementRef<HTMLDivElement>;

  private loginMontado = false;
  private direcionandoConta = false;

  readonly verificandoConta = signal(false);
  readonly erroConsultaConta = signal(false);
  readonly saindo = signal(false);
  readonly errorMessage = signal('');
  readonly falhaAoMontar = signal(false);

  constructor() {
    effect(() => {
      // Ao autenticar no componente embutido do Clerk (ou retornar logado), verifica a conta local.
      if (this.authService.isAuthenticated() && !this.direcionandoConta) {
        this.direcionandoConta = true;
        this.desmontarFormularioLogin();
        void this.direcionarContaAutenticada();
      }
    });
  }

  ngAfterViewInit(): void {
    if (this.authService.isAuthenticated()) {
      return;
    }

    this.montarFormularioLogin();
  }

  ngOnDestroy(): void {
    this.desmontarFormularioLogin();
  }

  async tentarNovamente(): Promise<void> {
    if (this.verificandoConta() || this.saindo()) {
      return;
    }

    if (!this.authService.isAuthenticated()) {
      await this.sair();
      return;
    }

    this.direcionandoConta = true;
    await this.direcionarContaAutenticada();
  }

  async sair(): Promise<void> {
    if (this.saindo()) {
      return;
    }

    this.saindo.set(true);

    try {
      await this.authService.logout({ redirecionarParaLogin: false });
      this.errorMessage.set('');
      this.erroConsultaConta.set(false);
      this.direcionandoConta = false;
      this.cdr.detectChanges();
      this.montarFormularioLogin();
    } catch {
      this.errorMessage.set('Não foi possível encerrar a sessão. Tente novamente.');
    } finally {
      this.saindo.set(false);
    }
  }

  // O Clerk só é carregado na abertura do app, e o app instalado não tem
  // botão de recarregar.
  recarregarPagina(): void {
    window.location.reload();
  }

  private montarFormularioLogin(): void {
    const host = this.clerkSignInHost?.nativeElement;
    if (!host) {
      return;
    }

    const montado = this.authService.montarLogin({
      container: host,
      returnUrl: this.returnUrl,
    });
    if (!montado) {
      this.errorMessage.set(
        'Não foi possível carregar o login. Verifique sua conexão.',
      );
      this.falhaAoMontar.set(true);
      return;
    }

    this.loginMontado = true;
  }

  private desmontarFormularioLogin(): void {
    if (!this.loginMontado || !this.clerkSignInHost) {
      return;
    }

    this.authService.desmontarLogin(this.clerkSignInHost.nativeElement);
    this.loginMontado = false;
  }

  private async direcionarContaAutenticada(): Promise<void> {
    this.verificandoConta.set(true);
    this.erroConsultaConta.set(false);
    this.errorMessage.set('');

    try {
      const conta = await this.contaService.consultarAtual();

      // Uma conta sem vinculo com salao deve concluir o onboarding antes de acessar o painel.
      const destino =
        conta.estado === 'sem-salao' ? '/onboarding' : this.returnUrl;

      await this.router.navigateByUrl(destino, { replaceUrl: true });
    } catch (error) {
      // O 404 significa que o Clerk autenticou, mas o usuario ainda nao foi materializado na API.
      if (error instanceof ApiError && error.status === 404) {
        await this.router.navigate(['/concluir-cadastro'], {
          replaceUrl: true,
        });
        return;
      }

      this.errorMessage.set(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível verificar sua conta. Tente novamente.',
      );
      this.erroConsultaConta.set(true);
      this.verificandoConta.set(false);
      this.direcionandoConta = false;
    }
  }

  private get returnUrl(): string {
    const value = this.route.snapshot.queryParamMap.get('returnUrl');
    return value === '/painel' || value?.startsWith('/painel/')
      ? value
      : '/painel/agenda';
  }
}
