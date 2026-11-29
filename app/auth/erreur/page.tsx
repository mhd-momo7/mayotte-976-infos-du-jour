import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = { title: "Erreur d’authentification – Mayotte 976" };

export default function AuthErrorPage() {
  return (
    <AuthCard
      eyebrow="LIEN INVALIDE"
      title="Impossible de confirmer l’adresse"
      description="Le lien de confirmation est expiré ou invalide. Recommencez la connexion ou demandez un nouveau lien."
    >
      <Link href="/auth/connexion" className="secondary-link">Retour à la connexion</Link>
    </AuthCard>
  );
}
