import { Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ConfiguracaoService } from './configuracao.service';

describe('Configuração de pagamentos', () => {
  const dados = {
    receber_pelo_site: false,
    modalidade_cobranca_online: 'sinal' as const,
    pagamento_online_obrigatorio: true,
    forma_pagamento_offline: 'no_salao' as const,
  };
  const resposta = {
    ...dados,
    pagamento_configurado_em: '2030-01-01T00:00:00.000Z',
    provedor_pagamento_ativo: true,
    pix: null,
  };
  let http: jasmine.SpyObj<HttpClient>;
  let service: ConfiguracaoService;
  beforeEach(() => {
    http = jasmine.createSpyObj('HttpClient', ['get', 'put']);
    service = runInInjectionContext(
      Injector.create({ providers: [{ provide: HttpClient, useValue: http }] }),
      () => new ConfiguracaoService(),
    );
  });
  it('consulta e reabre a configuração de pagamentos', async () => {
    http.get.and.returnValue(of(resposta));
    expect(await service.getPagamentos()).toEqual(resposta);
    expect(http.get).toHaveBeenCalledWith(
      '/salao/configuracao/pagamentos',
    );
    expect(service.pagamentos()).toEqual(resposta);
  });
  it('salva com retorno canônico sem novo GET', async () => {
    http.put.and.returnValue(of(resposta));
    await service.updatePagamentos(dados);
    expect(http.put).toHaveBeenCalledWith(
      '/salao/configuracao/pagamentos',
      dados,
    );
    expect(service.pagamentos()).toEqual(resposta);
    expect(http.get).not.toHaveBeenCalled();
  });
  it('erro de salvamento preserva estado anterior e não simula sucesso', async () => {
    http.get.and.returnValue(of(resposta));
    await service.getPagamentos();
    http.put.and.returnValue(throwError(() => new Error('Indisponível')));
    await expectAsync(
      service.updatePagamentos({ ...dados, receber_pelo_site: true }),
    ).toBeRejected();
    expect(service.pagamentos()).toEqual(resposta);
  });
});
