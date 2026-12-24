# Notificações no celular em produção

## Variáveis

| Variável | Conteúdo |
| --- | --- |
| `VAPID_PUBLIC_KEY` | Chave pública do par |
| `VAPID_PRIVATE_KEY` | Chave privada do par. Segredo: não vai para o repositório nem para conversas |
| `VAPID_SUBJECT` | Opcional. Contato do remetente, `https://...` ou `mailto:...`. Padrão: `https://fluy.pages.dev` |

1. No próprio computador, gere o par **uma única vez**: `npx web-push generate-vapid-keys`.
2. No Render, abra o serviço da API, **Environment**, e cadastre as duas chaves na mesma gravação. Só uma delas faz a API recusar a configuração e o Render manter a versão anterior no ar.
3. Salve e espere o deploy. A tela **Notificações no celular** deixa de dizer que a função não está disponível.

Trocar o par depois desliga todos os aparelhos já ativados: cada pessoa precisa ativar de novo.

## Migration

A `0019_notificacoes_celular` só cria três tabelas e um índice em `agendamento`; não altera nem apaga dados. Aplique antes de publicar a API.

## Servidor que dorme

O próximo atendimento sai de uma rotina que roda a cada minuto **dentro da API**. Em plano que desliga o serviço sem uso, a rotina para junto: o aviso atrasa até alguém acordar o servidor e, se o atendimento já começou, não sai. O mesmo vale para o lembrete do dia. Agendamento, cancelamento e pagamento não são afetados, porque o próprio pedido acorda a API.
