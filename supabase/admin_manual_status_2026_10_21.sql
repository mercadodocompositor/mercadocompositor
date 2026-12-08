-- Execute após admin_composer_status_safety_2026_10_01.sql.
-- O admin pode alterar manualmente o status da assinatura (ex.: pagamento por
-- Pix ou cortesia) sem depender do status no Stripe. Cada alteração continua
-- atômica e registrada no log de auditoria.

create or replace function public.admin_set_composer_subscription_status(
  p_user_ids uuid[], p_status text
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  target public.subscriptions%rowtype;
  expected_count integer;
  found_count integer := 0;
  changed_count integer := 0;
begin
  if not public.can_manage_composer_subscriptions() then
    raise exception using errcode = '42501', message = 'Acesso restrito à gestão de assinaturas.';
  end if;
  if p_status is null or p_status not in ('active', 'pending', 'suspended', 'cancelled') then
    raise exception using errcode = '23514', message = 'Status inválido.';
  end if;
  expected_count := cardinality(p_user_ids);
  if expected_count is null or expected_count < 1 or expected_count > 50
     or exists (select 1 from unnest(p_user_ids) as selected(id) where id is null)
     or expected_count <> (select count(distinct id) from unnest(p_user_ids) as selected(id)) then
    raise exception using errcode = '23514', message = 'Selecione entre 1 e 50 contas distintas.';
  end if;

  for target in
    select * from public.subscriptions
    where user_id = any(p_user_ids)
    order by user_id for update
  loop
    found_count := found_count + 1;
    if not exists (select 1 from auth.users where id = target.user_id)
       or exists (
      select 1 from public.profiles p
      where p.user_id = target.user_id
        and p.username::text like 'usuario-removido-%'
    ) or exists (
      select 1 from auth.users u
      where u.id = target.user_id
        and u.email like 'removido-%@invalido.local'
    ) then
      raise exception using errcode = '23514', message = 'Uma conta removida não pode ter a assinatura alterada.';
    end if;
    if target.status is distinct from p_status then
      update public.subscriptions
      set status = p_status, updated_at = clock_timestamp()
      where user_id = target.user_id;
      perform public.write_system_audit_log(
        gen_random_uuid()::text, 'financial', 'Status de assinatura alterado manualmente',
        format('Compositor %s: %s → %s (Stripe: %s).', target.user_id, target.status, p_status,
          coalesce(target.stripe_subscription_status, 'sem assinatura')),
        'warning'
      );
      changed_count := changed_count + 1;
    end if;
  end loop;
  if found_count <> expected_count then
    raise exception using errcode = 'P0002', message = 'Uma ou mais assinaturas não foram encontradas.';
  end if;
  return changed_count;
end $$;

revoke execute on function public.admin_set_composer_subscription_status(uuid[], text) from public, anon;
grant execute on function public.admin_set_composer_subscription_status(uuid[], text) to authenticated;
