# Progresso — Melhorias UI/UX

Branch: `feat/rudney/melhorias-ui-ux`. Fonte: `docs/melhorias-ui-ux.md`.

## Feito

- **Problemas:** feedback e foco no primeiro campo inválido em todos os formulários; volta para a tela de origem depois de salvar; barra "Alterações não salvas" acima da navegação; saída clara de Primeiros passos.
- **Global:** bordas brancas removidas, busca com um fundo só, topo rosa do iPhone corrigido, menu único no celular, link fora do topo da Agenda.
- **Telas:** onboarding, Primeiros passos, barra "pronto para operar", Revisão do salão, abas em Configurações, Ficha da cliente, Novo lembrete.

## Decisões tomadas sozinho

- **Navegação mobile:** a barra inferior fica com Agenda, Procedimentos, Clientes, Lembretes e **Mais**, que abre um painel vindo de baixo. Abre por toque ou arrastando. Motivo: um menu só, ao alcance do polegar, sem depender de um gesto escondido. Faturamento passou para dentro de Mais. No desktop continua o menu do topo.
- **Volta depois de salvar:** a origem viaja na URL (`?retorno=`) e só aceita telas do painel. Sem origem, a pessoa fica na tela, com o estado de salvo.
- **Pronto para operar:** exige procedimento ativo e disponibilidade, como já dizia a documentação. Recebimento não bloqueia.
- **Bordas:** cartões e campos se separam por tom e sombra suave. Borda forte só em foco, seleção e erro.
- **Barra de salvar em Disponibilidade:** só aparece quando há alteração.
- **Agenda vazia:** o botão flutuante some, porque cobria "Compartilhar link" e repetia a ação do centro da tela.
- **Novo lembrete:** a data é obrigatória, como no formulário que já existia.

## Avaliação com uso real

Uso do produto no Chrome com uma conta nova, do cadastro ao faturamento. Problemas, situação e pendências em `docs/avaliacao-ux.md`.

## Validação

- Inspeção em 390 × 844, temas claro e escuro, com login e API **simulados**. A faixa superior real só dá para confirmar num iPhone.
- Typecheck, lint e build de produção sem erros; 104 testes passando. O build mantém avisos de tamanho e de template.
- **Revisão independente:** nenhum bloqueador. Corrigido: edições descartadas que reapareciam em Configurações e Disponibilidade, vazio falso ao tentar de novo na Revisão, troca de cliente que perdia o rascunho do lembrete, lista de clientes incompleta no lembrete, foco no erro de data, formulário de procedimento que não abria com a tela em cache e bordas restantes em Pix e Faturamento.
- **Mantido de propósito:** Novo agendamento e detalhe do agendamento ficam sem menu no celular, por serem telas de foco.

## Próximo passo

- Conferir num iPhone a cor do topo e o teclado aberto no onboarding. Depois, abrir o PR.
