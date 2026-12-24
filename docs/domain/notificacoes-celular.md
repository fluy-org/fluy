# Notificações no celular

Três entidades sustentam a notificação que chega ao salão com o Fluy fechado: o **aparelho** que recebe, a **preferência** da pessoa e o **envio** do próximo atendimento que já saiu. A regra de produto está em [Notificações](../features/notificacoes.md); o passo a passo, em [Notificações no celular](../flows/salao/14-notificacoes-celular.md).

---

## `aparelho_notificacao`

### Responsabilidade

Representa um navegador (ou o Fluy instalado) em que a pessoa ativou as notificações. Pertence a um `usuario_salao`.

### Atributos principais

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | UUID | Sim | Identificador único. |
| `salao_id` | UUID | Sim | Salão cujos eventos o aparelho recebe. |
| `usuario_salao_id` | UUID | Sim | Pessoa dona do aparelho naquele salão. |
| `endereco` | string | Sim | Endereço no serviço de notificação do navegador. Único no sistema inteiro. |
| `chave_p256dh`, `chave_auth` | string | Sim | Chaves do navegador que cifram o conteúdo. |
| `criado_em`, `atualizado_em` | timestamp | Sim | Criação e última ativação. |

### Observações

- **Um aparelho pertence a uma conta só.** Ativar em outra conta transfere o aparelho; a conta anterior para de receber nele.
- **Até 10 aparelhos por pessoa em cada salão.** Ao ativar o 11º, sai o que foi ativado há mais tempo.
- **O endereço vem do navegador e o servidor chama esse endereço.** Só são aceitos HTTPS e os serviços conhecidos de Google, Apple, Mozilla e Microsoft.
- **Aparelho morto é apagado** quando o serviço responde que o endereço não existe mais (404 ou 410).

---

## `preferencia_notificacao`

### Responsabilidade

Guarda o que a pessoa quer receber naquele salão. Vale para todos os aparelhos dela. Sem linha, valem os padrões.

### Atributos principais

| Campo | Tipo | Padrão | Descrição |
|---|---|---|---|
| `usuario_salao_id` | UUID | — | Dono da escolha. Único. |
| `novos_agendamentos` | boolean | ligado | Agendamento novo e pagamento confirmado. |
| `cancelamentos` | boolean | ligado | Cancelamento pela cliente. |
| `proximo_atendimento` | boolean | ligado | Aviso antes de cada atendimento. |
| `antecedencia_min` | `antecedencia_proximo_atendimento_min` | 30 | Quanto tempo antes avisar. |
| `lembretes_do_dia` | boolean | ligado | Lembretes que vencem hoje. |

---

## `envio_proximo_atendimento`

### Responsabilidade

Marca que a pessoa já foi avisada de um horário. É o que impede repetir o aviso, inclusive com dois servidores ligados ao mesmo tempo.

### Observações

- **Único por agendamento, pessoa e horário.** Guarda o horário avisado, não o atual: remarcar libera um aviso novo.
- **É gravado antes do envio.** Se o serviço de notificação falhar naquele instante, o aviso não é repetido.
- **Não vira item no sino.** Lá ele ficaria velho em pouco tempo.

---

## Enums

### `antecedencia_proximo_atendimento_min`

`10`, `30`, `60` ou `120` minutos.
