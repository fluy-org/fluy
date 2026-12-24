jest.mock('@/database/database.provider', () => ({
  DATABASE: Symbol('DATABASE'),
}));

import type { Database } from '@/database/database.provider';
import { ClienteRepository } from '@/modules/cliente/cliente.repository';

const DIA_MS = 24 * 60 * 60 * 1000;
const cadastro = { id: 'cliente-1', salao_id: 'salao-1', removido_em: null };

function criarCenario({
  selects,
  inserts,
}: {
  selects: unknown[][];
  inserts: unknown[][];
}) {
  const valoresInseridos: Record<string, unknown>[] = [];
  const encadear = (resultado: unknown[]): unknown =>
    new Proxy(
      {},
      {
        get: (_alvo, propriedade) => {
          if (propriedade === 'then') {
            const promessa = Promise.resolve(resultado);
            return promessa.then.bind(promessa) as Promise<unknown[]>['then'];
          }
          return (argumento: Record<string, unknown>) => {
            if (propriedade === 'values') valoresInseridos.push(argumento);
            return encadear(resultado);
          };
        },
      },
    );
  const tx = {
    select: () => encadear(selects.shift() ?? []),
    insert: () => encadear(inserts.shift() ?? []),
  };
  const database = {
    transaction: (executar: (tx: unknown) => unknown) => executar(tx),
  } as unknown as Database;

  return { repository: new ClienteRepository(database), valoresInseridos };
}

const identificacao = {
  salaoId: 'salao-1',
  dados: {
    nome: 'Ana',
    whatsapp: '+5511900000000',
    credencial: 'credencial-1',
    consentimento_privacidade: true as const,
  },
};

describe('ClienteRepository: identificação pública', () => {
  it('verifica a sessão de quem criou o cadastro', async () => {
    const { repository } = criarCenario({
      selects: [[], []],
      inserts: [[cadastro], [{ id: 'sessao-1' }]],
    });

    const { resultado } =
      await repository.identificarPublicamente(identificacao);

    expect(resultado?.verificada).toBe(true);
  });

  it('não verifica quem perdeu a disputa pelo mesmo WhatsApp', async () => {
    const { repository, valoresInseridos } = criarCenario({
      selects: [[], [cadastro], []],
      inserts: [[], [{ id: 'sessao-2' }]],
    });

    const { resultado } =
      await repository.identificarPublicamente(identificacao);

    expect(resultado?.verificada).toBe(false);
    expect(valoresInseridos.at(-1)?.verificada_em).toBeNull();
  });

  it('mantém a verificação da sessão ativa do mesmo aparelho', async () => {
    const { repository } = criarCenario({
      selects: [
        [cadastro],
        [
          {
            salaoId: 'salao-1',
            clienteId: 'cliente-1',
            verificadaEm: new Date(),
            revogadaEm: null,
            expiraEm: new Date(Date.now() + DIA_MS),
          },
        ],
      ],
      inserts: [[{ id: 'sessao-1' }]],
    });

    const { resultado } =
      await repository.identificarPublicamente(identificacao);

    expect(resultado?.verificada).toBe(true);
  });

  it.each([
    ['revogada', new Date(), new Date(Date.now() + DIA_MS)],
    ['expirada', null, new Date(Date.now() - DIA_MS)],
  ])(
    'não reaproveita a credencial de uma sessão %s',
    async (_situacao, revogadaEm, expiraEm) => {
      const { repository, valoresInseridos } = criarCenario({
        selects: [
          [cadastro],
          [
            {
              salaoId: 'salao-1',
              clienteId: 'cliente-1',
              verificadaEm: new Date(),
              revogadaEm,
              expiraEm,
            },
          ],
        ],
        inserts: [],
      });

      await expect(
        repository.identificarPublicamente(identificacao),
      ).resolves.toEqual({ conflitoCredencial: true });
      expect(valoresInseridos).toHaveLength(0);
    },
  );
});
