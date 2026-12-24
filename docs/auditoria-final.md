# Auditoria final antes da demonstração

Branch `fix/rudney/auditoria-final`, a partir da `main` em `641a181`. Início em 24/12/2026, 02:28.

**Situação:** as duas fases estão concluídas. A coluna "Prova" diz como cada achado foi confirmado; o que foi visto em tela está em "Conferido no navegador".

**Dá para demonstrar?** Sim, com os cuidados da seção "Antes de demonstrar".

O pull não trouxe mudança em `package-lock.json` nem em `backend/drizzle/`: não há instalação nem migration nova.

## Achados corrigidos

| # | Onde | O que acontecia | Gravidade | Prova | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | Remarcar | O próprio agendamento ocupava o dia dele, que perdia o destaque de vaga (dava para tocar mesmo assim) | Baixa | Teste com o motor real | `0933711` |
| 2 | Novo agendamento e Remarcar | As antecedências da cliente escondiam dias livres do salão (ex.: hoje, dentro das 2 h mínimas) | Média | Teste com o motor real | `0933711` |
| 3 | Página pública | Cliente com a página aberta agendava procedimento já desativado | Média | Teste | `0933711` |
| 4 | Meus agendamentos | Cliente cancelava atendimento que já tinha terminado, e o salão não conseguia mais concluir | Alta | Teste | `7b01632` |
| 5 | Cancelar e remarcar | Com a cliente inativada, a operação era gravada, mas a tela mostrava erro | Alta | Teste e leitura | `5b6440a` |
| 6 | Lembretes | Lembrete adiado depois de já ter avisado nunca avisava de novo | Alta | Teste e índice único do banco | `ab9c7c3` |
| 7 | Lembretes | Com mais de 20, concluir ou excluir fazia a página seguinte pular itens | Média | Leitura | `ab9c7c3` |
| 8 | Procedimentos | Trocar a foto continuava mostrando a antiga | Média | Teste | `21da6fa` |
| 9 | Procedimentos | Apagar o período de manutenção não tinha efeito | Média | Leitura | `21da6fa` |
| 10 | Catálogo público | Vários celulares no mesmo Wi-Fi podiam ficar sem as fotos, pelo limite de requisições | Média | Leitura | `21da6fa` |
| 11 | Procedimentos | Preço acima de R$ 99.999.999,99 dava erro 500 | Baixa | Leitura | `21da6fa` |
| 12 | Busca de clientes | "Ana 2" trazia quase todas as clientes | Baixa | Teste | `bd48934` |
| 13 | Link do salão | `/s/Studio-Ana` dizia que o salão não existe | Baixa | Teste | `774833b` |
| 14 | Detalhe do agendamento | Com rede lenta, a resposta de um agendamento podia ocupar a tela de outro, e concluir ou cancelar atingia o errado | Alta | Leitura, com segunda revisão | `a4e1e82` |
| 15 | Ficha da cliente | O mesmo com duas clientes, misturando os históricos | Alta | Leitura, com segunda revisão | `1161113` |
| 16 | Editar cliente e criar salão | Confirmar pelo teclado gravava o valor antigo e dizia que salvou | Alta | Leitura do Angular instalado, com segunda revisão | `1161113` |
| 17 | Todo o painel | Sem internet, telas vazias ("Nenhum atendimento") ou ações sem mensagem, depois de uns 15 s | Alta | Leitura do Clerk instalado, com segunda revisão | `46fdc51` |
| 18 | Página da cliente | Aberta no celular, não mostrava preço ou serviço alterado pelo salão | Alta | Leitura | `617f622` |
| 19 | Novo agendamento | Erro ao agendar ficava fora da tela; o horário ocupado continuava na lista | Alta | Leitura | `a4e1e82` |
| 20 | Novo agendamento e Remarcar | Falha de rede ao buscar horários dizia "Não há horários livres" | Média | Leitura | `a4e1e82` |
| 21 | Encaixe | Trocar o dia deixava no campo uma hora que não valia mais | Média | Leitura | `a4e1e82` |
| 22 | Novo agendamento | Falha ao abrir a tela não tinha saída | Média | Leitura | `a4e1e82` |
| 23 | Novo agendamento | A lista de hoje oferecia horários que já passaram | Média | Teste com o motor real | `a4e1e82` |
| 24 | Lembretes e Clientes | Ao voltar da ficha, a lista continuava antiga | Média | Leitura | `94173fb`, `1161113` |
| 25 | Detalhe do agendamento | Tocar no aviso de cancelamento com o detalhe aberto não atualizava a tela | Média | Leitura | `a4e1e82` |
| 26 | Fotos de referência | A foto que falhava sumia sem aviso | Média | Leitura | `617f622` |
| 27 | Fotos | Foto de câmera acima de 5 MB era recusada | Média | Leitura | `617f622` |
| 28 | Login e Configurações | Falha ao carregar sem botão de tentar de novo | Média | Leitura | `46fdc51` |
| 29 | Meus agendamentos | "Retomar pagamento" continuava depois de desistir da reserva | Média | Leitura | `617f622` |
| 30 | Busca de CEP | O indicador podia girar sem parar | Baixa | Leitura | `1161113`, `46fdc51` |
| 31 | Agenda | Depois de erro, "Tentar novamente" voltava ao dia anterior; aberta de um dia para o outro, ficava em ontem | Baixa | Leitura | `a4e1e82` |
| 32 | Confirmar agendamento (cliente) | Quando a reserva era recusada, a mensagem ficava escondida atrás dos botões: parecia que o toque não funcionava | Alta | Navegador | `389b2f9` |
| 33 | Página da cliente | Ficava em branco até o serviço de login responder, sem usar esse serviço. Com o login atrasado 6 s, o conteúdo agora aparece em 0,3 s | Alta | Navegador | `a363500` |
| 34 | Detalhe do agendamento | Depois de "Este agendamento já foi encerrado", continuava mostrando "Agendado" e as ações | Média | Navegador | `389b2f9` |
| 35 | Página da cliente | Oferecia retomar o pagamento de reserva encerrada pelo banco antes do prazo | Baixa | Navegador e teste | `389b2f9` |

