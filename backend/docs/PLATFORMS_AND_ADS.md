# Dependências de Plataformas e Anúncios — Ilha dos Sonhos (Fase 2A — Documentação)

> **Status:** Apenas preparação documental. Nenhum SDK comercial ativo ou anúncio real foi integrado. A opção de "remover anúncios" permanece **permanentemente descartada** conforme decisão do proprietário.

---

## 1. Google Play Billing (Android via Google Play Store)
- **Escopo estrito:** Exclusivo para builds distribuídos pela **Google Play Store** (`DISTRIBUTION_CHANNELS.ANDROID_PLAY`).
- **APK Direto (`ilhadossonhos.online/downloads/ilha-dos-sonhos.apk`):** Classificado como `ANDROID_DIRECT_APK` — **nunca** presume disponibilidade de Google Play Billing.
- **Dependências antes de ativar:**
  1. Conta Google Play Console aprovada (`US$ 25` taxa única) + adesão ao programa de taxa reduzida de `15%` (*First $1M*).
  2. Cadastro dos 4 produtos consumíveis (SKUs):
     - `ilha_coins_brisa_10000` (`R$ 4,90`)
     - `ilha_coins_mare_35000` (`R$ 11,90`)
     - `ilha_coins_arquipelago_100000` (`R$ 27,90`)
     - `ilha_coins_horizonte_250000` (`R$ 59,90`)
  3. Conta de serviço Google Cloud com permissão `androidpublisher` (para `purchases.products.get` + `purchases.products.consume` no backend).
  4. Tópico Google Cloud Pub/Sub para **RTDN** (*Real-Time Developer Notifications* — reembolsos e revogações).
  5. Plugin Capacitor nativo de Google Play Billing (somente na build Play Store).

---

## 2. Google AdMob — Anúncios Recompensados (Android)
- **Escopo:** Somente no Android, 100% voluntário nos barquinhos (máx. 1 barco ativo por vez, máx. 6/24h móvel, cooldown 6 min, teto rígido validado no servidor).
- **Dependências antes de ativar:**
  1. Conta Google AdMob criada e app aprovado.
  2. Criação de bloco de anúncio **Rewarded** e configuração da URL de callback **SSV** apontando para `/v1/webhooks/admob/ssv`.
  3. Fetch e cache seguro das chaves públicas ECDSA oficiais de `https://www.gstatic.com/admob/reward/verifier-keys.json` no Worker (o verificador criptográfico ECDSA P-256 já está implementado e testado em `backend/src/modules/security.js`).
  4. Integração do plugin Capacitor AdMob (`@capacitor-community/admob`) + consentimento UMP/LGPD.

---

## 3. Anúncios Recompensados na Web (`/jogar/` — Jogos HTML5)
- **Provedor principal compatível (documentação oficial Google):** **Google AdSense H5 Games Ads (Ad Placement API)**
  - **Formato:** `adBreak({ type: 'reward', beforeReward, adDismissed, adViewed, adBreakDone })` — estritamente *opt-in*, nunca forçado.
  - **Exigências de aprovação:** Programa mediante candidatura (*by-application*) vinculada a uma conta AdSense aprovada; exige domínio próprio em conformidade, política de privacidade LGPD publicada, `ads.txt` válido e ausência de recompensas com valor monetário fora do jogo.
  - **Limitação técnica importante:** A Ad Placement API não oferece SSV nativo idêntico ao AdMob; por isso, na Web o backend deverá aplicar **validação de sessão + limite estrito 6/24h + cooldown de 6 min + token efêmero de oportunidade** emitido antes de `showAdFn()` para mitigar abuso.
- **Alternativas secundárias (apenas se houver distribuição futura em portais HTML5):** CrazyGames SDK, Poki SDK ou GameDistribution (exigem submissão e aprovação editorial específica de cada portal).

---

## 4. Google AdSense (Site Institucional)
- **Escopo estrito:** Exclusivamente em `https://ilhadossonhos.online/` e `/download.html`, em espaços editoriais discretos bem abaixo do conteúdo (nunca sobre `JOGAR` ou `BAIXAR APK`, e **nunca** dentro de `/jogar/` ou do APK).
- **Dependências antes de ativar:**
  1. Preenchimento dos dados reais do Controlador e contato LGPD em `site/privacidade.html` e `site/suporte.html`.
  2. Publicação das páginas institucionais e aprovação do domínio no Google AdSense.
  3. Inserção do Publisher ID real em `site/ads.txt` e ativação do consentimento em `site/site.js`.
