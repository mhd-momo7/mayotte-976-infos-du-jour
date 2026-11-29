"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isValidPseudonym, PSEUDONYM_HINT } from "@/lib/pseudonym";

function getSignUpError(error: { code?: string; status?: number }): string {
  if (error.code === "weak_password") return "Choisissez un mot de passe plus robuste.";
  if (error.code === "email_address_invalid") return "Saisissez une adresse e-mail valide.";
  if (error.code === "email_address_not_authorized") {
    return "Supabase n’autorise pas encore l’envoi à cette adresse. Vérifiez la configuration e-mail du projet.";
  }
  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  }
  if (error.code === "23505" || error.code === "user_already_exists") {
    return "Cette adresse ou ce pseudonyme est déjà utilisé.";
  }
  return "Impossible de créer le compte. Vérifiez les informations et réessayez.";
}

export function SignUpForm() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [pseudonym, setPseudonym] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const cleanPseudonym = pseudonym.trim();
    if (!isValidPseudonym(cleanPseudonym)) {
      setErrorMessage(`Pseudonyme invalide. ${PSEUDONYM_HINT}`);
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!consent) {
      setErrorMessage("Veuillez accepter la politique de confidentialité.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data: available, error: availabilityError } = await supabase.rpc(
        "is_pseudonym_available",
        { candidate: cleanPseudonym },
      );
      if (availabilityError) {
        throw new Error("Impossible de vérifier le pseudonyme. Réessayez dans un instant.");
      }
      if (!available) {
        throw new Error("Ce pseudonyme est déjà utilisé. Choisissez-en un autre.");
      }

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/compte`,
          data: {
            public_pseudonym: cleanPseudonym,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            privacy_consent: "true",
            privacy_consent_at: new Date().toISOString(),
          },
        },
      });
      if (error) {
        setErrorMessage(getSignUpError(error));
        setIsSubmitting(false);
        return;
      }

      window.location.assign("/auth/inscription-reussie");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Impossible de créer le compte.");
      setIsSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <fieldset className="fieldset">
        <legend>Identité privée</legend>
        <p className="muted small">Votre nom et prénom ne seront pas visibles sur les signalements.</p>
        <div className="field-row">
          <div className="field">
            <label htmlFor="signup-first-name">Prénom</label>
            <input id="signup-first-name" autoComplete="given-name" maxLength={80} required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="signup-last-name">Nom</label>
            <input id="signup-last-name" autoComplete="family-name" maxLength={80} required value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </div>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="signup-pseudonym">Pseudonyme public</label>
        <input
          id="signup-pseudonym"
          autoComplete="nickname"
          minLength={3}
          maxLength={20}
          required
          aria-describedby="signup-pseudonym-hint"
          value={pseudonym}
          onChange={(event) => setPseudonym(event.target.value)}
        />
        <p id="signup-pseudonym-hint" className="muted small">{PSEUDONYM_HINT}</p>
      </div>

      <div className="field">
        <label htmlFor="signup-email">Adresse e-mail</label>
        <input id="signup-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="signup-password">Mot de passe</label>
          <input id="signup-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="signup-confirm-password">Confirmation</label>
          <input id="signup-confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </div>
      </div>

      <label className="checkbox">
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>J’accepte la <Link href="/confidentialite">politique de confidentialité</Link> et le traitement de mes données pour la gestion de mon compte.</span>
      </label>

      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      <button className="primary-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Création du compte…" : "Créer mon compte"}
      </button>
      <p className="form-footer">Déjà inscrit ? <Link href="/auth/connexion">Se connecter</Link></p>
    </form>
  );
}
