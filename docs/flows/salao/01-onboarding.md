# Salão — Onboarding e setup inicial

## Atualização de 28/10/2026

A dona configura recebimento Pix em Configurações com a conta bancária atual, sem recriar salão nem abrir conta Efí. Cadastro não prova titularidade/habilitação de produção.


## Objetivo

Permitir que um novo salão se cadastre no Fluy de forma self-service, configure o mínimo necessário para começar a receber agendamentos e obtenha a URL pública para compartilhar com suas clientes.

## Pré-condição de identidade

Antes do onboarding, a pessoa cria a conta no Clerk, confirma o e-mail por
link e o frontend chama `POST /usuarios` com o Bearer token da sessão ativa.
Esse endpoint cria apenas o `usuario` global; ele não cria um salão. Se o
cadastro local foi interrompido, o frontend consulta `GET /usuarios/eu` e
repete o POST idempotente quando receber `404`. Quando a conta existir, o
estado `sem-salao` direciona ao onboarding e `com-salao` direciona ao painel.

## Passo a passo

1. Pessoa acessa a landing do Fluy.
2. Clica em "Criar conta" / "Começar grátis".
3. Clerk coleta nome, sobrenome, e-mail e credencial pelo provedor escolhido.
4. Pessoa confirma o e-mail por link e retorna com uma sessão Clerk ativa.
5. Frontend exibe a conclusão de cadastro e chama `POST /usuarios` com o
   Bearer token. O backend materializa somente a conta global `usuario`.
6. Depois da criação ou consulta bem-sucedida da conta global, o frontend
   direciona para o onboarding do salão.
7. Sistema pede as **informações do salão** (setup mínimo — passo obrigatório):
   - Nome do salão
   - Contato (telefone/WhatsApp)
   - Endereço estruturado (CEP com busca automática, rua/avenida, número, complemento opcional, bairro, cidade e UF)
   - Horário da sua cidade (fuso horário pré-selecionado pelo aparelho quando disponível)
   - Link do seu salão (`{origem}/s/{subdominio}` — sugerido automaticamente a partir do nome e validado quanto à disponibilidade)
8. Backend cria, em uma transação, o `salao`, a membership `usuario_salao` com
   papel de dono, a `configuracao_salao` com defaults e o `profissional` inicial.
9. Sistema provisiona o subdomínio.
10. Ao concluir a criação do salão, o sistema exibe mensagem de sucesso e direciona a dona para a tela de **Primeiros passos** (`/painel/primeiros-passos`), apresentando o checklist de configuração inicial:
   - 1. Cadastrar primeiro procedimento (obrigatório — atalho direto com formulário aberto em `/painel/procedimentos?novo=true`).
   - 2. Definir dias e horários de atendimento (obrigatório — atalho para `/painel/disponibilidade`).
   - 3. Cadastrar chave Pix (recomendado — atalho para `/painel/configuracao`, explicando que sem Pix clientes pagam tudo no salão e não há sinal antecipado).
   - 4. Compartilhar link público (com botões de copiar e compartilhar via Web Share API / WhatsApp).
11. Enquanto houver pendências obrigatórias (sem procedimento ativo ou sem disponibilidade):
   - A agenda exibe, logo abaixo do cabeçalho, uma barra de status "Seu salão ainda não está pronto para operar" com o que falta e atalho para o checklist. Sem pendências, a barra passa a "Tudo certo para você operar", com atalhos para compartilhar o link e para a **Revisão do salão**. Forma de recebimento não impede o salão de operar.
   - A página pública exibe "Este salão ainda está configurando a agenda" com botão para contato via WhatsApp.
12. Demais configurações **assumem defaults sensatos** e ficam disponíveis para ajuste posterior em Configurações:
   - Granularidade: 30min
   - Prazo de reserva sem pagamento: 15min
   - Tolerância de atraso: 15min
   - Antecedência mínima: 2h
   - Antecedência máxima: 60 dias
   - Informações pré-procedimento, mensagem personalizada: vazios (opcional editar)
   - As telas abertas pelo checklist ou pela revisão voltam para a origem depois de salvar. Abertas diretamente, permanecem onde estão.
   - O checklist pode ser pulado ou concluído a qualquer momento, seguindo para a Agenda. Com os 4 passos completos, mostra o estado "Tudo pronto!".
   - A **Revisão do salão** (`/painel/revisao`) resume procedimentos ativos, dias e horários, recebimento e dados do salão, cada um com atalho para editar.
