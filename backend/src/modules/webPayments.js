/**
 * Web Payments Router Adapter — Delegates strictly to Mercado Pago (sandbox-gated in Phase 2A).
 */

import { createMercadoPagoPreference, processMercadoPagoWebhook } from './mercadoPago.js';

export async function handleWebCheckoutCreate(request, env, jsonResponse, deps = {}) {
  return createMercadoPagoPreference(request, env, jsonResponse, deps);
}

export async function handleWebPaymentWebhook(request, env, jsonResponse, deps = {}) {
  return processMercadoPagoWebhook(request, env, jsonResponse, deps);
}
