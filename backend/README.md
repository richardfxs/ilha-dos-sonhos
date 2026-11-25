# Backend de Monetização — Ilha dos Sonhos (Cloudflare Workers + D1)

> **Status:** Arquitetura preparada em modo seguro (sem deploy, sem credenciais, sem cobranças ou anúncios ativos).  
> Este diretório **não** é empacotado no Vite, no site estático nem no APK Android. Nenhum segredo deve jamais ser commitado aqui ou exposto no cliente.

## 1. Arquitetura de Módulos

| Módulo | Responsabilidade |
|---|---|
| `src/index.js` | Roteador HTTP do Worker, CORS restrito (`https://ilhadossonhos.online`), headers de segurança e `/health` |
| `src/config/commercial.js` | Fonte autoritativa de pacotes (`10k / 35k / 100k / 250k`), preços e tabela de anúncios por fase |
| `src/modules/identity.js` | Identidade recuperável (e-mail/magic-link ou Google Play Games) e vínculo de dispositivos |
| `src/modules/wallet.js` | Carteira autoritativa, histórico, reconciliação de pendentes/reembolsos e créditos idempotentes |
| `src/modules/googlePlayBilling.js` | Validação de compras via Google Play Developer API (`purchases.products.get`) e RTDN/reembolsos |
| `src/modules/webPayments.js` | Checkout e webhooks Web (Mercado Pago, Stripe ou Asaas — provedor a confirmar) |
| `src/modules/admobSsv.js` | Callback SSV (*Server-Side Verification*) do Google AdMob com validação de assinatura ECDSA |
| `src/modules/adLimits.js` | Motor de janela móvel de 24h (máx. 6 anúncios), cooldown de 6 min e teto rígido de moedas |

## 2. Limites e Custos Previstos (Cloudflare Workers + D1)

| Recurso | Plano Free (Inicial) | Plano Workers Paid (`US$ 5/mês`) |
|---|---|---|
| **Workers Requests** | `100.000 req/dia` | `10 milhões req/mês` (+US$ 0,30 / milhão extra) |
| **D1 Reads** | `5 milhões linhas/dia` | `25 bilhões linhas/mês` |
| **D1 Writes** | `100.000 linhas/dia` | `50 milhões linhas/mês` |
| **D1 Storage** | `5 GB` total | `5 GB` inclusos (+US$ 0,75 / GB extra) |
| **Custo inicial estimado** | **`R$ 0/mês`** *(suficiente para lançamento e milhares de jogadores/dia)* | ~`R$ 28–32/mês` ao escalar |

## 3. Backups e Continuidade (D1)

1. **D1 Time Travel (nativo):** Permite restauração *point-in-time* para qualquer minuto dos últimos 7 dias (Free) ou 30 dias (Paid).
2. **Exportação lógica periódica:** Após ativação em produção, agendar exportação semanal via `wrangler d1 export ilha-dos-sonhos-monetization --remote --output=backup.sql` em bucket privado criptografado (R2 com versionamento).
3. **Imutabilidade do ledger:** `wallet_transactions` é *append-only* (reembolsos geram lançamento negativo vinculado ao `provider_tx_id`, nunca `DELETE`).

## 4. Segurança e Segredos

Todos os segredos devem ser configurados exclusivamente via `wrangler secret put` (nunca em `wrangler.toml` ou código):
- `SESSION_SIGNING_SECRET` — HMAC/JWT para sessões de identidade recuperável.
- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` — Conta de serviço com escopo mínimo `androidpublisher`.
- `WEB_PAYMENT_SECRET_KEY` / `WEB_PAYMENT_WEBHOOK_SECRET` — Credenciais do provedor Web escolhido.
- `ADMOB_SSV_EXPECTED_APP_ID` — ID do app AdMob (chaves públicas ECDSA são obtidas diretamente de `https://www.gstatic.com/admob/reward/verifier-keys.json`).

## 5. Dependências Externas antes do Deploy

1. Conta Cloudflare criada pelo proprietário + banco D1 provisionado.
2. Conta Google Play Console + SKUs cadastrados (`ilha_coins_brisa_10000`, `ilha_coins_mare_35000`, `ilha_coins_arquipelago_100000`, `ilha_coins_horizonte_250000`).
3. Provedor de pagamentos Web escolhido e conta verificada (Mercado Pago / Stripe / Asaas).
4. Conta Google AdMob aprovada com SSV apontando para o domínio do Worker.
