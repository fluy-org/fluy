jest.mock('@/database/database.provider', () => ({
  DATABASE: Symbol('DATABASE'),
}));
jest.mock(
  '@/modules/notificacao-celular/notificacao-celular-envio.service',
  () => ({
    NotificacaoCelularEnvioService: class NotificacaoCelularEnvioService {},
  }),
);
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}));

import { randomUUID } from 'node:crypto';
import { eq, gt, inArray, like } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Client, Pool } from 'pg';
import {
  agendamento,
  aparelhoNotificacao,
  cliente,
  cobrancaGateway,
  envioProximoAtendimento,
  eventoAgendamento,
  preferenciaNotificacao,
  procedimento,
  profissional,
  salao,
  schema,
  usuario,
  usuarioSalao,
  type AntecedenciaProximoAtendimentoMin,
  type EstadoAgendamento,
  type FusoHorarioBrasil,
} from '@fluy/schema';
import type { EnviarNotificacaoCelularInput } from '@/modules/notificacao-celular/contracts';
import type { NotificacaoCelularEnvioService } from '@/modules/notificacao-celular/notificacao-celular-envio.service';
import { ProximoAtendimentoRepository } from '@/modules/proximo-atendimento/proximo-atendimento.repository';
import { ProximoAtendimentoService } from '@/modules/proximo-atendimento/proximo-atendimento.service';

const URL_BANCO = process.env.TESTE_DATABASE_URL;
const HOSTS_PERMITIDOS = ['localhost', '127.0.0.1'];
const PREFIXO = 'teste-proxatd-';
const DOMINIO_EMAIL = '@teste-proxatd.invalid';

// Longe de qualquer dado real: a rotina varre todos os salões.
const INICIO = new Date('2091-03-10T17:00:00Z'); // 14:00 em São Paulo
const INICIO_DA_JANELA = new Date('2091-01-01T00:00:00Z');

type Servidor = ReturnType<typeof criarServidor>;
type SalaoDeTeste = Awaited<ReturnType<typeof criarSalao>>;

// Minutos em relação ao início; negativo é antes.
function aos(minutos: number, ms = 0): Date {
  return new Date(INICIO.getTime() + minutos * 60_000 + ms);
}

function exigirBancoLocal(url: string): void {
  // Pergunta ao driver, e não à URL: `?host=` mudaria o destino.
  const { host } = new Client({ connectionString: url });

  if (!HOSTS_PERMITIDOS.includes(host)) {
    throw new Error('TESTE_DATABASE_URL precisa apontar para localhost.');
  }
}

function criarServidor() {
  const pool = new Pool({ connectionString: URL_BANCO, max: 1 });
  const database = drizzle(pool, { schema });
  const enviar = jest.fn<Promise<void>, [EnviarNotificacaoCelularInput]>(() =>
    Promise.resolve(),
  );
  const estaDisponivel = jest.fn(() => true);
  const service = new ProximoAtendimentoService(
    new ProximoAtendimentoRepository(database),
    { enviar, estaDisponivel } as unknown as NotificacaoCelularEnvioService,
  );

  return {
    pool,
    database,
    estaDisponivel,
    async rodar(agora: Date): Promise<EnviarNotificacaoCelularInput[]> {
      enviar.mockClear();
      await service.processar(() => agora);
      return enviar.mock.calls.map(([input]) => input);
    },
  };
}

let servidorA: Servidor;
let servidorB: Servidor;
let salao1: SalaoDeTeste;
let salao2: SalaoDeTeste;

