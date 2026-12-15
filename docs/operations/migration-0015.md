# Correção da migration 0015

## Diagnóstico

A migration `0012_reconciliar_autorizacoes_proprietario` já cria e reconcilia as tabelas, constraints e índices de convites e autorizações. Esses objetos foram incluídos novamente na 0015 porque não constavam do snapshot anterior. A execução sequencial falhava em `CREATE TABLE convite_proprietario`.

A 0015 foi corrigida enquanto pendente no Neon consultado. Ela agora adiciona somente quatro colunas em `sessao_cliente`, a coluna `agendamento.sessao_cliente_id` e sua chave estrangeira. A 0012, o journal e os snapshots permanecem inalterados: o estado final esperado do schema não mudou.

## Verificação realizada

Em 14/12/2026, consultas em transação `READ ONLY` ao Neon configurado em `backend/.env` confirmaram:

- As migrations atuais 0000 a 0014 estão registradas, com hashes correspondentes aos arquivos do repositório.
- Existem três registros adicionais do histórico antigo de convites, anteriores à 0014; não foram alterados.
- As tabelas, constraints e índices de convites e autorizações já existem.
- A 0015 não está registrada e suas cinco colunas ainda não existem.
- A 0016 e a 0017 também estão pendentes.
- O maior timestamp aplicado é inferior ao da 0015; o migrador não deve saltá-la.

O endereço Neon sozinho não identifica produção ou staging. Confirme a branch e o banco no Dashboard do Neon e compare com `DATABASE_URL` do serviço no Render, sem compartilhar a conexão ou suas credenciais.

## Antes de aplicar

1. Confirme o ambiente e tenha um ponto de recuperação no Neon.
2. Verifique o histórico no banco de destino. Se houver uma 0015 registrada com outro hash ou colunas já criadas fora do histórico, interrompa e reconcilie o caso antes de executar o migrador. Não altere registros do Drizzle para forçar a execução.
3. Valide a sequência corrigida em uma branch de staging do Neon ou PostgreSQL descartável. O teste automatizado verifica recriação duplicada de tabelas e índices; não substitui executar o SQL em PostgreSQL.
4. Com o backend ainda na versão anterior, aplique as migrations pendentes 0015, 0016 e 0017 usando a configuração explicitamente apontada para o banco correto. Na raiz, o comando existente é `npm run db:migrate`; ele lê `backend/.env` ou a variável `DATABASE_URL` do ambiente. Não execute com destino presumido.
5. Confira o histórico e a presença das novas colunas. Depois publique o backend e o frontend atualizados.

As alterações são aditivas e não removem usuários, salões, autorizações ou sessões. Sessões antigas ficam sem `verificada_em`, preservando o isolamento de acesso entre dispositivos; a recuperação do histórico completo segue o fluxo de verificação da cliente. A nova coluna de expiração recebe o prazo padrão de 90 dias nas sessões existentes.

Nenhuma migration ou alteração de dados foi executada no Neon durante a correção.
