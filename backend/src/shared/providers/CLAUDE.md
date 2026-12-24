# Provedores externos

Cada subpasta adapta um SDK externo a um contrato interno e expõe o token pelo
módulo global correspondente.

## Mapa

- `clerk/`: fornece `AUTHENTICATION_PROVIDER` e seleciona Clerk ou o adaptador
  de desenvolvimento conforme a configuração.
- `r2/`: fornece `STORAGE_PROVIDER` pela implementação compatível com S3.
- `web-push/`: fornece `PUSH_PROVIDER`; sem as chaves VAPID, não envia nada.

## Regra

Features consomem `modules/auth/contracts`, `shared/storage/contracts` ou
`shared/push/contracts`, nunca os clientes Clerk, S3 ou web-push. Novos
provedores mantêm SDK, credenciais e tratamento específico dentro do adaptador
e preservam o contrato público.

## Atenção

Pare e reavalie se a troca de provedor exige mudar uma feature consumidora.
