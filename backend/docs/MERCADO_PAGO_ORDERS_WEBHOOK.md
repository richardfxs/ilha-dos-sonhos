# Mercado Pago — API de Orders + Webhook (Staging / Homologação)

> **Status:** Documentação de preparação para homologação. **NÃO configurar ainda em produção.**  
> **Compatibilidade com Checkout Pro:** Confirmada pela documentação oficial do Mercado Pago — a **API de Orders** (`POST /v1/orders` com `type: "online"` e `processing_mode: "manual"`) é o caminho oficial moderno e recomendado para **Checkout Pro**, substituindo a API legada de Preferências (`POST /checkout/preferences`).

---

## 1. URL Definitiva do Webhook (Staging)

```text
https://ilha-dos-sonhos-api-staging.memphicons.workers.dev/v1/webhooks/web/payments
```

*(A URL de produção só será definida após conclusão integral da homologação e autorização expressa do proprietário.)*

---

## 2. Eventos Exatos para Selecionar no Painel Mercado Pago

No painel **Suas integrações → Ilha dos Sonhos → Webhooks → Modo de teste**:
- Selecionar o tópico/evento: **`Order (Mercado Pago)`** (`type: "order"`).
- **Não** é necessário selecionar eventos legados de `Pagamentos` se o fluxo for 100% via API de Orders (o Worker ignora com `200 OK` tópicos fora de `order`/`orders`).

---

## 3. Formato de Assinatura Esperado (`x-signature`)

O Mercado Pago envia os headers:
```http
x-signature: ts=1742505638683,v1=<hmac_sha256_hex>
x-request-id: <uuid_da_requisicao>
```

Manifesto assinado com **HMAC-SHA256** usando `MERCADO_PAGO_WEBHOOK_SECRET` (comparação em tempo constante):
```text
id:<data.id>;request-id:<x-request-id>;ts:<ts>;
```
- `ts` pode vir em **milissegundos** (13 dígitos, padrão Orders API) ou **segundos** (10 dígitos); o backend normaliza ambos e rejeita timestamps com defasagem superior a 5 minutos (`STALE_WEBHOOK_TIMESTAMP` → `401`).
- Nunca confiamos no corpo do webhook para liberar moedas: o Worker consulta diretamente `GET https://api.mercadopago.com/v1/orders/{data.id}` usando `Authorization: Bearer <MERCADO_PAGO_ACCESS_TOKEN>`.

---

## 4. Secrets Necessários em Staging (via Wrangler CLI — nunca no chat/Git)

```powershell
cd C:\Users\Particular\Desktop\parque-ilha-threejs\backend
npx.cmd wrangler secret put MERCADO_PAGO_ACCESS_TOKEN --env staging
npx.cmd wrangler secret put MERCADO_PAGO_WEBHOOK_SECRET --env staging
```
- `MERCADO_PAGO_ACCESS_TOKEN` *(credencial de teste gerada em **Modo de teste / Credenciais de teste** do painel Mercado Pago — na arquitetura atual do Mercado Pago, tokens de teste e de Contas de Teste usam o prefixo `APP_USR-...`, não necessariamente `TEST-...`)*
- Use sempre **Conta de Comprador de Teste** + **Cartões de Teste** em janela anônima para homologação; nunca use credenciais de produção em staging.

---

## 5. Exemplos de Payloads (Orders API)

### Sinal recebido no Webhook (`POST /v1/webhooks/web/payments`)
```json
{
  "id": "18b647163d727658",
  "live_mode": false,
  "type": "order",
  "api_version": "v1",
  "action": "order.processed",
  "data": {
    "id": "ORD01M28P44G5FG8RJPM579EH56FV"
  }
}
```

### Resposta consultada em `GET /v1/orders/{id}` (Fonte Autoritativa)
```json
{
  "id": "ORD01M28P44G5FG8RJPM579EH56FV",
  "type": "online",
  "processing_mode": "manual",
  "status": "processed",
  "status_detail": "accredited",
  "total_amount": "11.90",
  "currency": "BRL",
  "external_reference": "ord_1795642367521_a1b2c3d4",
  "items": [
    {
      "id": "web_coins_mare_35000",
      "title": "Ilha dos Sonhos — Pacote Maré",
      "quantity": 1,
      "unit_price": 11.9,
      "currency_id": "BRL"
    }
  ],
  "transactions": {
    "payments": [
      {
        "id": "PAY01ABC",
        "amount": "11.90",
        "status": "processed",
        "status_detail": "accredited"
      }
    ]
  }
}
```

---

## 6. Mapeamento de Estados no Backend

| Estado da Order (`status`) | Ação no Backend (`purchase_orders` + `wallet_transactions`) | Moedas Creditadas |
|---|---|---:|
| `created` / `action_required` | Atualiza pedido para `pending` | `0` |
| `failed` / `canceled` / `expired` | Atualiza pedido para `failed` | `0` |
| `processed` (`accredited`) | Valida `external_reference`, `BRL`, valor exato em centavos e SKU → crédito atômico idempotente + pedido `confirmed` | `coins_expected` *(1×)* |
| `refunded` / `charged_back` | Atualiza pedido para `refunded`/`revoked` → reversão negativa atômica idempotente *(somente se previamente creditado)* | `-coins_expected` *(1×)* |

---

## 7. Procedimento de Teste em Homologação (Após Autorização)

1. Aplicar `0003_orders_api_fields.sql` no D1 de staging (`--remote --env staging`).
2. Cadastrar `MERCADO_PAGO_ACCESS_TOKEN` (`TEST-...`) e `MERCADO_PAGO_WEBHOOK_SECRET` no Worker de staging.
3. Ativar `WEB_PAYMENTS_ENABLED = "true"` apenas em `[env.staging.vars]` e reimplantar `--env staging`.
4. Configurar a URL acima no modo de teste do painel Mercado Pago (evento `Order (Mercado Pago)`).
5. Autenticar sessão de teste via OTP → criar Order (`POST /v1/billing/web/checkout`) → completar checkout sandbox com comprador de teste → confirmar entrega do webhook, crédito idempotente exato no D1, rejeição de duplicatas e reversão em reembolso.
