import { createClient } from 'npm:@supabase/supabase-js@2'
import { BOLETO_DAYS_UNTIL_DUE, ensurePlanPrice, isAwaitingFirstBoleto, LIVE_STATUSES, notFoundAsNull, PLAN_COLUMNS, stripeClient } from '../_shared/stripe.ts'

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'authorization, x-client-info, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'}})

// Prometido na landing e no cadastro; vale só para a primeira assinatura do usuário.
const TRIAL_DAYS=7

Deno.serve(async req=>{
  if(req.method==='OPTIONS') return json({},200)
  if(req.method!=='POST') return json({message:'Método não permitido.'},405)
  const stripeKey=Deno.env.get('STRIPE_SECRET_KEY'), url=Deno.env.get('SUPABASE_URL'), anon=Deno.env.get('SUPABASE_ANON_KEY'), service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const appUrl=(Deno.env.get('APP_URL')||'https://mercadodocompositor.com.br').replace(/\/$/,'')
  if(!stripeKey||!url||!anon||!service) return json({message:'Stripe não configurado.'},500)
  const auth=req.headers.get('authorization')||''
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}})
  const {data:{user}}=await userClient.auth.getUser()
  if(!user) return json({message:'Sessão inválida.'},401)
  const admin=createClient(url,service)
  const stripe=stripeClient(stripeKey)

  try{
    const {planName,paymentMethod,replacePendingBoleto}=await req.json().catch(()=>({}))
    const useBoleto=paymentMethod==='boleto'
    const {data:plan}=await admin.from('subscription_plans').select(PLAN_COLUMNS).eq('name',planName).maybeSingle()
    if(!plan?.is_active) return json({message:'Plano indisponível.'},400)
    const {data:sub,error:subError}=await admin.from('subscriptions').select('stripe_customer_id,stripe_subscription_id,trial_started_at').eq('user_id',user.id).maybeSingle()
    if(subError) throw subError
    if(!sub) return json({message:'Cadastro de assinatura não encontrado. Fale com o suporte.'},409)

    // O cliente Stripe é criado antes do checkout para que sessões e assinaturas
    // fiquem sempre ligadas a ele; sem isso não há como achar checkouts abertos.
    let customerId:string|null=sub.stripe_customer_id
    if(customerId){
      // Cliente criado no outro modo do Stripe (teste x produção) ou apagado no painel:
      // sem isto toda chamada seguinte falhava com "No such customer" e a conta nunca mais assinava.
      const existing=await stripe(`customers/${encodeURIComponent(customerId)}`).catch(notFoundAsNull)
      if(!existing||existing.deleted){
        const reset:Record<string,unknown>={stripe_customer_id:null,stripe_subscription_id:null,stripe_subscription_status:null,stripe_cancel_at:null,updated_at:new Date().toISOString()}
        // A assinatura desse cliente também não existe mais neste modo.
        if(sub.stripe_subscription_id)reset.status='pending'
        const {error:resetError}=await admin.from('subscriptions').update(reset).eq('user_id',user.id).eq('stripe_customer_id',customerId)
        if(resetError) throw resetError
        customerId=null
      }
    }
    if(!customerId){
      const {data:profile,error:profileError}=await admin.from('profiles').select('stage_name,name,username').eq('user_id',user.id).maybeSingle()
      if(profileError) throw profileError
      const customerName=profile?.stage_name?.trim()||profile?.name?.trim()||profile?.username||''
      const created=await stripe('customers','POST',{
        ...(user.email?{email:user.email}:{}),
        ...(customerName?{name:customerName}:{}),
        'metadata[user_id]':user.id,
        ...(profile?.username?{'metadata[username]':profile.username}:{}),
      })
      // Só grava se ainda estiver vazio: duas requisições simultâneas não podem deixar dois clientes para o mesmo usuário.
      const {data:saved,error}=await admin.from('subscriptions').update({stripe_customer_id:created.id}).eq('user_id',user.id).is('stripe_customer_id',null).select('stripe_customer_id').maybeSingle()
      if(error) throw error
      if(saved) customerId=created.id
      else {
        await stripe(`customers/${created.id}`,'DELETE').catch(()=>{})
        const {data:current,error:currentError}=await admin.from('subscriptions').select('stripe_customer_id').eq('user_id',user.id).maybeSingle()
        if(currentError) throw currentError
        customerId=current?.stripe_customer_id||null
        if(!customerId) throw new Error('customer_not_saved')
      }
    }

    const customer=encodeURIComponent(customerId!)
    const {data:subscriptions}=await stripe(`subscriptions?customer=${customer}&status=all&limit=100&expand[]=data.latest_invoice`) as {data:any[]}
    // Boleto da primeira mensalidade ainda não pago: a assinatura já existe no
    // Stripe, mas só é substituída se o usuário confirmar. Ele pode ter pago e
    // o banco ainda não ter compensado; cancelar nesse caso exigiria estorno manual.
    const pendingBoletos=subscriptions.filter(isAwaitingFirstBoleto)
    if(pendingBoletos.length>0&&!replacePendingBoleto) return json({message:'Você tem um boleto aguardando pagamento. Pague o boleto pelo histórico da aba Assinatura ou confirme a troca da forma de pagamento.',code:'pending_boleto'},409)
    for(const item of pendingBoletos){
      await stripe(`invoices/${encodeURIComponent(item.latest_invoice.id)}/void`,'POST').catch((error:Error)=>console.warn('[stripe-checkout] fatura do boleto não anulada',item.latest_invoice.id,error.message))
      await stripe(`subscriptions/${encodeURIComponent(item.id)}`,'DELETE')
    }
    const others=subscriptions.filter(item=>!isAwaitingFirstBoleto(item))
    if(others.some(item=>LIVE_STATUSES.includes(item.status))) return json({message:'Você já possui uma assinatura. Use “Gerenciar cobrança” na aba Assinatura.'},409)
    // Tentativas abandonadas (ex.: 3DS não concluído) ainda poderiam ser pagas depois e virar uma segunda assinatura.
    for(const item of others.filter(item=>item.status==='incomplete')) await stripe(`subscriptions/${item.id}`,'DELETE')
    // Um checkout aberto em outra aba geraria uma segunda assinatura paga; só o mais recente pode ser concluído.
    const {data:openSessions}=await stripe(`checkout/sessions?customer=${customer}&status=open&limit=100`) as {data:{id:string}[]}
    for(const session of openSessions) await stripe(`checkout/sessions/${session.id}/expire`,'POST')

    const priceId=await ensurePlanPrice(admin,stripe,plan)
    const trialEligible=subscriptions.length===0&&!sub.trial_started_at

    if(useBoleto){
      // Boleto recorrente: assinatura com fatura enviada por e-mail. Todo mês o
      // Stripe gera a fatura e o cliente paga o boleto na página da fatura,
      // onde informa CPF/CNPJ. A chave de idempotência evita duas assinaturas
      // num clique duplo; a contagem muda depois de uma substituição e o
      // minuto impede que um erro guardado pelo Stripe (ex.: boleto ainda não
      // ativado no painel) se repita por 24 h em novas tentativas.
      const params:Record<string,string>={
        customer:customerId!,'items[0][price]':priceId,'items[0][quantity]':'1',
        collection_method:'send_invoice',days_until_due:String(BOLETO_DAYS_UNTIL_DUE),
        'payment_settings[payment_method_types][0]':'boleto',
        'metadata[user_id]':user.id,'metadata[plan_name]':plan.name,'metadata[payment_method]':'boleto',
        'expand[0]':'latest_invoice',
      }
      if(trialEligible) params.trial_period_days=String(TRIAL_DAYS)
      const created=await stripe('subscriptions','POST',params,`boleto-subscription:${user.id}:${priceId}:${subscriptions.length}:${Math.floor(Date.now()/60000)}`)
      // No teste grátis não há boleto agora: o primeiro chega por e-mail no fim do teste.
      if(created.status==='trialing') return json({url:`${appUrl}/dashboard/assinatura?stripe=success`})
      let invoice=created.latest_invoice
      if(invoice?.status==='draft') invoice=await stripe(`invoices/${encodeURIComponent(invoice.id)}/finalize`,'POST')
      if(!invoice?.hosted_invoice_url) throw new Error('boleto_invoice_without_url')
      return json({url:invoice.hosted_invoice_url})
    }

    const params:Record<string,string>={
      mode:'subscription','line_items[0][quantity]':'1','line_items[0][price]':priceId,
      customer:customerId!,client_reference_id:user.id,'metadata[user_id]':user.id,'metadata[plan_name]':plan.name,
      'subscription_data[metadata][user_id]':user.id,'subscription_data[metadata][plan_name]':plan.name,
      'payment_method_types[0]':'card',
      success_url:`${appUrl}/dashboard/assinatura?stripe=success`,cancel_url:`${appUrl}/dashboard/assinatura?stripe=cancelled`,locale:'pt-BR'
    }
    if(trialEligible) params['subscription_data[trial_period_days]']=String(TRIAL_DAYS)
    const session=await stripe('checkout/sessions','POST',params)
    return json({url:session.url})
  }catch(error){
    console.error('[stripe-checkout]',error)
    return json({message:'Não foi possível iniciar o pagamento.'},502)
  }
})
