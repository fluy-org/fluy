export class LimitadorConcorrencia {
  private ativas = 0;
  private readonly fila: (() => void)[] = [];

  constructor(private readonly limite: number) {}

  async executar<T>(
    tarefa: (contexto: { esperou: boolean }) => Promise<T>,
  ): Promise<T> {
    const esperou = this.ativas >= this.limite;

    if (esperou) {
      await new Promise<void>((liberar) => this.fila.push(liberar));
    } else {
      this.ativas += 1;
    }

    try {
      return await tarefa({ esperou });
    } finally {
      const proxima = this.fila.shift();

      // A vaga passa direto para a próxima, sem abrir espaço para quem chegar
      // no meio.
      if (proxima) {
        proxima();
      } else {
        this.ativas -= 1;
      }
    }
  }
}
