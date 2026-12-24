jest.mock('@/database/database.provider', () => ({
  DATABASE: Symbol('DATABASE'),
}));

import { drizzle } from 'drizzle-orm/node-postgres';
import { schema } from '@fluy/schema';
import { ProximoAtendimentoRepository } from '@/modules/proximo-atendimento/proximo-atendimento.repository';

// O comportamento da regra é provado em `proximo-atendimento.integracao`, que
// exige banco. Aqui, sem banco, nenhuma condição some sem alguém perceber.
describe('ProximoAtendimentoRepository', () => {
  const query = jest.fn();
  const repository = new ProximoAtendimentoRepository(
    drizzle({ query } as never, { schema }),
  );
  const momentoDoAviso =
    '"agendamento"."inicio_em" - make_interval(mins => coalesce("preferencia_notificacao"."antecedencia_min", <30>))';
  let comando: string;
  let reserva: string;
  let leitura: string;

  beforeAll(async () => {
    query.mockResolvedValue({ rows: [] });
    await repository.reservarEnvios({
      agora: new Date('2030-01-10T16:30:00Z'),
      limite: 100,
    });
    const [{ text }, params] = query.mock.calls[0] as [
      { text: string },
      unknown[],
    ];
    comando = text.replace(
      /\$(\d+)/g,
      (_marcador, numero: string) => `<${String(params[Number(numero) - 1])}>`,
    );
    [reserva, leitura] = comando.split(' returning ');
  });

  it('escolhe e reserva em um único comando, sem repetir', () => {
    expect(query).toHaveBeenCalledTimes(1);
    expect(reserva).toMatch(
      /^with "reservado" as \(insert into "envio_proximo_atendimento" .* select /,
    );
    expect(reserva).toMatch(/ on conflict do nothing$/);
    expect(leitura).toContain(' from "reservado" ');
  });

  it.each([
    ['só o estado agendado', '"agendamento"."estado" = <agendado>'],
    [
      'só o que ainda não começou',
      '"agendamento"."inicio_em" > <2030-01-10T16:30:00.000Z>',
    ],
    [
      'no máximo a maior antecedência',
      '"agendamento"."inicio_em" <= <2030-01-10T18:30:00.000Z>',
    ],
    [
      'a antecedência da pessoa, ou 30 min',
      `${momentoDoAviso} <= <2030-01-10T16:30:00.000Z>::timestamptz`,
    ],
    [
      'a opção ligada, ou o padrão',
      'and coalesce("preferencia_notificacao"."proximo_atendimento", <true>)',
    ],
    [
      'ao menos um aparelho da pessoa no salão',
      'and exists (select "id" from "aparelho_notificacao" where ("aparelho_notificacao"."usuario_salao_id" = "usuario_salao"."id" and "aparelho_notificacao"."salao_id" = "agendamento"."salao_id"))',
    ],
    [
      'remarcado dispensa a regra de cima da hora',
      '(exists (select "id" from "evento_agendamento" where ("evento_agendamento"."agendamento_id" = "agendamento"."id" and "evento_agendamento"."tipo" = <remarcado>)) or (',
    ],
    [
      'criado antes do momento do aviso',
      `"agendamento"."criado_em" <= ${momentoDoAviso}`,
    ],
    [
      'não foi pago depois do momento do aviso',
      `and not exists (select "id" from "cobranca_gateway" where ("cobranca_gateway"."agendamento_id" = "agendamento"."id" and "cobranca_gateway"."salao_id" = "agendamento"."salao_id" and "cobranca_gateway"."confirmada_em" > ${momentoDoAviso}))`,
    ],
    [
      'não foi avisado neste horário',
      'and not exists (select "id" from "envio_proximo_atendimento" where ("envio_proximo_atendimento"."agendamento_id" = "agendamento"."id" and "envio_proximo_atendimento"."usuario_salao_id" = "usuario_salao"."id" and "envio_proximo_atendimento"."inicio_em" = "agendamento"."inicio_em" and "envio_proximo_atendimento"."salao_id" = "agendamento"."salao_id"))',
    ],
    [
      'ordem estável e lote limitado',
      'order by "agendamento"."inicio_em" asc, "agendamento"."id" asc, "usuario_salao"."id" asc limit <100>',
    ],
  ])('reserva exige: %s', (_nome, condicao) => {
    expect(reserva).toContain(condicao);
  });

  it('amarra o salão ao escolher as pessoas e suas preferências', () => {
    expect(reserva).toContain(
      'inner join "usuario_salao" on "usuario_salao"."salao_id" = "agendamento"."salao_id"',
    );
    expect(reserva).toContain(
      'left join "preferencia_notificacao" on ("preferencia_notificacao"."usuario_salao_id" = "usuario_salao"."id" and "preferencia_notificacao"."salao_id" = "agendamento"."salao_id")',
    );
  });

  it.each(['agendamento', 'cliente', 'procedimento'])(
    'lê %s apenas do salão da reserva',
    (tabela) => {
      expect(leitura).toContain(
        `and "${tabela}"."salao_id" = "reservado"."salao_id")`,
      );
    },
  );
});
