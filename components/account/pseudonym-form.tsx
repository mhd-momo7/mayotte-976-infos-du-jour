"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isValidPseudonym, PSEUDONYM_HINT } from "@/lib/pseudonym";

export function PseudonymForm({ initialPseudonym }: { initialPseudonym: string }) {
  const router = useRouter();
  const [pseudonym, setPseudonym] = useState(initialPseudonym);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = pseudonym.trim();
    setMessage(null);
    if (!isValidPseudonym(value)) {
      setMessage({ type: "error", text: `Pseudonyme invalide. ${PSEUDONYM_HINT}` });
      return;
    }
    if (value === initialPseudonym) return;

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data: available, error: availabilityError } = await supabase.rpc("is_pseudonym_available", {
        candidate: value,
      });
      if (availabilityError) {
        setMessage({ type: "error", text: "Impossible de vérifier le pseudonyme. Réessayez." });
        setIsSubmitting(false);
        return;
      }
      if (!available) {
        setMessage({ type: "error", text: "Ce pseudonyme est déjà utilisé." });
        setIsSubmitting(false);
        return;
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        setMessage({ type: "error", text: "Votre session a expiré. Reconnectez-vous." });
        setIsSubmitting(false);
        return;
      }

      const { error } = await supabase.from("profiles").update({ public_pseudonym: value }).eq("id", user.id);
      if (error) {
        setMessage({
          type: "error",
          text: error.code === "23505" ? "Ce pseudonyme est déjà utilisé." : "Impossible d’enregistrer le pseudonyme.",
        });
        setIsSubmitting(false);
        return;
      }

      setMessage({ type: "success", text: "Pseudonyme mis à jour." });
      setIsSubmitting(false);
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Impossible d’enregistrer le pseudonyme. Vérifiez votre connexion." });
      setIsSubmitting(false);
    }
  }

  return (
    <form className="inline-form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="account-pseudonym">Pseudonyme public</label>
        <input id="account-pseudonym" required minLength={3} maxLength={20} value={pseudonym} onChange={(event) => setPseudonym(event.target.value)} />
      </div>
      <button className="primary-button" type="submit" disabled={isSubmitting || pseudonym.trim() === initialPseudonym}>
        {isSubmitting ? "Enregistrement…" : "Enregistrer"}
      </button>
      {message && <p className={message.type === "error" ? "form-error" : "form-success"} role="status">{message.text}</p>}
    </form>
  );
}
