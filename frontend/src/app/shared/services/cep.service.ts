import { HttpBackend, HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { ResultadoBuscaCep } from '@app/shared/contracts';
import { normalizarCep } from '@app/shared/utils/salao-utils';

type RespostaViaCep = {
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
};

@Injectable({
  providedIn: 'root',
})
export class CepService {
  // HttpBackend ignora os interceptors internos (não envia JWT para o ViaCEP).
  private http = new HttpClient(inject(HttpBackend));

  async buscarPorCep(cep: string): Promise<ResultadoBuscaCep> {
    const cepLimpo = normalizarCep(cep);

    if (cepLimpo.length !== 8) {
      return { status: 'nao_encontrado' };
    }

    try {
      const resposta = await firstValueFrom(
        this.http
          .get<RespostaViaCep>(`https://viacep.com.br/ws/${cepLimpo}/json/`)
          .pipe(timeout(5000)),
      );

      if (resposta.erro) {
        return { status: 'nao_encontrado' };
      }

      return {
        status: 'encontrado',
        endereco: {
          logradouro: resposta.logradouro ?? '',
          bairro: resposta.bairro ?? '',
          cidade: resposta.localidade ?? '',
          uf: resposta.uf ?? '',
        },
      };
    } catch {
      return { status: 'erro' };
    }
  }
}
