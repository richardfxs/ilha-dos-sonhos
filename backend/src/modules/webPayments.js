/**
 * Web Payments Router Adapter — Delegates strictly to Mercado Pago Orders API (sandbox-gated).
 */

import { createMercadoPagoOrder, processMercadoPagoOrderWebhook } from './mercadoPago.js';

export async function handleWebCheckoutCreate(request, env, jsonResponse, deps = {}) {
  return createMercadoPagoOrder(request, env, jsonResponse, deps);
}

export async function handleWebPaymentWebhook(request, env, jsonResponse, deps = {}) {
  return processMercadoPagoOrderWebhook(request, env, jsonResponse, deps);
}
