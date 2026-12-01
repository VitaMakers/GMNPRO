import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { recordRecurringCommission } from "@/lib/affiliate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "config" }, { status: 400 });

  const body = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, secret);
  } catch {
    return NextResponse.json({ error: "assinatura_invalida" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Idempotência: cada event.id é processado uma vez (a Stripe reentrega eventos).
  try {
    const { error: dup } = await admin
      .from("processed_webhook_events")
      .insert({ event_id: event.id, type: event.type });
    if (dup) {
      if ((dup as { code?: string }).code === "23505")
        return NextResponse.json({ received: true, duplicate: true });
      // Outro erro (ex.: tabela ainda não migrada): segue processando (best-effort).
    }
  } catch { /* best-effort: não bloqueia o webhook */ }

  const ts = () => new Date().toISOString();
  const periodEnd = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

  async function updateByCustomer(customerId: string, fields: Record<string, unknown>) {
    const { data } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    if (data?.user_id) {
      await admin.from("subscriptions").update({ ...fields, updated_at: ts() }).eq("user_id", data.user_id);
    }
  }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as Stripe.Checkout.Session;
      // Compra de usuário extra: incrementa os assentos do dono.
      if (s.metadata?.kind === "extra_seat") {
        const ownerId = s.metadata?.owner_id as string | undefined;
        if (ownerId) {
          const { data: cur } = await admin.from("subscriptions").select("extra_seats").eq("user_id", ownerId).maybeSingle();
          await admin.from("subscriptions").update({ extra_seats: ((cur as { extra_seats?: number } | null)?.extra_seats ?? 0) + 1, updated_at: ts() }).eq("user_id", ownerId);
        }
        return NextResponse.json({ received: true });
      }
      const userId = s.client_reference_id || (s.metadata?.user_id as string | undefined);
      const customerId = typeof s.customer === "string" ? s.customer : s.customer?.id;
      const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
      let status = "active";
      let cpe: string | null = null;
      const plan = (s.metadata?.plan as string) ?? null;
      const tier = (s.metadata?.tier as string) || "essencial";
      if (subId) {
        const full = (await stripe.subscriptions.retrieve(subId)) as Stripe.Subscription & {
          current_period_end?: number;
        };
        status = full.status;
        cpe = periodEnd(full.current_period_end);
      }
      if (userId) {
        await admin.from("subscriptions").upsert(
          {
            user_id: userId,
            stripe_customer_id: customerId ?? null,
            stripe_subscription_id: subId ?? null,
            status,
            plan,
            current_period_end: cpe,
            updated_at: ts(),
          },
          { onConflict: "user_id" },
        );
        // tier à parte (best-effort; ignora se a coluna não existir).
        await admin.from("subscriptions").update({ tier }).eq("user_id", userId);
        // Comissão do afiliado NÃO entra aqui: a 1ª fatura real (e as seguintes)
        // chegam como invoice.payment_succeeded, onde a comissão recorrente é
        // registrada. A fatura de R$0 do início do teste é ignorada lá.
      }
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted" ||
      event.type === "customer.subscription.created"
    ) {
      const sub = event.data.object as Stripe.Subscription & { current_period_end?: number };
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      await updateByCustomer(customerId, {
        stripe_subscription_id: sub.id,
        status: sub.status,
        current_period_end: periodEnd(sub.current_period_end),
      });
    } else if (event.type === "invoice.payment_succeeded") {
      // Cada mensalidade paga gera 10% de comissão recorrente para o afiliado.
      // A fatura de R$0 do início do teste é ignorada (amount_paid = 0); o
      // registro é idempotente por invoice_id (não duplica em reenvios).
      const inv = event.data.object as Stripe.Invoice & { amount_paid?: number };
      const amount = typeof inv.amount_paid === "number" ? inv.amount_paid : 0;
      if (amount > 0 && inv.id) {
        const customerId = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
        if (customerId) {
          const { data } = await admin
            .from("subscriptions")
            .select("user_id")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();
          if (data?.user_id) {
            // Guarda o valor REAL pago (já com desconto) p/ o painel admin mostrar certo.
            await admin.from("subscriptions").update({ price_cents: amount, updated_at: ts() }).eq("user_id", data.user_id);
            await recordRecurringCommission(admin, data.user_id as string, amount, inv.id);
          }
        }
      }
    } else if (event.type === "invoice.payment_failed") {
      const inv = event.data.object as Stripe.Invoice;
      const customerId = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      if (customerId) await updateByCustomer(customerId, { status: "past_due" });
    }
  } catch {
    return NextResponse.json({ error: "handler" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
