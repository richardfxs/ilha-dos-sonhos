# Identidade e Recuperação de Carteira — Ilha dos Sonhos

> **Decisão Oficial Registrada:** O proprietário escolheu **Opção A — E-mail OTP / Magic Link**.  
> **Status:** Arquitetura preparada em `backend/migrations/0002_email_otp_identity.sql` e `backend/src/modules/identity.js` (modo agnóstico a provedor; **nenhum serviço de e-mail conectado ou contratado ainda**).  
> **Regras preservadas:** Jogadores gratuitos **nunca** são obrigados a criar conta; o saldo local (`money`) dos saves existentes permanece 100% preservado e **nunca** é migrado automaticamente para a carteira comercial.

---

## 1. Arquitetura Implementada (Opção A — E-mail OTP / Magic Link)

- **Privacidade por padrão:** E-mail normalizado nunca é armazenado em texto claro nas tabelas `players` ou `auth_otp_challenges` — apenas `SHA-256(email + pepper)` + dica mascarada (`r***@dominio.com`).
- **Código OTP seguro:** 6 dígitos gerados por `crypto.getRandomValues`, armazenados apenas como hash `SHA-256(pepper + challengeId + code)`.
- **Expiração e uso único:** TTL estrito de **10 minutos** (`expires_at`) e consumo atômico de uso único (`UPDATE ... SET used_at = ? WHERE id = ? AND used_at IS NULL`).
- **Proteção contra força bruta e abuso:** Limite de **5 tentativas** por código (bloqueio automático `429 OTP_MAX_ATTEMPTS_EXCEEDED`) + rate limiting por hash de e-mail (`5` solicitações / 15 min) + rate limiting por IP no roteador.
- **Sessões revogáveis:** Token assinado HMAC-SHA256 com validade de 30 dias registrado por `token_hash` em `player_sessions` e revogável imediatamente via `POST /v1/identity/session/revoke`.
- **Recuperação entre dispositivos:** Novo login com o mesmo e-mail recupera o mesmo `player_id` em qualquer aparelho (Web, APK Direto ou Android Play).
- **Vinculação voluntária de slots:** `POST /v1/identity/slots/link` registra `player_slot_links` sem jamais migrar saldo local (`localBalanceMigrated: false`).

---

## 2. Comparativo de Provedores de E-mail Transacional (Fontes Oficiais)

Nenhum provedor foi escolhido ou conectado. Abaixo estão os 4 candidatos compatíveis com Cloudflare Workers (`fetch` HTTP REST, sem SMTP):

| Provedor | Plano Gratuito (Oficial) | Plano Pago Inicial | Compatibilidade Workers | Pontos de Atenção / Limitações |
|---|---|---|---|---|
| **Resend** | **`$0/mês`**: `3.000 e-mails/mês` e `100 e-mails/dia` (reset 00:00 UTC), até 3 domínios verificados, sem marca no rodapé | Pro a partir de **`$20/mês`** (remove limite diário) | **Excelente** (API REST moderna `POST /emails`) | No Free, acima de 100/dia retorna `429` sem fila automática. |
| **Brevo** | **`$0/mês`**: `300 e-mails/dia` (~`9.000/mês`), sem cartão, fila temporária de até 1.000 e-mails | Starter a partir de **`$9–$17/mês`** (remove limite diário) | **Boa** (API REST `POST /v3/smtp/email`) | Plano gratuito inclui rodapé fixo *"Sent with Brevo"*; remover marca exige plano superior/add-on. |
| **Postmark** | **`$0/mês` (Developer)**: `100 e-mails/mês` (hard stop, nunca expira, excelente entregabilidade OTP) | Basic a partir de **`$15/mês`** (`10.000 e-mails/mês`) | **Excelente** (API REST dedicada a transacional) | Limite de 100/mês no gratuito é apenas para testes; exige migração para pago ao lançar. |
| **Amazon SES** | Sem free tier contínuo dedicado para contas novas (créditos iniciais AWS de até `$200`) | Essentials: **`$0,16 / 1.000 e-mails`** (ou `$0,10/1k` à-la-carte) | Média (exige assinatura AWS SigV4 no Worker) | Exige aprovação para sair do sandbox SES e configuração de conta AWS. |

### Recomendação Técnica para Aprovação do Proprietário
- **Para Homologação e Lançamento Inicial:** **Resend (Free `$0/mês` — 3.000/mês, 100/dia)** pela integração direta em 1 chamada `fetch` no Cloudflare Worker, ótima entregabilidade de OTP e ausência de rodapé promocional — **ou Brevo (Free `$0/mês` — 300/dia)** caso deseje margem diária 3× maior sem custo inicial (aceitando o rodapé *"Sent with Brevo"*).
- **Para Escala Futura (>10.000 OTPs/mês):** **Amazon SES** (`$0,16/1k`) ou **Postmark** (`$15/mês` para 10k com foco máximo em entregabilidade de OTP).
