# Roteiro de Teste Visual — FLY-019 · Página pública do salão: ajustes de layout, conteúdo e app instalado

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Pré-requisito de dados:** pelo menos 1 procedimento ativo cadastrado (preferencialmente com sinal para testar reserva/pagamento e outro com sinal opcional ou `0`) e janelas de disponibilidade configuradas. Para o cenário de mês sem vagas, um mês futuro sem disponibilidade cadastrada (ex.: avançando alguns meses no calendário).

## 2. URLs Alvo

- **Página pública do salão:** `http://localhost:4200/s/teste`
- **Rota neutra do app instalado (sem salão salvo):** `http://localhost:4200/cliente`

## 3. Passo a Passo Visual

### Cenário A — Layout inicial, selo de retorno e informações do salão
1. Acesse `http://localhost:4200/s/teste` com uma cliente já identificada no navegador (ex.: `Rudney cliente`).
2. Confirme que:
   - No cabeçalho do salão, **não** aparece o endereço repetido e **não** há ícone decorativo de calendário sem ação.
   - No card de informações do salão, o endereço aparece uma única vez com o link **Abrir no mapa**, e o **WhatsApp do salão** é um link clicável (`https://wa.me/...`) que abre a conversa.
   - No cartão de retorno, o selo **Que bom ter você de volta** está separado do título **Olá, ...** por espaçamento vertical e com a cor de destaque roxa/lilás (não cinza).
   - Não existe nenhuma mensagem ou modal de teste para nomes específicos (ex.: "natasha").

### Cenário B — Numeração sequencial de passos e datas por extenso
1. Caso ainda não esteja identificado, verifique que **Vamos começar** é o passo **1**.
2. Clique em **Continuar como ...** para abrir o catálogo: confirme que **Escolha o procedimento** é o passo **2**.
3. Selecione um procedimento e clique em **Escolher data e horário**: confirme que **Data e horário** é o passo **3**.
4. Selecione uma data e um horário disponível:
   - Na caixa fixa inferior (**Horário selecionado**), confirme que a data aparece por extenso em português (ex.: `quinta-feira, 10 de dezembro de 2026 às 14:00`), e nunca no formato `AAAA-MM-DD`.
5. Clique em **Revisar agendamento**: confirme que **Confirme seu agendamento** é o passo **4**.
6. Finalize um agendamento sem pagamento antecipado (ou no salão):
   - Na tela **Agendamento confirmado!**, confirme que a data também aparece por extenso em português, nunca no formato `AAAA-MM-DD`.

### Cenário C — Mês sem dias livres
1. No passo **3 (Data e horário)**, navegue para um mês futuro sem horários disponíveis.
2. Confirme que aparece a mensagem **Sem horários livres neste mês.** com:
   - O botão atalho **Ir para \<próximo mês com vaga\>** (quando houver vaga nos próximos 6 meses), que ao clicar navega direto para aquele mês.
   - O botão **Falar pelo WhatsApp**, abrindo o WhatsApp do salão.

### Cenário D — Meus agendamentos: status de pagamento e imagens de referência
1. Na tela inicial do salão, clique em **Meus agendamentos**.
2. Na lista de agendamentos, confirme que cada card exibe o status do pagamento (ex.: `Pagamento: Sinal pago`, `Pagamento: Aguardando pagamento`, `Pagamento: Pagamento no salão`, `Pagamento: Sem sinal`).
3. Abra o detalhe de um agendamento ativo (`Agendado` ou `Reservado`):
   - Confirme que a ficha de detalhes exibe o campo **Pagamento** (e **Valor pago** quando houver valor pago).
   - Na seção **Suas imagens de referência**, clique em **Adicionar referência**, selecione uma ou mais imagens (até o limite de 3) e clique em **Salvar imagens de referência**.
4. Abra o detalhe de um agendamento **Cancelado** ou **Concluído**: confirme que o botão **Adicionar referência** não fica disponível (e a API também recusa caso acionada diretamente).

### Cenário E — App instalado (PWA) e rota `/cliente`
1. Com o DevTools aberto (aba *Elements* ou *Application > Manifest*) em `http://localhost:4200/s/teste`, confirme que `<link rel="manifest">` aponta para `/manifest-cliente.webmanifest` (com `start_url: "/cliente"`).
2. Navegue para `http://localhost:4200/cliente`: confirme que redireciona automaticamente para `/s/teste` (rota salva em `fluy:pwa:rota-cliente`).
3. Limpe a chave `fluy:pwa:rota-cliente` no `localStorage` e acesse `http://localhost:4200/cliente` novamente:
   - Confirme que abre a tela neutra **Fluy · Agendamento** orientando a cliente a abrir o link enviado pelo salão, **sem** redirecionar para `/login`.

## 4. Checklist de Validação Visual

- [ ] Não existe mensagem de teste no código ou na interface.
- [ ] O selo **Que bom ter você de volta** está separado do título e com a cor de destaque.
- [ ] Nenhuma data aparece no formato `AAAA-MM-DD`.
- [ ] Os passos têm numeração sequencial (`1`, `2`, `3`, `4`).
- [ ] O WhatsApp do salão é clicável, o endereço aparece uma vez e não há ícone decorativo de calendário no cabeçalho.
- [ ] Um mês sem vagas mostra orientação e atalhos (próximo mês com vaga e WhatsApp).
- [ ] "Meus agendamentos" mostra o status do pagamento na lista e no detalhe.
- [ ] "Meus agendamentos" permite adicionar uma referência em agendamentos ativos.
- [ ] Instalar/abrir pela rota do salão usa `/manifest-cliente.webmanifest`, e `/cliente` sem rota salva abre tela neutra (nunca `/login`).
- [ ] Upload acima do limite ou em agendamento cancelado/concluído é recusado antes de enviar o arquivo.
