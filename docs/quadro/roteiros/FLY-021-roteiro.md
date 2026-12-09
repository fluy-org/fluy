# Roteiro de Teste Visual — FLY-021 · Padrão visual dos formulários, contraste e tema escuro

## 1. Dados & Contas (banco local)

- **Salão existente:** `teste` (`subdominio`: `teste`, `id`: `3c94b9db-9d7e-4a5d-a55a-affbde3d0b19`).
- **Cliente existente no banco local:**
  - Nome: `Rudney cliente`
  - WhatsApp: `+5511999999999`
- **Conta de proprietário:** sessão autenticada no painel do salão (Clerk local).
- **Pré-requisito de dados:** pelo menos 1 procedimento ativo e 1 agendamento no estado `agendado` (para validar o select `interface="action-sheet"` no modal de conclusão).

## 2. URLs Alvo

- **Configurações do salão:** `http://localhost:4200/painel/configuracao`
- **Procedimentos:** `http://localhost:4200/painel/procedimentos`
- **Clientes:** `http://localhost:4200/painel/clientes`
- **Lembretes:** `http://localhost:4200/painel/lembretes`
- **Agenda do salão:** `http://localhost:4200/painel/agenda`
- **Novo agendamento (salão):** `http://localhost:4200/painel/agenda/novo`
- **Disponibilidade:** `http://localhost:4200/painel/disponibilidade`
- **Faturamento:** `http://localhost:4200/painel/faturamento`
- **Página pública da cliente:** `http://teste.localhost:4200/` (e checkout em `/checkout/:id` caso haja reserva pendente)

## 3. Passo a Passo Visual

### Cenário A — Contraste de placeholders e espaçamento interno nos formulários (tema claro)
1. Com o sistema/navegador no **tema claro**, acesse `http://localhost:4200/painel/clientes` e clique em **Novo cliente**.
2. Verifique os campos **Nome**, **WhatsApp** e **Observações**:
   - Os placeholders (`Nome da cliente`, `Informações relevantes sobre a cliente`) devem estar bem legíveis (sem aparência lavada/apagada).
   - O texto e o placeholder devem ter respiro lateral de `12px` e não encostar na borda esquerda do campo.
   - Todos os campos devem ter a mesma borda, fundo (`#fbfaff`) e cantos arredondados.
3. Repita a verificação visual ao abrir:
   - **Novo lembrete** em `http://localhost:4200/painel/lembretes`;
   - **Seção de notas** na ficha da cliente (`http://localhost:4200/painel/clientes` → abrir ficha de `Rudney cliente`);
   - **Novo procedimento** em `http://localhost:4200/painel/procedimentos`;
   - **Configurações** em `http://localhost:4200/painel/configuracao` (todos os inputs numéricos e textareas devem seguir o mesmo padrão visual dos demais formulários).

### Cenário B — Legibilidade, tamanho e ícone dos selects (tema claro)
1. Em `http://localhost:4200/painel/agenda`, abra um agendamento `agendado` e clique em **Concluir atendimento**.
2. Observe o select **Como recebeu os ... restantes?** (`interface="action-sheet"`):
   - O placeholder **"Selecione o método"** e o ícone (chevron) à direita devem estar nítidos e legíveis.
   - Ao selecionar um método, o valor selecionado deve aparecer na cor do corpo de texto do tema.
3. Confira também os selects de filtro e formulário (no desktop e em largura mobile ≤ 430px):
   - Filtros em `http://localhost:4200/painel/clientes`;
   - Filtros em `http://localhost:4200/painel/lembretes`;
   - Filtro de status em `http://localhost:4200/painel/procedimentos` e seletores de duração no modal de procedimento;
   - Seletor de período em `http://localhost:4200/painel/faturamento`;
   - Seletor de cliente/procedimento em `http://localhost:4200/painel/agenda/novo`.
   - Confirme que nenhum select ou campo exibe texto menor que `14px`.

### Cenário C — Tema escuro completo (selects, action-sheets e alerts)
1. Ative o **modo escuro** no sistema operacional ou via DevTools (`Rendering` → `Emulate CSS media feature prefers-color-scheme: dark`).
2. Abra `http://localhost:4200/painel/agenda`, entre em um agendamento e clique em **Concluir atendimento**.
3. Verifique que o select, seu ícone, o placeholder e as opções dentro do `ion-action-sheet` estão todos legíveis sobre o fundo escuro (`#1b1436`), sem textos cinza-escuro invisíveis.
4. Abra também selects com `interface="popover"` (ex.: filtros de clientes ou fuso horário em configurações/onboarding) e confirme que opções, bordas e fundos estão legíveis no tema escuro.

### Cenário D — Regressão na página pública da cliente
1. Acesse `http://teste.localhost:4200/` (nos temas claro e escuro).
2. No card de identificação, verifique os campos **Nome** e **WhatsApp**:
   - Placeholders legíveis, espaçamento interno adequado e foco visível na borda ao clicar no campo.

## 4. Checklist de Validação Visual

- [ ] Os placeholders de todos os formulários ficam legíveis, com contraste ≥ 4,5:1, no tema claro.
- [ ] Os selects mostram o valor e o ícone com boa legibilidade no tema claro.
- [ ] Os selects (e seus action-sheets/popovers) ficam legíveis no tema escuro.
- [ ] Em nenhum formulário o texto ou o placeholder encosta na borda.
- [ ] Todos os campos seguem o mesmo visual (borda, fundo, raio, espaçamento interno de 12px e fonte ≥ 14px).
- [ ] Os estilos de campo duplicados nos componentes foram removidos.
- [ ] O padrão está documentado em `frontend/architecture.md`.
