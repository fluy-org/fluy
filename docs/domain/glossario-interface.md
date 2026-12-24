# Glossário de interface — Fluy

Termos aprovados para exibição nas telas, mensagens de validação e retornos da API visíveis ao usuário (dona de salão e cliente).

## Regras gerais

- **Idioma:** Português do Brasil sempre, com acentuação e pontuação completas (frases terminadas em ponto nas mensagens de erro e validação).
- **Sem jargão técnico:** Nunca exibir nomes de provedores (`Clerk`), códigos internos (`no-show`, `override`, `janela`), formatos técnicos (`YYYY-MM-DD`, `MiB`) ou identificadores IANA de fuso (`America/Sao_Paulo`) na interface.
- **Erros de servidor:** Falhas 5xx retornam `"Algo deu errado do nosso lado. Tente novamente em instantes."`.

## Termos padronizados

| Evitar na interface | Usar na interface | Onde se aplica |
| --- | --- | --- |
| No-show / Marcar no-show / No-shows | Não compareceu / Falta / Faltas | Agenda, detalhe do agendamento, ficha da cliente, faturamento |
| Agendamento confirmado (como pré-requisito de ação do salão) | Status **Agendado** (`"Só agendamentos com status Agendado podem ser concluídos."`) | Validações de conclusão, falta e remarcação |
| Exceções do horário | Encaixe fora do horário de atendimento | Criação e remarcação de agendamento com encaixe |
| Disponibilidade | Horários | Menu e tela de dias e horários de atendimento |
| Janela / Janelas | Horário / Horários / Período | Horários da semana, dias especiais e avaliação de horário |
| Override | Dia especial | Horários e bloqueios |
| Formato YYYY-MM-DD | `"Escolha uma data válida."` | Schemas e validadores de data |
| DDI | Celular com DDD | Campo de WhatsApp e chave Pix telefone |
| Push / Push PWA / Service worker | Notificações no celular | Tela de notificações e sino |
| MiB | MB | Upload e validação de imagens/anexos |
| Ticket médio | Valor médio por atendimento | Faturamento |
| `America/Sao_Paulo`, `America/Noronha`, `America/Manaus`, `America/Rio_Branco` | Horário de Brasília, Horário de Fernando de Noronha, Horário de Manaus, Horário de Rio Branco | Faturamento, configurações, dados do salão |
| Valores crus de enum (`cpf`, `aleatoria`, `sinal`, `total`) | Rótulos legíveis (`CPF`, `Chave aleatória`, `Sinal`, `Total`) | Configurações Pix, checkout e faturamento |
| Mensagem de duplicidade igual para salão e cliente | `"Você já possui..."` (cliente) / `"A cliente já possui..."` (salão) | Agendamento público vs. agendamento manual |
