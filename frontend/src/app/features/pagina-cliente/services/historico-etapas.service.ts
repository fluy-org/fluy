import { Injectable, signal } from '@angular/core';

const CHAVE_ETAPA = 'etapaPaginaCliente';
const ESPERA_MAXIMA_RECUO_MS = 1_000;

// As etapas do agendamento são uma tela só. Cada uma ganha uma entrada no
// histórico, com o mesmo endereço, para o voltar do celular desfazer uma etapa
// em vez de sair da página.
@Injectable()
export class HistoricoEtapasService {
  private readonly _voltarPara = signal<{ profundidade: number } | null>(null);
  readonly voltarPara = this._voltarPara.asReadonly();

  private alvo = 0;
  private caminho: string | null = null;
  private recuo: Promise<void> | null = null;
  private concluirRecuo: (() => void) | null = null;

  sincronizar(profundidade: number): void {
    this.caminho = window.location.pathname;
    this.alvo = profundidade;
    this.ajustar();
  }

  // Tira as etapas do histórico antes de ir para outra página: ao voltar dela,
  // a cliente cai no início, e não em etapas que já terminaram.
  async recolher(): Promise<void> {
    this.sincronizar(0);
    if (!this.recuo) return;

    await this.recuo;
    // O roteador reage ao mesmo evento em um setTimeout e cancelaria a navegação
    // pedida antes dele. A ordem entre os dois não é garantida: espera dois.
    await this.proximaTarefa();
    await this.proximaTarefa();
  }

  aoNavegarNoHistorico(): void {
    if (this.concluirRecuo) {
      this.concluirRecuo();
      return;
    }

    if (window.location.pathname !== this.caminho) return;

    const profundidade = this.profundidadeNoHistorico();
    if (profundidade < this.alvo) {
      this._voltarPara.set({ profundidade });
    } else {
      // Avançar não reabre etapa: os dados dela podem ter mudado.
      this.ajustar();
    }
  }

  private proximaTarefa(): Promise<void> {
    return new Promise((resolver) => setTimeout(resolver));
  }

  private ajustar(): void {
    if (this.recuo || window.location.pathname !== this.caminho) return;

    const atual = this.profundidadeNoHistorico();

    if (atual > this.alvo) {
      this.recuar(atual - this.alvo);
      return;
    }

    for (let etapa = atual + 1; etapa <= this.alvo; etapa++) {
      // O estado do Angular precisa continuar na entrada para o roteador.
      window.history.pushState(
        { ...this.estadoAtual(), [CHAVE_ETAPA]: etapa },
        '',
      );
    }
  }

  // history.go é assíncrono: até terminar, novos pedidos só mudam o alvo.
  private recuar(etapas: number): void {
    this.recuo = new Promise<void>((resolver) => {
      const concluir = (atingido: boolean) => {
        clearTimeout(limite);
        this.concluirRecuo = null;
        this.recuo = null;
        if (atingido) this.ajustar();
        resolver();
      };
      const limite = setTimeout(() => concluir(false), ESPERA_MAXIMA_RECUO_MS);
      this.concluirRecuo = () => concluir(true);
    });
    window.history.go(-etapas);
  }

  private profundidadeNoHistorico(): number {
    const etapa = this.estadoAtual()[CHAVE_ETAPA];
    return typeof etapa === 'number' ? etapa : 0;
  }

  private estadoAtual(): Record<string, unknown> {
    return (window.history.state as Record<string, unknown> | null) ?? {};
  }
}