### Regressões da própria branch, achadas na revisão final

| O que acontecia | Commit |
| --- | --- |
| Uma falha momentânea ao buscar a foto do procedimento podia ficar guardada no celular por 7 dias (efeito da correção 10) | `ccbce5b` |
| Ao reservar procedimento desativado, a cliente lia que o horário tinha sido ocupado (efeito da correção 3) | `71bda35` |

### Segurança e concorrência, corrigidas depois da revisão

| Situação | Como ficou |
| --- | --- |
| Sessão encerrada ou vencida podia voltar a valer com a credencial antiga | A credencial é recusada; o site cria outra e a cliente entra como não verificada |
| Vários aparelhos cadastrando o mesmo WhatsApp ao mesmo tempo ficavam todos verificados | Só quem criou o cadastro fica verificada (30 disputas de 3 aparelhos no banco local, sempre uma) |
| A limpeza automática podia apagar da nuvem uma foto vinculada naquele instante | O vínculo barra a limpeza; se a nuvem falhar, o registro fica para a próxima tentativa |
| 17 alertas de segurança nas dependências de produção | Zero, sem trocar versão principal das dependências de produção |

Restam 51 alertas em ferramentas de desenvolvimento, que não vão para o ar. Parte deles só some trocando a versão principal das ferramentas.

A atualização das dependências precisou incluir a do `nestjs-zod`: sem ela, a API não iniciava, e os testes automatizados não acusavam.

## Mudanças de uso e aparência

| Tela | Mudança | Fonte |
| --- | --- | --- |
| Botões pequenos, atalhos de data e avisos | Área de toque de 44 px (eram 36 a 40) | Apple HIG, Buttons |
| Pagamento da reserva | "Escolher outro horário" pede confirmação, porque libera a vaga | Apple HIG, Alerts |
| Novo agendamento, Remarcar, Anexos, Login, Configurações | Falha de carga com o próximo passo ("Tentar novamente") | Atlassian, Empty state |
| Remarcar | Abre no mês do atendimento, não no atual | Decisão própria |
| Confirmar agendamento (cliente) | A mensagem de erro fica junto do botão tocado | Decisão própria |
| Caixas de confirmação | Sem o contorno branco que o navegador desenhava ao abrir | Decisão própria |

## Telas

| Tela | Veredito no código |
| --- | --- |
| Página da cliente, Meus agendamentos, Pagamento e retorno | Certas após as correções |
| Agenda, detalhe, concluir, falta, cancelar, remarcar | Certas após as correções |
| Novo agendamento | Era a mais frágil; corrigida |
| Faturamento | Valores, fuso e concorrência certos |
| Primeiros passos, criar salão, horários, dias especiais, procedimentos | Certas após as correções |
| Clientes, ficha, notas, lembretes, anexos, avisos | Certas após as correções |
| Login, cadastro, convite, configurações | Certas após as correções |

## Conferido no navegador

Chrome, 390 × 844, com o visual de iPhone do Ionic, API local e provedor de pagamento falso, no salão "Studio Bela Flor".

