import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Clerk } from '@clerk/clerk-js';
import { ptBR } from '@clerk/localizations';
import type {
  CadastroPorConvitePreparado,
  ConcluirCadastroPorConviteInput,
} from '@app/features/auth/contracts';
import { ContaService } from '@app/features/auth/services/conta.service';
import { NotificacoesCelularService } from '@app/features/salao/notificacoes-celular/services/notificacoes-celular.service';
import { environment } from '../../../../environments/environment';
import { loadClerkUi } from './clerk-ui.loader';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private router = inject(Router);
  private contaService = inject(ContaService);
  private notificacoesCelularService = inject(NotificacoesCelularService);
  private clerk: Clerk | null = null;
  private emailConvitePreparado: string | null = null;
  private unsubscribeFromClerk: (() => void) | null = null;

  private inicializacao: Promise<void> | null = null;
  private saidaEmAndamento = false;

  readonly isAuthenticated = signal(false);

  initialize(): Promise<void> {
    this.inicializacao ??= this.carregarClerk();
    return this.inicializacao;
  }

  private async carregarClerk(): Promise<void> {
    this.unsubscribeFromClerk?.();
    this.unsubscribeFromClerk = null;

    if (!environment.clerkPublishableKey) {
      this.isAuthenticated.set(false);
      return;
    }

    const proxyUrl = environment.clerkProxyUrl?.trim() || undefined;

    try {
      this.clerk = new Clerk(
        environment.clerkPublishableKey,
        proxyUrl ? { proxyUrl } : undefined,
      );
      await this.clerk.load({
        localization: ptBR,
        ui: await loadClerkUi({
          publishableKey: environment.clerkPublishableKey,
          proxyUrl,
        }),
      });
      this.syncAuthentication();
      this.unsubscribeFromClerk = this.clerk.addListener(() =>
        this.syncAuthentication(),
      );
    } catch (error) {
      this.clerk = null;
      this.isAuthenticated.set(false);
      console.error('Falha ao inicializar o Clerk.', error);
    }
  }

  async getToken(): Promise<string | null> {
    return this.clerk?.session?.getToken() ?? null;
  }

  montarLogin(input: {
    container: HTMLDivElement;
    returnUrl: string;
  }): boolean {
    if (!this.clerk) {
      return false;
    }

    const retornoLogin = `/login?returnUrl=${encodeURIComponent(input.returnUrl)}`;

    this.clerk.mountSignIn(input.container, {
      routing: 'hash',
      fallbackRedirectUrl: retornoLogin,
      forceRedirectUrl: retornoLogin,
      signUpUrl: '/convite',
    });

    return true;
  }

  desmontarLogin(container: HTMLDivElement): void {
    this.clerk?.unmountSignIn(container);
  }

  async prepararCadastroPorConvite(
    ticket: string,
  ): Promise<CadastroPorConvitePreparado> {
    const signUpResource = this.getClerk().client?.signUp;

    if (!signUpResource) {
      throw new Error(
        'O serviço de autenticação ainda não está pronto para validar o convite.',
      );
    }

    const signUp = await signUpResource.create({
      strategy: 'ticket',
      ticket,
    });

    if (!signUp.emailAddress) {
      throw new Error('O convite não definiu um e-mail para o cadastro.');
    }

    this.emailConvitePreparado = normalizarEmail(signUp.emailAddress);

    return { email: signUp.emailAddress };
  }

  async concluirCadastroPorConvite(
    input: ConcluirCadastroPorConviteInput,
  ): Promise<void> {
    const clerk = this.getClerk();
    const signUpResource = clerk.client?.signUp;

    if (!signUpResource || !this.emailConvitePreparado) {
      throw new Error('O convite precisa ser validado novamente.');
    }

    this.validarEmailDoConvite(signUpResource.emailAddress);

    const signUp = await signUpResource.update({
      firstName: input.nome.trim(),
      lastName: input.sobrenome.trim(),
      password: input.senha,
    });

    this.validarEmailDoConvite(signUp.emailAddress);

    if (signUp.status !== 'complete' || !signUp.createdSessionId) {
      throw new Error('Ainda faltam informações para concluir o cadastro.');
    }

    await clerk.setActive({ session: signUp.createdSessionId });
    this.emailConvitePreparado = null;
    this.syncAuthentication();
  }

  async logout(input?: { redirecionarParaLogin?: boolean }): Promise<void> {
    this.saidaEmAndamento = true;

    try {
      // Antes do signOut: o servidor só desliga o aparelho com a sessão válida.
      await this.notificacoesCelularService.desligarAoSair();
      await this.clerk?.signOut();
      this.emailConvitePreparado = null;
      this.contaService.limparCache();
      this.notificacoesCelularService.limpar();
      this.isAuthenticated.set(false);

      if (input?.redirecionarParaLogin !== false) {
        await this.router.navigate(['/login']);
      }
    } finally {
      this.saidaEmAndamento = false;
    }
  }

  handleUnauthorized(): void {
    // Quem pediu a saída decide para onde a pessoa vai.
    if (this.saidaEmAndamento) {
      return;
    }

    this.contaService.limparCache();
    this.notificacoesCelularService.limpar();
    this.isAuthenticated.set(false);

    // Ao abrir o app por uma notificação, a rota pedida ainda está carregando.
    const destino =
      this.router.currentNavigation()?.extractedUrl.toString() ??
      this.router.url;

    if (
      this.router.url.startsWith('/login') ||
      destino.startsWith('/login')
    ) {
      return;
    }

    void this.router.navigate(['/login'], {
      queryParams: destino.startsWith('/painel/')
        ? { returnUrl: destino }
        : undefined,
    });
  }

  private getClerk(): Clerk {
    if (!this.clerk) {
      throw new Error('Serviço de autenticação não configurado.');
    }

    return this.clerk;
  }

  private syncAuthentication(): void {
    this.isAuthenticated.set(this.clerk?.isSignedIn ?? false);
  }

  private validarEmailDoConvite(email: string | null): void {
    if (!email || normalizarEmail(email) !== this.emailConvitePreparado) {
      throw new Error(
        'A identidade do cadastro não corresponde ao e-mail convidado.',
      );
    }
  }
}

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}
