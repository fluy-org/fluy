# Configuração do Salão

## Atualização de 22/12/2026 (abas)

- A tela é dividida em quatro abas, identificadas na URL: Recebimento e Pix (`?aba=recebimento`), Página de agendamento (`?aba=pagina`), Dados do salão (`?aba=dados`) e Regras de funcionamento (`?aba=regras`). No menu, os nomes aparecem curtos (Receber, Link, Dados e Regras). Recarregar, voltar e link direto preservam a aba. Links antigos com `?secao=pagamentos` abrem Recebimento e Pix.
- Salvar mantém a pessoa na aba, sem alterações pendentes. Se a tela foi aberta por um fluxo guiado (`?retorno=`), salvar volta para a origem.

## Atualização de 21/12/2026 (Pagamentos pelo site e fora do site)

- O salão gerencia em um único card (**Pagamentos**, via `GET/PUT /salao/configuracao/pagamentos`):
  - se recebe por Pix pelo site (`receber_pelo_site`, padrão `false`) ou fora do site;
  - chave Pix e nome do recebedor (obrigatórios para ativar `receber_pelo_site = true`; mantidos salvos ao desativar);
  - o que cobrar pelo site (`modalidade_cobranca_online`: `'sinal'`, `'total'` ou `'cliente_escolhe'`);
  - se o pagamento pelo site é obrigatório ou opcional (`pagamento_online_obrigatorio`);
  - como prefere receber fora do site (`forma_pagamento_offline`: `'no_salao'`, `'whatsapp'` ou `'ambos'`).
- A escolha também pode ser concluída diretamente no Passo 3 de **Primeiros passos** (para o modo sem pagamento pelo site), gravando `pagamento_configurado_em`.

## Atualização de 28/10/2026

A dona configura tipo/chave Pix e nome do recebedor em Configurações, usando sua conta bancária atual. Salvar não comprova titularidade nem habilitação de produção. Não recriar conta Fluy nem abrir conta bancária.


## Objetivo

Manter os parâmetros operacionais que moldam o comportamento do sistema para o salão específico — regras de reserva, tolerâncias, antecedências, mensagens e informações apresentadas à cliente — separando estas configurações da disponibilidade e do catálogo (que têm features próprias).

## Usuários envolvidos

- Salão (usuário administrativo)

## Capacidades entregues

- Definir e editar informações públicas do salão (nome, contato/WhatsApp, endereço estruturado e fuso horário).
- Gerenciar link público do salão (`{origem}/s/{subdominio}`), com confirmação ao alterar link ou fuso horário.
- Configurar granularidade dos horários de início oferecidos à cliente (default 30min).
- Configurar prazo de reserva sem pagamento (tempo que um slot fica `Reservado` aguardando confirmação de pagamento; default 15min).
- Configurar tolerância global de atraso (usada como gate para marcar no-show; default 15min).
- Configurar antecedência mínima para agendamento pela cliente (default 2h).
- Configurar antecedência máxima para agendamento pela cliente (default 60 dias).
- Configurar mensagem personalizada exibida na confirmação do agendamento.
- Configurar política/aviso de atraso apresentado à cliente.
- Aceitar defaults sensatos ao final do onboarding, permitindo edição posterior a qualquer momento.

## Regras de edição

- A edição operacional cobre granularidade, prazo de reserva, tolerância de atraso, antecedências e os textos de confirmação e política de atraso.
- Cada atualização altera ao menos um campo. Os valores numéricos são inteiros dentro dos limites operacionais:
  - `granularidade_min`: 5 a 120 minutos.
  - `prazo_reserva_min`: 5 a 1440 minutos.
  - `tolerancia_atraso_min`: 1 a 120 minutos.
  - `antecedencia_min_horas`: 1 a 720 horas.
  - `antecedencia_max_dias`: 1 a 365 dias.
- Os textos não aceitam valor em branco; `null` remove o texto e a omissão do campo preserva o valor atual.
- A antecedência mínima em horas não pode exceder a antecedência máxima em dias convertida para horas.
- Para recebimento Pix, a chave é validada e normalizada conforme o `tipo_chave`:
  - `cpf`: 11 dígitos com dígito verificador válido, normalizado para apenas dígitos.
  - `cnpj`: 14 dígitos com dígito verificador válido, normalizado para apenas dígitos.
  - `email`: e-mail válido, normalizado para minúsculas.
  - `telefone`: celular brasileiro com DDD válido, normalizado para E.164 (`+55...`).
  - `aleatoria`: UUID válido, normalizado para minúsculas.

## Documentos de referência

- fluxos/salao/01-onboarding.md (defaults iniciais dos parâmetros)
- fluxos/cliente/03-criacao-agendamento.md (consumo dos parâmetros no cálculo de disponibilidade, reserva temporária e tela de confirmação)
- fluxos/salao/10-no-show.md (uso da tolerância global)
- fluxos/salao/03-disponibilidade.md (interpretação de horários no fuso do salão)

## Dependências

Depende de:
- [[conta-e-autenticacao]] (setup inicial acontece no onboarding)

Usado por:
- [[gestao-agendamentos]]
- [[gestao-disponibilidade]]
- [[agenda-do-dia]]
- [[pagamentos]]
- [[notificacoes]]

## Observações

- Todos os horários são interpretados no fuso do salão (armazenamento em UTC).
- Horário de verão é assumido inexistente para o MVP (verdade em 2026).
- Tolerância é global no MVP — não varia por procedimento.
- No futuro multi-profissional, alguns parâmetros podem passar a ser por profissional.
- Informações pré-procedimento são configuradas por `procedimento`, não globalmente pelo salão.