async function criarSalao({
  rotulo,
  fusoHorario,
  quantidadeUsuarios,
}: {
  rotulo: string;
  fusoHorario: FusoHorarioBrasil;
  quantidadeUsuarios: number;
}) {
  const { database } = servidorA;
  const id = randomUUID();
  const profissionalId = randomUUID();
  const clienteId = randomUUID();
  const procedimentoId = randomUUID();
  const usuarios: string[] = [];

  await database.insert(salao).values({
    id,
    nome: `Teste ${rotulo}`,
    subdominio: `${PREFIXO}${rotulo.toLowerCase()}`,
    contato_whatsapp: '0',
    endereco: 'teste',
    fuso_horario: fusoHorario,
  });
  await database
    .insert(profissional)
    .values({ id: profissionalId, salao_id: id, nome: 'Teste' });
  await database.insert(cliente).values({
    id: clienteId,
    salao_id: id,
    nome: `Ana ${rotulo}`,
    whatsapp: '0',
  });
  await database.insert(procedimento).values({
    id: procedimentoId,
    salao_id: id,
    nome: `Corte ${rotulo}`,
    duracao_min: 30,
    preco: '10.00',
    tipo_sinal: 'fixo',
    valor_sinal: '0.00',
  });

  for (let indice = 0; indice < quantidadeUsuarios; indice += 1) {
    const usuarioId = randomUUID();
    const usuarioSalaoId = randomUUID();
    await database.insert(usuario).values({
      id: usuarioId,
      nome: 'Teste',
      sobrenome: 'Teste',
      email: `${usuarioId}${DOMINIO_EMAIL}`,
    });
    await database.insert(usuarioSalao).values({
      id: usuarioSalaoId,
      usuario_id: usuarioId,
      salao_id: id,
      papel: indice === 0 ? 'dono' : 'funcionario',
    });
    usuarios.push(usuarioSalaoId);
  }

  return { id, profissionalId, clienteId, procedimentoId, usuarios };
}

async function ativarAparelho(
  salaoId: string,
  usuarioSalaoId: string,
): Promise<void> {
  await servidorA.database.insert(aparelhoNotificacao).values({
    salao_id: salaoId,
    usuario_salao_id: usuarioSalaoId,
    endereco: `https://teste-proxatd.invalid/${randomUUID()}`,
    chave_p256dh: 'x',
    chave_auth: 'x',
  });
}

async function escolher({
  salaoId = salao1.id,
  usuarioSalaoId = salao1.usuarios[0],
  antecedencia = 30,
  ligado = true,
}: {
  salaoId?: string;
  usuarioSalaoId?: string;
  antecedencia?: AntecedenciaProximoAtendimentoMin;
  ligado?: boolean;
}): Promise<void> {
  const opcoes = {
    antecedencia_min: antecedencia,
    proximo_atendimento: ligado,
  };
  await servidorA.database
    .insert(preferenciaNotificacao)
    .values({
      salao_id: salaoId,
      usuario_salao_id: usuarioSalaoId,
      ...opcoes,
    })
    .onConflictDoUpdate({
      target: preferenciaNotificacao.usuario_salao_id,
      set: opcoes,
    });
}

async function agendar({
  em = salao1,
  inicio = INICIO,
  criado = aos(-3 * 24 * 60),
  estado = 'agendado',
  quantidade = 1,
}: {
  em?: SalaoDeTeste;
  inicio?: Date;
  criado?: Date;
  estado?: EstadoAgendamento;
  quantidade?: number;
} = {}): Promise<string> {
  const linhas = Array.from({ length: quantidade }, () => ({
    id: randomUUID(),
    salao_id: em.id,
    profissional_id: em.profissionalId,
    cliente_id: em.clienteId,
    procedimento_id: em.procedimentoId,
    inicio_em: inicio,
    duracao_min: 30,
    preco_total: '10.00',
    valor_sinal: '0.00',
    estado,
    criado_em: criado,
  }));
  await servidorA.database.insert(agendamento).values(linhas);

  return linhas[0].id;
}

async function remarcar(id: string, inicio: Date): Promise<void> {
  await servidorA.database
    .update(agendamento)
    .set({ inicio_em: inicio })
    .where(eq(agendamento.id, id));
  await servidorA.database
    .insert(eventoAgendamento)
    .values({ agendamento_id: id, tipo: 'remarcado' });
}

async function confirmarPagamento(id: string, em: Date): Promise<void> {
  await servidorA.database.insert(cobrancaGateway).values({
    salao_id: salao1.id,
    agendamento_id: id,
    idempotency_key: `${PREFIXO}${randomUUID()}`,
    valor: '10.00',
    metodo: 'pix',
    status: 'confirmada',
    confirmada_em: em,
  });
}

async function contarReservas(): Promise<number> {
  return servidorA.database.$count(
    envioProximoAtendimento,
    inArray(envioProximoAtendimento.salao_id, [salao1.id, salao2.id]),
  );
}

function saloesDeTeste() {
  return servidorA.database
    .select({ id: salao.id })
    .from(salao)
    .where(like(salao.subdominio, `${PREFIXO}%`));
}

