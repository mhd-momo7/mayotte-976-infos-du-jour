import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité – Mayotte 976",
  description: "Informations sur les données personnelles utilisées par Mayotte 976.",
};

export default function PrivacyPage() {
  return (
    <main className="shell prose">
      <Link href="/" className="secondary-link">← Retour à l’accueil</Link>
      <h1>Politique de confidentialité</h1>
      <p className="muted small">Document provisoire à faire valider par le responsable du service avant production.</p>
      <h2>Données du compte</h2>
      <p>L’adresse e-mail sert à l’authentification et à la confirmation du compte. Le prénom et le nom sont privés. Seul le pseudonyme est destiné à être public.</p>
      <h2>Signalements et médias</h2>
      <p>La carte est consultable sans compte. L’enregistrement d’un signalement exige une session authentifiée. Les signalements ne sont pas publiés automatiquement. Les médias éventuellement déposés sont conservés dans un espace privé.</p>
      <h2>Vos droits</h2>
      <p>Pour demander l’accès, la rectification ou la suppression de vos données, contactez le responsable du service. Les durées de conservation et coordonnées doivent être précisées avant la mise en production.</p>
    </main>
  );
}
