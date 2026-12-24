import { Injectable } from '@angular/core';
import type { AtivacaoAparelho } from '@app/features/salao/notificacoes-celular/contracts';

const CHAVE_ATIVACAO = 'fluy:notificacoes-celular:ativacao';

// Guarda quem ativou este aparelho. Sem armazenamento, só se perde o religamento
// automático: nada aqui pode impedir de ativar ou de sair da conta.
@Injectable({ providedIn: 'root' })
export class AtivacaoAparelhoService {
  buscar(): AtivacaoAparelho | null {
    try {
      const dados: Partial<AtivacaoAparelho> | null = JSON.parse(
        localStorage.getItem(CHAVE_ATIVACAO) ?? 'null',
      );

      return dados?.usuarioId && dados.endereco
        ? { usuarioId: dados.usuarioId, endereco: dados.endereco }
        : null;
    } catch {
      return null;
    }
  }

  guardar(ativacao: AtivacaoAparelho): void {
    try {
      localStorage.setItem(CHAVE_ATIVACAO, JSON.stringify(ativacao));
    } catch {
      return;
    }
  }

  esquecer(): void {
    try {
      localStorage.removeItem(CHAVE_ATIVACAO);
    } catch {
      return;
    }
  }
}
