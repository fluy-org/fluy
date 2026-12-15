import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Histórico de migrations', () => {
  const diretorio = resolve(__dirname, '../../../drizzle');
  const journal = JSON.parse(
    readFileSync(resolve(diretorio, 'meta/_journal.json'), 'utf8'),
  ) as {
    entries: Array<{ tag: string; when: number }>;
  };

  it('não recria tabelas ou índices existentes sem proteção de existência', () => {
    const objetos = new Set<string>();
    const conflitos: string[] = [];
    for (const entrada of journal.entries) {
      const sql = readFileSync(
        resolve(diretorio, `${entrada.tag}.sql`),
        'utf8',
      );
      const criacoes = sql.matchAll(
        /CREATE\s+(?:UNIQUE\s+)?(TABLE|INDEX)\s+(IF\s+NOT\s+EXISTS\s+)?"([^"]+)"/gi,
      );
      for (const criacao of criacoes) {
        const chave = `${criacao[1].toUpperCase()}:${criacao[3]}`;
        if (objetos.has(chave) && !criacao[2])
          conflitos.push(`${entrada.tag}: ${chave}`);
        objetos.add(chave);
      }
    }
    expect(conflitos).toEqual([]);
  });
});
