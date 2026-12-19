// =============================================================
// KUIZO — Étape 8 : la fonction « kuizo-stripe » (Supabase > Edge Functions)
// Stripe la prévient quand un abonnement commence, change, n'est pas payé ou s'arrête.
// Secrets Supabase nécessaires : STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET.
// Réglage : « Verify JWT » désactivé (Stripe signe ses messages à la place).
// =============================================================
import { withSupabase } from "npm:@supabase/server@1";
import Stripe from "npm:stripe@17";

const STATUS: Record<string, string> = {
  active: "active", trialing: "active",
  past_due: "past_due", unpaid: "past_due",
  canceled: "canceled", incomplete_expired: "canceled",
};
// Retrouve la formule avec le prix si besoin (centimes)
const BY_AMOUNT: Record<number, [string, string]> = { 1900: ["essentiel", "mois"], 19000: ["essentiel", "an"], 3900: ["pro", "mois"], 39000: ["pro", "an"] };

export default {
  fetch: withSupabase({ auth: "none" }, async (req: Request, ctx) => {
    const key = Deno.env.get("STRIPE_SECRET_KEY"), whsec = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if (!key || !whsec) return new Response("pas configuré", { status: 503 });
    const stripe = new Stripe(key);
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") || "", whsec,
        undefined, Stripe.createSubtleCryptoProvider());
    } catch {
      return new Response("signature invalide", { status: 400 });
    }
    if (!event.type.startsWith("customer.subscription.")) return new Response("ignoré");

    const sub = event.data.object as Stripe.Subscription;
    const status = STATUS[sub.status];
    if (!status) return new Response("ignoré");
    const item = sub.items?.data?.[0];
    const byPrice = BY_AMOUNT[item?.price?.unit_amount ?? 0];
    const plan = sub.metadata?.plan || byPrice?.[0];
    const period = item?.price?.recurring?.interval === "year" ? "an" : sub.metadata?.period || byPrice?.[1] || "mois";
    let rid = sub.metadata?.restaurant_id;
    if (!rid) {
      const c = await stripe.customers.retrieve(String(sub.customer));
      rid = (c as Stripe.Customer).metadata?.restaurant_id;
    }
    if (!rid || !plan) return new Response("resto ou formule inconnus", { status: 200 });
    // deno-lint-ignore no-explicit-any
    const end = (item as any)?.current_period_end ?? (sub as any).current_period_end;
    const { error } = await ctx.supabaseAdmin.rpc("billing_update", {
      p_restaurant: rid, p_plan: plan, p_period: period, p_status: status,
      p_paid_until: end ? new Date(end * 1000).toISOString() : null,
      p_customer: String(sub.customer), p_subscription: sub.id,
    });
    if (error) { console.error(error); return new Response("erreur", { status: 500 }); }
    return new Response("ok");
  }),
};
