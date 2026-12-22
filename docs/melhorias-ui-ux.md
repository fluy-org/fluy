# Melhorias UI/UX e Problemas

Lista simples de correções e melhorias para ir marcando conforme for feito.

---

## Problemas (corrigir primeiro)

- [x] **Formulários sem feedback ao enviar com erro (todos os formulários)**
  - Ex.: no onboarding (*"Crie seu salão"*), ao clicar em criar com algum campo inválido, nada acontece visualmente. A pessoa tem que adivinhar que há erro lá em cima.
  - **O que fazer:** ao enviar com erro, mostrar feedback claro imediatamente e rolar/focar no primeiro campo inválido.

- [x] **Roteamento e callbacks pós-ação (`on-success` / `on-error`)**
  - Revisar para onde cada tela manda o usuário depois de salvar/criar/editar, considerando de onde ele veio:
    - [x] **Criação de procedimento (vinda de "Primeiros passos"):** hoje manda para a tela do procedimento em vez de voltar para *Primeiros passos*. Se veio de *Primeiros passos*, deve voltar para lá; se criou fora do onboarding, mantém o retorno para a tela do procedimento.
    - [x] **Disponibilidade de horários:** exibe *"Disponibilidade salva com sucesso"*, mas deixa a pessoa presa na tela em vez de voltar para onde ela estava.
    - [x] **Configurações do salão:** hoje só exibe toast e fica na tela. Definir o padrão certo (ex.: se veio de fluxo guiado como *Primeiros passos*, salva e volta; se entrou direto nas Configurações, salva e fica com estado claro de salvo).
    - [x] Revisar os demais passos de *Primeiros passos* e outras telas de cadastro/edição com o mesmo comportamento.

- [x] **Barra de "Alterações não salvas" abaixo do menu de navegação (Disponibilidade de horários)**
  - Os botões **Cancelar** e **Salvar** aparecem embaixo da dock inferior (`Agenda`, `Procedimentos`, etc.), colados na borda inferior.
  - **O que fazer:** posicionar a barra **acima** do menu de navegação inferior e checar outras telas que tenham barra fixa no rodapé.

- [x] **Usuário fica preso em "Primeiros passos" ao concluir tudo**
  - Depois de completar todos os passos do onboarding inicial, não há saída clara além do botão **Voltar** no topo.
  - **O que fazer:** mostrar estado claro de conclusão com botão principal para ir para o painel/Agenda (e opção de pular/concluir).

---

## Melhorias de UI/UX

### Regras globais

- [x] **Remover bordas brancas em todo o app**
  - Cards, caixas de link, inputs e containers com borda branca pesada deixam o visual datado (aparece em *Primeiros passos*, *Configurações do salão*, bloco de compartilhamento na *Agenda*, etc.). Trocar por um acabamento mais limpo e moderno.

- [x] **Barra de pesquisa com borda dupla**
  - O campo (`Buscar por nome ou WhatsApp`) tem um vão escuro e uma borda externa em volta. Deve ter **apenas um fundo limpo**, sem borda dupla. Revisar todas as barras de pesquisa.

- [x] **Safe area superior em rosa/salmão (verificar no app)**
  - Nos prints de iPhone, a barra de status no topo fica rosa/salmão destoando do cabeçalho escuro (observado no onboarding, *Primeiros passos*, *Disponibilidade* e *Ficha da cliente*).

### Navegação e layout

- [x] **Navegação mobile: unificar dock inferior e menu hambúrguer** *(em aberto)*
  - Hoje existem dois menus concorrentes: a dock moderna embaixo e o hambúrguer no topo direito (sidebar padrão).
  - Ideias levantadas: dock arrastável para cima (com indicação clara do gesto) ou outra solução moderna de design mobile. Pesquisar opções antes de implementar.

- [x] **Compartilhar link do salão: tirar o card da Agenda**
  - O quadrado grande com borda branca no topo da *Agenda* polui uma tela que já é complexa.
  - **O que fazer:** remover esse bloco da *Agenda* e manter o compartilhamento em um lugar claro e fácil (ex.: aba de página em *Configurações do salão* e/ou na barra de "pronto para operar").

### Telas específicas

- [x] **Onboarding — "Crie seu salão"** (`onboarding.page.html`)
  - Modernizar o visual da tela: campos empilhados com divisórias finas parecem datados e ficam apertados com o teclado aberto.
  - Botão **Sair** no topo com gradiente muito chamativo para uma ação secundária.
  - Subtítulo ficando cortado abaixo do cabeçalho ao rolar.

- [x] **Primeiros passos — "Configure seu salão"**
  - Modernizar a tela, remover bordas brancas dos cards e melhorar o espaçamento lateral (hoje tudo cola nos cantos).
  - Dar mais respiro abaixo do cabeçalho e suavizar o banner verde de *"Salão criado com sucesso!"*.

- [x] **Indicador de "pronto para operar" + tela de revisão**
  - Substituir a dúvida do *"Primeiros passos"* por uma **barra de status logo abaixo do header da logo** (estilo tour guiado):
    - Enquanto pendente: avisar que ainda não está pronto para operar e mostrar o que falta.
    - Quando tudo pronto: avisar *"Tudo certo para você operar, você já pode compartilhar seu salão"*.
  - Ter uma **tela de revisão simples** com resumo dos procedimentos, dias/horários de operação e atalhos para corrigir ou editar.

- [x] **Configurações do salão**
  - Separar os cards (hoje grudados uns nos outros) e ajustar padding interno (título *"Página de agendamento"* colado no topo do card).
  - Reorganizar em **abas (tabs) no topo** no mesmo estilo do menu principal da plataforma: **Recebimento/Pix**, **Página de agendamento**, **Dados do salão**, **Regras de funcionamento**.
  - **Navegação por URL** (nada de estado apenas em memória), preservando reload, histórico e link direto.

- [x] **Ficha da cliente**
  - Reorganizar o visual das seções (*Notas*, *Histórico de agendamentos*, *Imagens de referência*, *Anexos internos*), principalmente quando estão vazias (hoje ficam só textos soltos no fundo).
  - Melhorar os estados vazios e padronizar tamanho/alinhamento dos botões **Adicionar nota** e **Criar agendamento**.

- [x] **Lembretes — botão "Novo lembrete"** *(apenas front-end)*
  - Hoje só dá para criar lembrete entrando no perfil da cliente.
  - **O que fazer:** adicionar um botão **Novo lembrete** na própria tela de *Lembretes*, permitindo escolher a cliente e criar o lembrete usando o fluxo já existente.
