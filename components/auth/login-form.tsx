"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

function getLoginError(error: { code?: string; status?: number }): string {
  if (error.code === "email_not_confirmed") return "Confirmez votre adresse e-mail avec le lien reçu avant de vous connecter.";
  if (error.code === "over_request_rate_limit" || error.status === 429) return "Trop de tentatives. Patientez avant de réessayer.";
  if (error.code === "invalid_credentials") return "Adresse e-mail ou mot de passe incorrect.";
  return "Impossible de se connecter. Vérifiez vos identifiants et réessayez.";
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next") ?? "/compte";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/compte";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setErrorMessage(getLoginError(error));
        setIsSubmitting(false);
        return;
      }
      window.location.assign(next);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Impossible de se connecter.");
      setIsSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="login-email">Adresse e-mail</label>
        <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="login-password">Mot de passe</label>
        <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      <button className="primary-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Connexion…" : "Se connecter"}
      </button>
      <p className="form-footer">Pas encore de compte ? <Link href="/auth/inscription">Créer un compte</Link></p>
    </form>
  );
}
