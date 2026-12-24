import { drizzle } from 'drizzle-orm/node-postgres';
import { schema } from '@fluy/schema';
import { NotificacaoCelularRepository } from '@/modules/notificacao-celular/notificacao-celular.repository';

jest.mock('@/database/database.provider', () => ({
  DATABASE: Symbol('DATABASE'),
}));

describe('NotificacaoCelularRepository', () => {
  const query = jest.fn();
  const repository = new NotificacaoCelularRepository(
    drizzle({ query } as never, { schema }),
  );
  const escopo = { salaoId: 'salao-1', usuarioSalaoId: 'usuario-1' };
  const endereco = 'https://fcm.googleapis.com/a';
  const ultimaQuery = () => {
    const [{ text }, params] = query.mock.calls[0] as [
      { text: string },
      unknown[],
    ];
    return { text, params };
  };

  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [] });
  });

  it.each([
    ['listarAparelhos', () => repository.listarAparelhos(escopo)],
    [
      'possuiAparelho',
      () => repository.possuiAparelho({ ...escopo, endereco }),
    ],
    [
      'removerAparelho',
      () => repository.removerAparelho({ ...escopo, endereco }),
    ],
    [
      'buscarAparelho',
      () => repository.buscarAparelho({ ...escopo, endereco }),
    ],
    ['buscarPreferencias', () => repository.buscarPreferencias(escopo)],
  ])('%s filtra pelo salão e pela conta', async (_nome, executar) => {
    await executar();

    const { text, params } = ultimaQuery();
    const filtro = text.slice(text.indexOf(' where '));
    expect(filtro).toContain('"salao_id" = $');
    expect(filtro).toContain('"usuario_salao_id" = $');
    expect(params).toEqual(expect.arrayContaining(['salao-1', 'usuario-1']));
  });

  it('troca o dono e as chaves do aparelho em um único comando', async () => {
    await repository.substituirAparelho({
      ...escopo,
      endereco,
      chaves: { p256dh: 'p', auth: 'a' },
    });

    const comandos = (query.mock.calls as [string | { text: string }][]).map(
      ([comando]) => (typeof comando === 'string' ? comando : comando.text),
    );
    const text = comandos.find((comando) => comando.startsWith('insert'))!;
    const conflito = text.slice(text.indexOf('on conflict ("endereco")'));
    for (const coluna of [
      'salao_id',
      'usuario_salao_id',
      'chave_p256dh',
      'chave_auth',
    ]) {
      expect(conflito).toContain(`"${coluna}" = $`);
    }
  });

  it('descarta os mais antigos da conta na mesma transação, menos o recém-ativado', async () => {
    await repository.substituirAparelho({
      ...escopo,
      endereco,
      chaves: { p256dh: 'p', auth: 'a' },
    });

    const chamadas = query.mock.calls as [
      string | { text: string },
      unknown[]?,
    ][];
    const comandos = chamadas.map(([comando]) =>
      typeof comando === 'string' ? comando : comando.text,
    );
    expect(comandos.map((comando) => comando.split(' ')[0])).toEqual([
      'begin',
      'select',
      'insert',
      'delete',
      'commit',
    ]);
    expect(comandos[1]).toContain('for no key update');
    expect(comandos[3]).toContain('"atualizado_em" desc');
    const filtro = ['salao-1', 'usuario-1', endereco];
    expect(chamadas[3][1]).toEqual([...filtro, ...filtro, 9]);
  });

  it('só remove o aparelho morto se dono e chaves forem os mesmos', async () => {
    await repository.removerAparelhoMorto({
      id: 'aparelho-1',
      salao_id: 'salao-1',
      usuario_salao_id: 'usuario-1',
      endereco,
      chave_p256dh: 'p',
      chave_auth: 'a',
      criado_em: new Date(),
      atualizado_em: new Date(),
    });

    expect(ultimaQuery().params).toEqual([
      'aparelho-1',
      'salao-1',
      'usuario-1',
      'p',
      'a',
    ]);
  });

  it('altera só as opções enviadas', async () => {
    await repository.atualizarPreferencias({
      ...escopo,
      dados: { cancelamentos: false },
    });

    const { text } = ultimaQuery();
    const alteracao = text.slice(
      text.indexOf('do update set'),
      text.indexOf(' where '),
    );
    expect(alteracao).toContain('"cancelamentos" = $');
    expect(alteracao).not.toMatch(
      /novos_agendamentos|proximo_atendimento|antecedencia_min|lembretes_do_dia/,
    );
  });
});
