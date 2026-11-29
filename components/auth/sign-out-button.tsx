"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSignOut() {
    setError(null);
    setIsSubmitting(true);
    try {
      const { error: signOutError } = await createClient().auth.signOut();
      if (signOutError) throw signOutError;
      router.replace("/");
      router.refresh();
    } catch {
      setError("La déconnexion a échoué. Réessayez.");
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button type="button" className="secondary-button" onClick={handleSignOut} disabled={isSubmitting}>
        <LogOut size={17} aria-hidden="true" /> {isSubmitting ? "Déconnexion…" : "Se déconnecter"}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  );
}