| Fluxo | Resultado |
| --- | --- |
| Cliente agenda → aparece na agenda e no sino do salão → a vaga some → cliente cancela → a vaga volta | Certo |
| Foto de 6,8 MB na confirmação | Enviada com 1,7 MB e visível nos dois lados |
| Remarcar meia hora depois, no mesmo dia | Certo; a cliente recebe o aviso |
| Novo agendamento com cliente nova, e encaixe em horário passado | Certo; o encaixe pede confirmação |
| Concluir recebendo em Pix | Faturamento foi de R$ 330 para R$ 395 |
| Sinal aprovado | Confirmado na tela da cliente em 5 s; o salão vê R$ 50 pagos e R$ 200 a receber |
| Cliente cancela com sinal pago | Avisa que o sinal não volta; faturamento soma R$ 50 (R$ 445) |
| Sinal expirado | Explica e oferece novo horário |
| Duas pessoas no mesmo horário, e toque duplo em confirmar | A segunda é avisada e a lista se refaz; nada duplicou |
| Procedimentos, clientes, ficha, lembretes, horários, revisão, primeiros passos, configurações | Abrem sem erro e sem conteúdo cortado |
| Tema claro (agenda, detalhe, faturamento, página da cliente) e largura de 1280 px (agenda e página da cliente) | Sem quebra |
| Voltar do celular com janela aberta no painel | Fecha a janela, mas também sai da tela |

Verificações finais: tipos, lint, build, 804 testes do backend e 130 do frontend, todos passando. O lint do backend foi rodado só nos arquivos alterados.

Só foram vistas no código, sem repetir no navegador: a falta de internet (17), a foto trocada (8), os lembretes adiados (6), a resposta atrasada (14 e 15) e as telas de login, convite e criação do salão, porque a conta já estava logada e com salão pronto.

## Antes de demonstrar

- **Publicar:** as correções só existem nesta branch. Falta push, PR e deploy. Não há migration nem variável de ambiente nova.
- **Salão com cara de real:** as fotos dos procedimentos estão vazias no salão de teste.
- **Sinal por Pix:** não demonstrar com dinheiro real sem antes testar um pagamento de valor baixo em produção (ver Efí em "Não confirmado").
- **Mesmo Wi-Fi:** evitar mais de 20 pessoas se identificando no mesmo minuto.

### Dados de teste que ficaram no banco local

Clientes "Marina Teste" e "Paula Demonstração". Agendamentos ativos: 28/12 às 14:00 e às 15:30, e 30/12 às 09:00. Atendimento concluído de R$ 65 em 24/12 e sinal retido de R$ 50. Uma imagem gerada (listras) no armazenamento. A chave Pix fictícia usada no teste foi apagada e o recebimento voltou a "no salão".

## Regras conferidas no backend

| Regra | O que garante |
| --- | --- |
| Tudo filtra por `salao_id` | O salão vem do login (`tenant-context.repository.ts`), e todos os repositories de agendamento, pagamento, faturamento, cliente, nota, lembrete, anexo, aviso e procedimento filtram por ele. Nenhum vazamento encontrado |
| Sessão da cliente | `agendamento-publico.service.ts`: sessão não verificada só vê e cancela o que ela mesma criou. Nome, fotos, histórico e avisos ficam ocultos |
| Dois pedidos no mesmo horário | Trava por salão e dia, com nova checagem de conflito dentro da transação (`agendamento.repository.ts`, `criar` e `remarcar`) |
| Horário cabe na janela, no fuso do salão | `agendamento-disponibilidade.service.ts`, com `dataHoraCivilParaUtc`; antecedências recusadas também ao gravar |
| Remarcar e cancelar liberam o horário | A ocupação só considera `agendado` e `reservado` ainda no prazo |
| Preço, sinal e duração vêm do servidor | Lidos do procedimento ao criar e copiados para o agendamento |
| Pagamento confirma uma vez | Mesma trava da agenda, trava de linha, evento único por provedor e decisão que não desfaz cobrança confirmada (`pagamento.repository.ts`, `aplicarNotificacao`) |
| Faturamento soma só o recebido | `recebimento.utils.ts`; período convertido no fuso do salão; resumo e listas usam o mesmo filtro |
| Estados finais | O estado de origem está no `where` de cada mudança |

## Decisões tomadas

1. **Limite de identificação:** 20 por minuto por rede, e 3 por WhatsApp.
2. **Avisos da cliente não verificada:** ela vê os avisos dos agendamentos feitos naquela sessão, e só eles.
3. **Voltar do celular na página da cliente:** desfaz uma etapa por vez e mantém as escolhas.

## Não confirmado

- **Recuperar o acesso em outro aparelho:** a cliente que troca de celular volta como não verificada e não vê o histórico antigo. O link de recuperação é função nova, fora desta branch.
- **iPhone real:** "Adicionar ao calendário", envio de fotos e teclado sobre os campos.
- **IP em produção:** `trust proxy = 1` atrás do Render pode fazer todas as clientes dividirem o mesmo limite de identificação (20 por minuto). Só dá para conferir em produção.
- **Efí:** o status `ACSC` é tratado como pendente e `ACSP` como confirmado. No padrão bancário, `ACSC` costuma ser o liquidado. Precisa de confirmação na documentação da Efí ou em um pagamento real.
- **Horário semanal salvo ao mesmo tempo em dois aparelhos:** pode duplicar janelas. Improvável na demonstração.
