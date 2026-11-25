# Guia de Provisionamento — Cloudflare Workers + D1 (Ilha dos Sonhos)

> **IMPORTANTE:** Nenhum comando abaixo foi executado ainda. Execute apenas após revisão e autorização expressa do proprietário. Publique **primeiro somente em `staging` (homologação)**.

---

## 1. Recursos Cloudflare que Precisam Ser Criados

1. **Banco D1 de Homologação:** `ilha-dos-sonhos-monetization-staging`
2. **Worker de Homologação:** `ilha-dos-sonhos-api-staging`
3. *(Futuro — após homologação aprovada)* **Banco D1 de Produção:** `ilha-dos-sonhos-monetization-prod`
4. *(Futuro — após homologação aprovada)* **Worker de Produção:** `ilha-dos-sonhos-api-prod` + rota DNS dedicada (ex.: `api.ilhadossonhos.online`) + regra WAF Rate Limiting no painel Cloudflare.

---

## 2. Comandos de Provisionamento (Passo a Passo para Homologação)

Execute a partir da pasta `backend/` com Wrangler (`npx wrangler`):

### Passo 1 — Autenticar na conta Cloudflare (Windows PowerShell: use `npx.cmd`)
```powershell
cd backend
npx.cmd wrangler login
npx.cmd wrangler whoami
```

### Passo 2 — Verificar recursos existentes (evitar duplicação) e criar D1 de homologação
```powershell
npx.cmd wrangler d1 list
# Se ilha-dos-sonhos-monetization-staging ainda não existir:
npx.cmd wrangler d1 create ilha-dos-sonhos-monetization-staging
```
Copie o `database_id` retornado pela Cloudflare.

### Passo 3 — Configurar `backend/wrangler.toml`
1. Copie `backend/wrangler.toml.example` para `backend/wrangler.toml`.
2. Descomente o bloco `[[env.staging.d1_databases]]` e insira o `database_id` real de homologação.
3. Somente após verificar o domínio no painel do **Resend**, defina `RESEND_FROM_EMAIL` (remetente autorizado do domínio verificado) e `RESEND_DOMAIN_VERIFIED = "true"`.

### Passo 4 — Aplicar as migrações SQL (`0001` e `0002`) no D1 de homologação
```powershell
npx.cmd wrangler d1 migrations apply ilha-dos-sonhos-monetization-staging --remote --env staging
```

### Passo 5 — Configurar os Secrets de Homologação (NUNCA em arquivos versionados)
```powershell
# Segredo aleatório (>= 32 bytes hex/base64) para assinatura de sessões de homologação
npx.cmd wrangler secret put SESSION_SIGNING_SECRET --env staging

# Chave API oficial do Resend (prefixo re_...)
npx.cmd wrangler secret put RESEND_API_KEY --env staging

# Credenciais de TESTE (sandbox) da aplicação no Mercado Pago Developers (prefixo TEST-...)
npx.cmd wrangler secret put MERCADO_PAGO_ACCESS_TOKEN --env staging
npx.cmd wrangler secret put MERCADO_PAGO_WEBHOOK_SECRET --env staging
```

### Passo 6 — Publicar SOMENTE em Homologação (`staging`)
```powershell
npx.cmd wrangler deploy --env staging
```
Depois verifique o diagnóstico seguro:
```powershell
curl.exe https://ilha-dos-sonhos-api-staging.<seu-subdominio>.workers.dev/health
```

---

## 3. Política de Logs (Segurança e LGPD)

- **Nunca registrar em logs:** `Authorization`, `x-signature`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET`, `SESSION_SIGNING_SECRET`, e-mail em texto claro, CPF/dados bancários ou payloads crus de pagamento.
- **Permitido em logs estruturados:** `requestId`, `event`, `environment`, `orderId`, `packId`, `status`, `httpStatus`, `reasonCode`.

---

## 4. Estratégia de Backup e Recuperação (Cloudflare D1)

1. **D1 Time Travel (nativo):**
   - Plano Free: restauração *point-in-time* dos últimos **7 dias**.
   - Plano Paid (`US$ 5/mês`): restauração *point-in-time* dos últimos **30 dias**.
   - Comando de restauração de emergência: `npx wrangler d1 time-travel restore ilha-dos-sonhos-monetization-staging --timestamp="<ISO-8601>" --env staging`
2. **Exportação lógica periódica:**
   - `npx wrangler d1 export ilha-dos-sonhos-monetization-staging --remote --env staging --output=backup.sql`
   - Em produção, armazenar snapshots criptografados fora da pasta pública (ex.: bucket privado Cloudflare R2 com versionamento).
3. **Integridade do ledger:** `wallet_transactions` é *append-only* (reembolsos e estornos geram lançamento negativo vinculado ao `provider_tx_id`, nunca `DELETE`).

---

## 5. Limites e Custos Oficiais Consultados (Cloudflare Workers + D1)

| Recurso | Plano Free (`$0/mês`) | Plano Workers Paid (`$5/mês`) |
|---|---|---|
| **D1 Row Reads** | `5 milhões / dia` *(reset 00:00 UTC)* | `25 bilhões / mês` (+`$0,001`/M) |
| **D1 Row Writes** | `100.000 / dia` *(reset 00:00 UTC)* | `50 milhões / mês` (+`$1,00`/M) |
| **D1 Storage** | `5 GB` total (`500 MB` máx. por DB) | `5 GB` inclusos (`10 GB` máx. por DB; +`$0,75`/GB) |
| **D1 Queries / Invocação** | `50` | `1.000` |
| **D1 Time Travel** | `7 dias` | `30 dias` |
| **Egress / Tráfego** | `$0` | `$0` |
| **Workers Requests** | `100.000 / dia` | `10 milhões / mês` (+`$0,30`/M) |

> *Atenção técnica:* No D1, *row reads* contabilizam linhas **escaneadas**, não apenas retornadas. Todas as tabelas de `0001_initial_monetization.sql` possuem chaves primárias e índices explícitos (`idx_sessions_player`, `idx_wallet_tx_player_created`, `idx_orders_player_status`, `idx_ad_grants_player_time`) para evitar *full table scans*.
