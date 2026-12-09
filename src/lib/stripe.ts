import { supabase } from './supabase';

type StripeAction = { success: boolean; url?: string; error?: string; code?: string };
type StripeCall = { data?: { url?: string; ok?: boolean; message?: string }; error?: string; code?: string };
export type StripePaymentMethod = 'card' | 'boleto';

async function call(name: string, body?: Record<string, unknown>): Promise<StripeCall> {
  if (!supabase) return { error: 'Supabase não configurado.' };
  const { data, error } = await supabase.functions.invoke(name, { body: body || {} });
  if (error) {
    // Respostas não-2xx da função chegam como FunctionsHttpError; a mensagem útil está no corpo.
    const response = (error as { context?: Response }).context;
    const body = response && typeof response.json === 'function'
      ? await response.json().catch(() => undefined) as { message?: string; code?: string } | undefined
      : undefined;
    console.error(`[stripe] ${name}`, response?.status, body?.message || error.message);
    return { error: body?.message || 'Não foi possível conectar ao serviço de pagamento.', code: body?.code };
  }
  return { data };
}

/** Funções que devolvem um link do Stripe para redirecionar o usuário. */
async function invoke(name: string, body?: Record<string, unknown>): Promise<StripeAction> {
  const { data, error, code } = await call(name, body);
  if (error) return { success: false, error, code };
  if (!data?.url) return { success: false, error: data?.message || 'O Stripe não retornou um link válido.' };
  return { success: true, url: data.url };
}

/**
 * Cartão abre o Checkout do Stripe. Boleto cria a assinatura com fatura mensal
 * por e-mail e devolve a página da fatura (ou volta ao app no teste grátis).
 * `replacePendingBoleto` cancela um boleto da primeira mensalidade ainda não pago.
 */
export const createStripeCheckout = (planName: string, paymentMethod: StripePaymentMethod = 'card', replacePendingBoleto = false) =>
  invoke('stripe-checkout', { planName, paymentMethod, replacePendingBoleto });
export const createStripePortal = () => invoke('stripe-portal');
export const changeStripePlan = async (planName: string): Promise<StripeAction> => {
  const { data, error } = await call('stripe-change-plan', { planName });
  if (error) return { success: false, error };
  return data?.ok ? { success: true } : { success: false, error: data?.message || 'Não foi possível trocar de plano.' };
};
