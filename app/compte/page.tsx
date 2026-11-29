import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, Lock, ShieldAlert } from "lucide-react";
import { PseudonymForm } from "@/components/account/pseudonym-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mon compte – Mayotte 976" };

export default async function AccountPage() {
  if (!isSupabaseConfigured()) redirect("/auth/connexion");
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(`Impossible de vérifier la session : ${userError.message}`);
  if (!user) redirect("/auth/connexion?next=%2Fcompte");

  const [{ data: profile, error: profileError }, { data: identity, error: identityError }] = await Promise.all([
    supabase.from("profiles").select("public_pseudonym, created_at").eq("id", user.id).maybeSingle(),
    supabase.from("profile_identity").select("first_name, last_name").eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileError) throw new Error(`Impossible de charger le profil : ${profileError.message}`);
  if (identityError) throw new Error(`Impossible de charger l’identité privée : ${identityError.message}`);

  const emailVerified = Boolean(user.email_confirmed_at);
  const memberSince = profile?.created_at
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(profile.created_at))
    : null;

  return (
    <main className="shell">
      <header className="top">
        <Link href="/" className="brand-mark" aria-label="Retour à l’accueil">976</Link>
        <div>
          <p className="eyebrow">MON COMPTE</p>
          <h1>{profile?.public_pseudonym ?? "Membre"}</h1>
        </div>
      </header>

      <section className="account-grid">
        <article className="panel">
          <div className="section-heading">
            <h2>Profil public</h2>
            <span className="tag">Visible par tous</span>
          </div>
          <p className="muted small">Seul ce pseudonyme apparaît sur vos signalements.</p>
          {profile ? (
            <PseudonymForm initialPseudonym={profile.public_pseudonym} />
          ) : (
            <p className="form-error" role="alert">Votre profil n’a pas encore été créé. Vérifiez que la migration Supabase a été appliquée.</p>
          )}
          {memberSince && <p className="muted small">Membre depuis le {memberSince}</p>}
        </article>

        <article className="panel">
          <div className="section-heading">
            <h2>Identité privée</h2>
            <span className="tag tag-private"><Lock size={12} aria-hidden="true" /> Privée</span>
          </div>
          <dl className="details">
            <div><dt>Prénom</dt><dd>{identity?.first_name ?? "–"}</dd></div>
            <div><dt>Nom</dt><dd>{identity?.last_name ?? "–"}</dd></div>
            <div><dt>E-mail</dt><dd>{user.email ?? "–"}</dd></div>
          </dl>
          <p className={emailVerified ? "status status-ok" : "status status-warn"}>
            {emailVerified ? <BadgeCheck size={18} aria-hidden="true" /> : <ShieldAlert size={18} aria-hidden="true" />}
            {emailVerified ? "Adresse e-mail vérifiée" : "Adresse e-mail non vérifiée"}
          </p>
        </article>
      </section>

      <section className="panel">
        <h2>Vos données</h2>
        <p className="muted small">
          Votre nom, prénom et adresse e-mail sont privés. Consultez la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
        <SignOutButton />
      </section>
    </main>
  );
}
