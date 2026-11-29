import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = { title: "Vérifiez votre e-mail – Mayotte 976" };

export default function SignUpSuccessPage() {
  return (
    <AuthCard
      eyebrow="DERNIÈRE ÉTAPE"
      title="Vérifiez votre adresse e-mail"
      description="Un lien de confirmation vient de vous être envoyé. Cliquez dessus pour activer votre compte."
    >
      <div className="notice">
        <MailCheck aria-hidden="true" />
        <p>Après confirmation, vous pourrez vous connecter et enregistrer des signalements. Vérifiez aussi vos courriers indésirables.</p>
      </div>
      <Link href="/auth/connexion" className="secondary-link">Aller à la connexion</Link>
    </AuthCard>
  );
}