// Eventos e reservas de envio caem em cascata com o agendamento.
async function limparCenario(): Promise<void> {
  const { database } = servidorA;
  for (const tabela of [
    cobrancaGateway,
    agendamento,
    aparelhoNotificacao,
    preferenciaNotificacao,
  ]) {
    await database
      .delete(tabela)
      .where(inArray(tabela.salao_id, saloesDeTeste()));
  }
}

async function limparTudo(): Promise<void> {
  const { database } = servidorA;
  await limparCenario();
  for (const tabela of [usuarioSalao, cliente, procedimento, profissional]) {
    await database
      .delete(tabela)
      .where(inArray(tabela.salao_id, saloesDeTeste()));
  }
  await database
    .delete(usuario)
    .where(like(usuario.email, `%${DOMINIO_EMAIL}`));
  await database.delete(salao).where(like(salao.subdominio, `${PREFIXO}%`));
}

async function aguardarBloqueio(pid: number): Promise<void> {
  for (let tentativa = 0; tentativa < 200; tentativa += 1) {
    const { rows } = await monitor.query<{ bloqueado: boolean }>(
      'select cardinality(pg_blocking_pids($1)) > 0 as bloqueado',
      [pid],
    );
    if (rows[0].bloqueado) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error('O segundo servidor não esperou pelo primeiro.');
}

let monitor: Pool;

if (!URL_BANCO) {
  // O Jest descarta o `console` de um arquivo todo pulado.
  process.stderr.write(
    'PULADO: regra do próximo atendimento no Postgres. Defina TESTE_DATABASE_URL com um banco local para rodar.\n',
  );
}

(URL_BANCO ? describe : describe.skip)(
  'Próximo atendimento no Postgres (exige TESTE_DATABASE_URL local)',
  () => {
    beforeAll(async () => {
      exigirBancoLocal(URL_BANCO as string);
      servidorA = criarServidor();
      servidorB = criarServidor();
      monitor = new Pool({ connectionString: URL_BANCO, max: 1 });
      // Sobra de uma execução interrompida à força.
      await limparTudo();

      const alheios = await servidorA.database.$count(
        agendamento,
        gt(agendamento.inicio_em, INICIO_DA_JANELA),
      );
      if (alheios > 0) {
        throw new Error('Há agendamentos na janela de teste; nada foi criado.');
      }

      salao1 = await criarSalao({
        rotulo: 'Um',
        fusoHorario: 'America/Sao_Paulo',
        quantidadeUsuarios: 2,
      });
      salao2 = await criarSalao({
        rotulo: 'Dois',
        fusoHorario: 'America/Manaus',
        quantidadeUsuarios: 1,
      });
    }, 20_000);

    beforeEach(async () => {
      await limparCenario();
      await ativarAparelho(salao1.id, salao1.usuarios[0]);
    });

    afterAll(async () => {
      if (!servidorA) {
        return;
      }

      try {
        await limparTudo();
        expect(await saloesDeTeste()).toEqual([]);
      } finally {
        await Promise.all([
          servidorA.pool.end(),
          servidorB?.pool.end(),
          monitor?.end(),
        ]);
      }
    }, 20_000);

    it.each([
      [10, 'em 10 minutos'],
      [30, 'em 30 minutos'],
      [60, 'em 1 hora'],
      [120, 'em 2 horas'],
    ] as const)(
      'com %d min avisa no limite exato, nunca antes nem de novo',
      async (antecedencia, falta) => {
        await escolher({ antecedencia });
        const id = await agendar();

        expect(await servidorA.rodar(aos(-antecedencia, -1))).toEqual([]);
        expect(await contarReservas()).toBe(0);
        expect(await servidorA.rodar(aos(-antecedencia))).toEqual([
          {
            salaoId: salao1.id,
            usuarioSalaoId: salao1.usuarios[0],
            conteudo: expect.objectContaining({
              mensagem: `Corte Um com Ana Um às 14:00, ${falta}`,
              rota: `/painel/agenda/${id}`,
              validadeSegundos: antecedencia * 60,
            }) as unknown,
          },
        ]);
        expect(await servidorA.rodar(aos(-antecedencia + 1))).toEqual([]);
      },
    );

    it('sem escolha salva, avisa com 30 min', async () => {
      await agendar();

      expect(await servidorA.rodar(aos(-30, -1))).toHaveLength(0);
      expect(await servidorA.rodar(aos(-30))).toHaveLength(1);
    });

    it('trocar a antecedência não repete um horário já avisado', async () => {
      await escolher({ antecedencia: 120 });
      await agendar();
      expect(await servidorA.rodar(aos(-120))).toHaveLength(1);

      for (const antecedencia of [10, 30, 60] as const) {
        await escolher({ antecedencia });
        expect(await servidorA.rodar(aos(-antecedencia))).toHaveLength(0);
      }
    });

    it('trocar a antecedência vale para o próximo envio', async () => {
      await escolher({ antecedencia: 10 });
      await agendar();
      expect(await servidorA.rodar(aos(-50))).toHaveLength(0);

      await escolher({ antecedencia: 60 });
      expect(await servidorA.rodar(aos(-50))).toHaveLength(1);
    });

    it.each(['reservado', 'cancelado', 'concluido', 'falta'] as const)(
      '%s não avisa',
      async (estado) => {
        await agendar({ estado });

        expect(await servidorA.rodar(aos(-20))).toHaveLength(0);
        expect(await contarReservas()).toBe(0);
      },
    );

    it('remarcado avisa o horário novo e não repete ao voltar', async () => {
      const id = await agendar();
      expect(await servidorA.rodar(aos(-30))).toHaveLength(1);

      await remarcar(id, aos(180));
      expect(await servidorA.rodar(aos(-29))).toHaveLength(0);
      const [aviso] = await servidorA.rodar(aos(150));
      expect(aviso.conteudo.mensagem).toContain('às 17:00, em 30 minutos');

      await remarcar(id, INICIO);
      expect(await servidorA.rodar(aos(-25))).toHaveLength(0);
    });

    it('remarcado para dentro da antecedência avisa', async () => {
      const id = await agendar({ criado: aos(-60), inicio: aos(300) });
      await remarcar(id, aos(-45));

      expect(await servidorA.rodar(aos(-57))).toHaveLength(1);
    });

    it('criado em cima da hora não avisa', async () => {
      await agendar({ criado: aos(-30, 1) });

      expect(await servidorA.rodar(aos(-20))).toHaveLength(0);
    });

    it('criado exatamente no limite avisa', async () => {
      await agendar({ criado: aos(-30) });

      expect(await servidorA.rodar(aos(-30))).toHaveLength(1);
    });

    it('pago em cima da hora não avisa', async () => {
      await confirmarPagamento(await agendar(), aos(-30, 1));

      expect(await servidorA.rodar(aos(-14))).toHaveLength(0);
    });

    it('pago com folga avisa', async () => {
      await confirmarPagamento(await agendar(), aos(-30));

      expect(await servidorA.rodar(aos(-30))).toHaveLength(1);
    });

    it('servidor atrasado avisa com o tempo que falta de verdade', async () => {
      await agendar();

      const avisos = await servidorA.rodar(aos(-12));
      expect(avisos.map(({ conteudo }) => conteudo.mensagem)).toEqual([
        'Corte Um com Ana Um às 14:00, em 12 minutos',
      ]);
    });

    it('servidor que volta depois do início não avisa nem reserva', async () => {
      await agendar();

      expect(await servidorA.rodar(INICIO)).toHaveLength(0);
      expect(await servidorA.rodar(aos(5))).toHaveLength(0);
      expect(await contarReservas()).toBe(0);
    });

    it('opção desligada não avisa nem reserva', async () => {
      await escolher({ ligado: false });
      await agendar();

      expect(await servidorA.rodar(aos(-30))).toHaveLength(0);
      expect(await contarReservas()).toBe(0);
    });

    it('sem aparelho não reserva, e avisa quando um for ativado', async () => {
      await limparCenario();
      await agendar();
      expect(await servidorA.rodar(aos(-30))).toHaveLength(0);
      expect(await contarReservas()).toBe(0);

      await ativarAparelho(salao1.id, salao1.usuarios[0]);
      expect(await servidorA.rodar(aos(-29))).toHaveLength(1);
    });

    it('envio indisponível não gasta a reserva', async () => {
      await agendar();
      servidorA.estaDisponivel.mockReturnValueOnce(false);

      expect(await servidorA.rodar(aos(-30))).toHaveLength(0);
      expect(await servidorA.rodar(aos(-29))).toHaveLength(1);
    });

    it('cada pessoa recebe uma vez, na própria antecedência', async () => {
      const [dona, funcionaria] = salao1.usuarios;
      await ativarAparelho(salao1.id, dona);
      await ativarAparelho(salao1.id, funcionaria);
      await escolher({ usuarioSalaoId: funcionaria, antecedencia: 60 });
      await agendar();
      const pessoas = (avisos: EnviarNotificacaoCelularInput[]) =>
        avisos.map(({ usuarioSalaoId }) => usuarioSalaoId);

      expect(pessoas(await servidorA.rodar(aos(-60)))).toEqual([funcionaria]);
      expect(pessoas(await servidorA.rodar(aos(-30)))).toEqual([dona]);
    });

    it('dois salões recebem só o que é seu, no próprio fuso', async () => {
      await ativarAparelho(salao2.id, salao2.usuarios[0]);
      const id1 = await agendar();
      const id2 = await agendar({ em: salao2 });

      const avisos = await servidorA.rodar(aos(-30));

      expect(avisos).toHaveLength(2);
      expect(avisos).toEqual(
        expect.arrayContaining([
          {
            salaoId: salao1.id,
            usuarioSalaoId: salao1.usuarios[0],
            conteudo: expect.objectContaining({
              mensagem: 'Corte Um com Ana Um às 14:00, em 30 minutos',
              rota: `/painel/agenda/${id1}`,
            }) as unknown,
          },
          {
            salaoId: salao2.id,
            usuarioSalaoId: salao2.usuarios[0],
            conteudo: expect.objectContaining({
              mensagem: 'Corte Dois com Ana Dois às 13:00, em 30 minutos',
              rota: `/painel/agenda/${id2}`,
            }) as unknown,
          },
        ]),
      );
    });

    it('aparelho e preferência de outro salão são ignorados', async () => {
      const [dona, funcionaria] = salao1.usuarios;
      await ativarAparelho(salao2.id, funcionaria);
      await escolher({
        salaoId: salao2.id,
        usuarioSalaoId: dona,
        ligado: false,
      });
      await agendar();

      const avisos = await servidorA.rodar(aos(-30));
      expect(avisos.map(({ usuarioSalaoId }) => usuarioSalaoId)).toEqual([
        dona,
      ]);
    });

    it('duas execuções simultâneas avisam uma vez só', async () => {
      for (let rodada = 0; rodada < 10; rodada += 1) {
        await limparCenario();
        await ativarAparelho(salao1.id, salao1.usuarios[0]);
        await agendar();

        const avisos = await Promise.all([
          servidorA.rodar(aos(-30)),
          servidorB.rodar(aos(-30)),
        ]);
        expect(avisos.flat()).toHaveLength(1);
      }
    });

    // Com a transação do primeiro aberta, a sobreposição é certa, e não sorte.
    it.each([
      ['confirma, o segundo não avisa', false, 0],
      ['cai antes de confirmar, o segundo assume', true, 1],
    ])(
      'quando o primeiro servidor %s',
      async (_nome, desfazer, avisosDoSegundo) => {
        await agendar();
        const { rows } = await servidorB.pool.query<{ pid: number }>(
          'select pg_backend_pid() as pid',
        );
        const conexao = await servidorA.pool.connect();
        let doSegundo: Promise<EnviarNotificacaoCelularInput[]> | undefined;

        try {
          await conexao.query('begin');
          const reservas = await new ProximoAtendimentoRepository(
            drizzle(conexao, { schema }),
          ).reservarEnvios({ agora: aos(-30), limite: 100 });
          expect(reservas).toHaveLength(1);

          doSegundo = servidorB.rodar(aos(-30));
          await aguardarBloqueio(rows[0].pid);
          await conexao.query(desfazer ? 'rollback' : 'commit');
        } catch (erro) {
          await conexao.query('rollback');
          await doSegundo?.catch(() => undefined);
          throw erro;
        } finally {
          conexao.release();
        }

        expect(await doSegundo).toHaveLength(avisosDoSegundo);
      },
    );

    it('mais de um lote, com dois servidores, não perde nem repete', async () => {
      await agendar({ quantidade: 250 });

      const avisos = (
        await Promise.all([
          servidorA.rodar(aos(-30)),
          servidorB.rodar(aos(-30)),
        ])
      ).flat();

      expect(avisos).toHaveLength(250);
      expect(new Set(avisos.map(({ conteudo }) => conteudo.rota)).size).toBe(
        250,
      );
    });
  },
);
