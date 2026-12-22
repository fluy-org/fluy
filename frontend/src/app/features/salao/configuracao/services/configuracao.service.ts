import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type {
  AtualizarConfiguracaoSalaoDto,
  AtualizarPagamentosSalaoDto,
  AtualizarSalaoDto,
  ConfiguracaoSalaoResponseDto,
  PagamentosSalaoResponseDto,
  SalaoResponseDto,
} from '@fluy/schema';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ConfiguracaoService {
  private http = inject(HttpClient);
  private readonly _configuracao = signal<ConfiguracaoSalaoResponseDto | null>(
    null,
  );
  private readonly _pagamentos = signal<PagamentosSalaoResponseDto | null>(null);
  readonly pagamentos = this._pagamentos.asReadonly();
  readonly configuracao = this._configuracao.asReadonly();

  async getPagamentos(): Promise<PagamentosSalaoResponseDto> {
    const dados = await firstValueFrom(
      this.http.get<PagamentosSalaoResponseDto>(
        '/salao/configuracao/pagamentos',
      ),
    );
    this._pagamentos.set(dados);
    return dados;
  }

  async updatePagamentos(
    dados: AtualizarPagamentosSalaoDto,
  ): Promise<PagamentosSalaoResponseDto> {
    const atualizado = await firstValueFrom(
      this.http.put<PagamentosSalaoResponseDto>(
        '/salao/configuracao/pagamentos',
        dados,
      ),
    );
    this._pagamentos.set(atualizado);
    return atualizado;
  }

  async getEntidade(): Promise<ConfiguracaoSalaoResponseDto> {
    const configuracao = await firstValueFrom(
      this.http.get<ConfiguracaoSalaoResponseDto>('/salao/configuracao'),
    );

    this._configuracao.set(configuracao);
    return configuracao;
  }

  getSalaoAtual(): Promise<SalaoResponseDto> {
    return firstValueFrom(this.http.get<SalaoResponseDto>('/saloes/eu'));
  }

  updateSalaoAtual(dados: AtualizarSalaoDto): Promise<SalaoResponseDto> {
    return firstValueFrom(
      this.http.put<SalaoResponseDto>('/saloes/eu', dados),
    );
  }

  async updateEntidade(
    dados: AtualizarConfiguracaoSalaoDto,
  ): Promise<ConfiguracaoSalaoResponseDto> {
    const configuracaoAtualizada = await firstValueFrom(
      this.http.put<ConfiguracaoSalaoResponseDto>(
        '/salao/configuracao',
        dados,
      ),
    );

    // Atualiza o estado com o retorno completo do backend, sem fazer outro GET.
    this._configuracao.set(configuracaoAtualizada);
    return configuracaoAtualizada;
  }
}