13. O link público do salão fica acessível a qualquer momento em Primeiros passos, na barra de status da agenda (quando o salão está pronto) e em Configurações, na aba Página de agendamento (mesmo que a consulta de regras falhe).
14. Salão pode explorar demais configurações no painel a qualquer momento.

## Variações

- **Sucesso, salão criado:** URL ativa; o salão só recebe agendamentos quando
  concluir os requisitos mínimos de procedimento e disponibilidade.
- **Login com Google:** Clerk cria a sessão; após a confirmação exigida pelo
  provedor, segue para a conclusão da conta global e depois para os dados do salão.
- **Subdomínio já em uso:** sistema pede outro; sugere variações (nome + cidade, nome + numero).
- **Dono abandona no meio do setup:** conta e salão já existem; ao voltar,
  o login direciona ao painel. A conclusão do setup permanece disponível nele.
- **Setup mínimo incompleto:** URL do salão pode existir mas mostra "salão em configuração" para clientes que acessarem.
- **Email já cadastrado:** Clerk oferece login ou recuperação de acesso conforme
  sua configuração.

## Regras de negócio

- **Requisitos mínimos obrigatórios** antes de o salão poder receber agendamentos:
  1. Dados do salão (nome, contato, endereço)
  2. Pelo menos 1 procedimento ativo
  3. Pelo menos 1 janela de disponibilidade
- A validação técnica desses requisitos entra com o fluxo de agendamento no
  Bloco 2.
- **Subdomínio é único no Fluy** — first-come, first-served.
- **Formato do subdomínio:** apenas letras minúsculas, números, hífen. Sem acento ou espaço.
- **A UX do MVP foca em um salão por vez.** O modelo permite múltiplas
  memberships para o mesmo `usuario`; troca de salão fica fora deste fluxo.
- **Autenticação e confirmação de e-mail são responsabilidade do Clerk.**
- **Verificação do telefone/WhatsApp é opcional no MVP.**
- **Cobrança do SaaS** não existe no MVP — decisão adiada; salão usa gratuitamente.
- **Modelagem já preparada para multi-usuário** no salão (dono + funcionários com papéis), mas UI de convite/gestão só entra em versão futura.

## Dependências

- **Provisionamento de subdomínio wildcard SSL** (infra).
- **Clerk** configurado com os provedores de login escolhidos.
- **Modelagem de tenants** (isolamento de dados entre salões).

## Casos extremos (edge cases)

- **Concorrência de subdomínio:** dois usuários tentam registrar o mesmo subdomínio ao mesmo tempo. Segundo recebe erro e escolhe outro.
- **Dono cria conta com email de outro salão:** vira conta pessoal do usuário; salão criado é dele, não do outro salão. (Sem transferência de propriedade no MVP.)
- **Provedor de login falha ou não retorna e-mail verificável:** Clerk interrompe
  o cadastro; o frontend não cria a conta local.
- **Dono não configura janela padrão:** salão não aceita agendamentos, mas fica "criado" no sistema; a janela é configurada posteriormente no painel.
- **Dono desativa todos os procedimentos:** URL pública exibe "sem procedimentos disponíveis"; clientes não conseguem agendar.
- **Ataque/spam de cadastros falsos:** sem cobrança, precisa considerar CAPTCHA e/ou verificação de email.
- **Subdomínio com termo ofensivo/proibido:** precisa lista de palavras bloqueadas ou moderação. Fora do MVP.

## Dúvidas em aberto

- **Trial gratuito x freemium x pago:** decisão adiada — MVP sem cobrança.
- **Dado do salão para nota fiscal (CNPJ, razão social):** entra no onboarding ou depois quando começar a cobrar? Fora do MVP.
- **Wizard vs formulário único no setup:** UX pura — não desenhamos aqui.
- **Salão pode "pausar" a conta temporariamente (viagens, licença)?** Não previsto no MVP; adicionar depois se demanda aparecer.
