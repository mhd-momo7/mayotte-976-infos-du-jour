
"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  CarFront,
  ShieldAlert,
  CloudSun,
  Ship,
  MapPin,
  PlusCircle,
  Bell,
  UserRound,
} from "lucide-react";

import { ReportMediaPicker } from "@/components/report-media-picker";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { uploadReportMedia } from "@/lib/supabase/report-media";

type Coordinates = [number, number];

type LocalReport = {
  id: string;
  category: string;
  comment: string;
  position: Coordinates;
  mediaCount: number;
  storagePaths: string[];
};

const MayotteMap = dynamic(
  () => import("@/components/mayotte-map"),
  {
    ssr: false,
    loading: () => (
      <div className="map-placeholder">
        <MapPin size={30} />
        <strong>Chargement de la carte…</strong>
        <span>Grande-Terre · Petite-Terre</span>
      </div>
    ),
  }
);

const categories = [
  {
    label: "Trafic",
    detail: "Bouchons, accidents, routes bloquées",
    Icon: CarFront,
  },
  {
    label: "Sécurité",
    detail: "Dangers et incidents",
    Icon: ShieldAlert,
  },
  {
    label: "Météo",
    detail: "Pluie, vent et vigilances",
    Icon: CloudSun,
  },
  {
    label: "Barges",
    detail: "Départs et perturbations",
    Icon: Ship,
  },
];

export default function Home() {
  const [showReport, setShowReport] = useState(false);
  const [category, setCategory] = useState("Embouteillage");
  const [comment, setComment] = useState("");
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [reportDraft, setReportDraft] = useState<LocalReport | null>(null);
  const [localReports, setLocalReports] = useState<LocalReport[]>([]);

  const [selectedPosition, setSelectedPosition] =
    useState<Coordinates | null>(null);

  const [userPosition, setUserPosition] =
    useState<Coordinates | null>(null);

  // Permet de conserver le choix manuel de l'utilisateur.
  const hasManuallySelectedPosition = useRef(false);

  const [reportError, setReportError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [activeSection, setActiveSection] = useState("accueil");

  const [currentUser, setCurrentUser] = useState<{
    email: string;
    pseudonym: string | null;
    emailConfirmed: boolean;
  } | null>(null);

  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsAuthLoading(false);
      return;
    }

    const supabase = createClient();
    let isMounted = true;

    async function updateCurrentUser(user: User | null) {
      if (!user) {
        if (isMounted) {
          setCurrentUser(null);
        }
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("public_pseudonym")
        .eq("id", user.id)
        .maybeSingle();

      if (isMounted) {
        setCurrentUser({
          email: user.email ?? "",
          pseudonym: error
            ? null
            : profile?.public_pseudonym ?? null,
          emailConfirmed: Boolean(user.email_confirmed_at),
        });
      }
    }

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!isMounted) return;

        if (error) {
          setAuthError(error.message);
        }

        void updateCurrentUser(data.user);
        setIsAuthLoading(false);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;

        console.error("Erreur Supabase :", error);

        setAuthError(
          error instanceof Error ? error.message : String(error)
        );

        setIsAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void updateCurrentUser(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Réception de la position GPS par le composant de la carte.
  function handleUserPositionChange(position: Coordinates | null) {
    setUserPosition(position);

    // Si l'utilisateur n'a pas choisi manuellement un emplacement,
    // la position sélectionnée suit automatiquement le GPS.
    if (!hasManuallySelectedPosition.current && position) {
      setSelectedPosition(position);
    }
  }

  // Ouverture du formulaire avec la dernière position GPS connue.
  function openReportForm() {
    hasManuallySelectedPosition.current = false;

    if (userPosition) {
      setSelectedPosition(userPosition);
    }

    setShowReport(true);
    setReportDraft(null);
    setReportError(null);
  }

  function navigateTo(section: string) {
    setActiveSection(section);

    if (section === "signaler") {
      openReportForm();

      window.setTimeout(() => {
        const target = document.getElementById("report-form");

        if (target) {
          target.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }, 150);

      return;
    }

    if (section === "accueil") {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
      return;
    }

    const target = document.getElementById(section);

    if (target) {
      const position =
        target.getBoundingClientRect().top +
        window.scrollY -
        20;

      window.scrollTo({
        top: position,
        behavior: "smooth",
      });
    }
  }

  async function handleReportSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!currentUser || !currentUser.emailConfirmed) {
      setReportError(
        "Connectez-vous et confirmez votre adresse e-mail pour enregistrer un signalement."
      );
      return;
    }

    // Priorité à la position GPS la plus récente,
    // sauf si l'utilisateur a choisi un emplacement manuel.
    const reportPosition = hasManuallySelectedPosition.current
      ? selectedPosition
      : userPosition ?? selectedPosition;

    if (!reportPosition) {
      setReportError(
        "Position GPS indisponible. Autorisez la localisation ou choisissez un emplacement sur la carte."
      );
      return;
    }

    setIsSubmittingReport(true);
    setReportError(null);

    const reportId = crypto.randomUUID();
    let storagePaths: string[] = [];

    if (mediaFiles.length > 0 && isSupabaseConfigured()) {
      try {
        storagePaths = await uploadReportMedia(
          reportId,
          mediaFiles
        );
      } catch (error) {
        setReportError(
          error instanceof Error
            ? error.message
            : "Impossible d’envoyer les médias."
        );

        setIsSubmittingReport(false);
        return;
      }
    }

    const newReport: LocalReport = {
      id: reportId,
      category,
      comment: comment.trim(),
      position: reportPosition,
      mediaCount: mediaFiles.length,
      storagePaths,
    };

    setLocalReports((reports) => [...reports, newReport]);
    setReportDraft(newReport);
    setSelectedPosition(reportPosition);
    setReportError(null);
    setIsSubmittingReport(false);
  }

  return (
    <main className="shell" id="accueil">
      <header className="top">
        <div className="brand-mark">976</div>

        <div>
          <p className="eyebrow">MAYOTTE 976</p>
          <h1>INFOS DU JOUR</h1>
        </div>

        <button
          className="icon-button"
          aria-label="Voir les alertes"
          onClick={() => navigateTo("alertes")}
        >
          <Bell />
        </button>
      </header>

      <section className="welcome">
        <p className="eyebrow">BONJOUR, MAYOTTE</p>

        <h2>
          Toute l'information de l'île, au même endroit.
        </h2>

        <p>
          Consultez les informations locales et partagez les
          événements utiles à tous.
        </p>
      </section>

      <section className="map-card" id="carte">
        <div className="section-heading">
          <h3>Carte de Mayotte</h3>

          <span className="tag">
            {localReports.length} signalement
            {localReports.length === 1 ? "" : "s"}
          </span>
        </div>

        <div
          className="mayotte-map-frame"
          aria-label="Carte satellite interactive de Mayotte"
        >
          <MayotteMap
            reports={localReports}
            selectedPosition={selectedPosition}
            onSelectPosition={(position: Coordinates) => {
              // Un clic sur la carte correspond à un choix manuel.
              hasManuallySelectedPosition.current = true;
              setSelectedPosition(position);
              setReportError(null);
              setReportDraft(null);
            }}
            onUserPositionChange={handleUserPositionChange}
          />
        </div>

        <p className="muted small">
          Imagerie satellite · Zoom avec les boutons, la molette
          ou le pincement. Cliquez sur la carte pour choisir
          l’emplacement d’un signalement.
        </p>

        {userPosition && (
          <p className="muted small" role="status">
            GPS actif : {userPosition[0].toFixed(5)},{" "}
            {userPosition[1].toFixed(5)}.
          </p>
        )}

        {!userPosition && (
          <p className="muted small" role="status">
            En attente de la position GPS. Autorisez la localisation
            dans votre navigateur ou sur votre téléphone.
          </p>
        )}

        {selectedPosition && (
          <p className="muted small" role="status">
            Position du signalement :{" "}
            {selectedPosition[0].toFixed(5)},{" "}
            {selectedPosition[1].toFixed(5)}.
          </p>
        )}
      </section>

      <section>
        <div className="section-heading">
          <h3>Explorer</h3>
          <span className="muted small">4 rubriques</span>
        </div>

        <div className="category-grid">
          {categories.map(({ label, detail, Icon }) => (
            <article className="category" key={label}>
              <Icon size={25} />
              <h4>{label}</h4>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <button
        id="signaler"
        type="button"
        className="report-button"
        aria-expanded={showReport}
        aria-controls="report-form"
        onClick={() => {
          if (showReport) {
            setShowReport(false);
          } else {
            openReportForm();
          }
        }}
      >
        <PlusCircle /> Signaler un événement
      </button>

      {showReport && (
        <section
          className="report-panel"
          id="report-form"
          aria-labelledby="report-heading"
        >
          <h3 id="report-heading">Nouveau signalement</h3>

          <p className="muted small">
            {currentUser?.emailConfirmed
              ? "Vous êtes connecté. Ce formulaire crée un brouillon local; il ne publie rien automatiquement."
              : "La consultation reste libre. Connectez-vous pour enregistrer un signalement."}
          </p>

          <form onSubmit={handleReportSubmit}>
            <label htmlFor="report-category">
              Type d'événement
            </label>

            <select
              id="report-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setReportDraft(null);
              }}
            >
              {[
                "Embouteillage",
                "Accident",
                "Route bloquée",
                "Danger sur la route",
                "Travaux",
                "Perturbation de barge",
                "Météo",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>

            <label htmlFor="report-comment">
              Commentaire
            </label>

            <textarea
              id="report-comment"
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setReportDraft(null);
              }}
              placeholder="Décrivez brièvement la situation…"
            />

            <ReportMediaPicker
              files={mediaFiles}
              onChange={(files) => {
                setMediaFiles(files);
                setReportDraft(null);
              }}
              onError={setMediaError}
            />

            {mediaError && (
              <p className="form-error" role="alert">
                {mediaError}
              </p>
            )}

            <p className="muted small">
              {userPosition
                ? "Votre position GPS est utilisée automatiquement. Vous pouvez aussi choisir un autre emplacement sur la carte."
                : "Position GPS indisponible pour le moment. Autorisez la localisation ou choisissez un emplacement sur la carte."}
              {" "}Ne prenez jamais de photo ou vidéo en conduisant.
            </p>

            {reportError && (
              <p className="form-error" role="alert">
                {reportError}
              </p>
            )}

            {(!currentUser || !currentUser.emailConfirmed) &&
              !isAuthLoading && (
                <p className="small">
                  <Link href="/auth/connexion?next=%2F">
                    Se connecter
                  </Link>
                  {" · "}
                  <Link href="/auth/inscription">
                    Créer un compte
                  </Link>
                </p>
              )}

            {reportDraft && (
              <p className="muted small" role="status">
                Brouillon ajouté à la carte pour cette session.
                Catégorie : {reportDraft.category}.
                {reportDraft.comment && (
                  <> Commentaire : {reportDraft.comment}</>
                )}
                {reportDraft.mediaCount > 0 &&
                reportDraft.storagePaths.length > 0
                  ? ` ${reportDraft.storagePaths.length} média(s) envoyé(s) dans le stockage privé.`
                  : reportDraft.mediaCount > 0
                    ? " Les médias sont prévisualisés localement; configurez Supabase et une session authentifiée pour les envoyer."
                    : ""}
                {" "}Le signalement n’est pas publié.
              </p>
            )}

            <button
              type="submit"
              className="secondary-button"
              disabled={isSubmittingReport}
            >
              {isSubmittingReport
                ? "Enregistrement…"
                : "Enregistrer un brouillon local"}
            </button>{" "}

            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setShowReport(false);
                setReportDraft(null);
                setReportError(null);
              }}
            >
              Fermer le formulaire
            </button>
          </form>
        </section>
      )}

      <section
        className="map-card"
        id="alertes"
        aria-labelledby="alerts-heading"
      >
        <div className="section-heading">
          <h3 id="alerts-heading">Alertes</h3>
          <span className="tag">Aperçu</span>
        </div>

        <p className="muted small">
          Les alertes en temps réel seront disponibles lorsque
          les signalements et leur modération seront connectés.
        </p>
      </section>

      <section
        className="map-card"
        id="compte"
        aria-labelledby="account-heading"
      >
        <div className="section-heading">
          <h3 id="account-heading">Compte</h3>

          <span className="tag">
            {currentUser ? "Connecté" : "Visiteur"}
          </span>
        </div>

        {isAuthLoading ? (
          <p className="muted small">
            Vérification de la session…
          </p>
        ) : currentUser ? (
          <>
            <p className="muted small">
              {currentUser.pseudonym ?? currentUser.email}
              {" · "}
              {currentUser.email}
            </p>

            {!currentUser.emailConfirmed && (
              <p className="status status-warn">
                Confirmez votre adresse e-mail avant
                d’enregistrer un signalement.
              </p>
            )}

            <Link href="/compte" className="secondary-link">
              Gérer mon compte
            </Link>
          </>
        ) : (
          <>
            <p className="muted small">
              La consultation reste accessible sans compte.
              Connectez-vous pour enregistrer un signalement.
              {!isSupabaseConfigured() &&
                " Supabase doit être configuré pour activer les comptes."}
            </p>

            {authError && (
              <p className="form-error" role="alert">
                {authError}
              </p>
            )}

            <div className="auth-actions">
              <Link
                href="/auth/connexion"
                className="secondary-button"
              >
                Se connecter
              </Link>

              <Link
                href="/auth/inscription"
                className="primary-button"
              >
                Créer un compte
              </Link>
            </div>
          </>
        )}
      </section>

      <footer>
        <span>© Mayotte 976</span>
        <span>Français · Shimaoré · Kibushi</span>
      </footer>

      <nav
        className="bottom-nav"
        aria-label="Navigation principale"
      >
        <button
          type="button"
          aria-current={
            activeSection === "accueil" ? "page" : undefined
          }
          onClick={() => navigateTo("accueil")}
        >
          ⌂
          <small>Accueil</small>
        </button>

        <button
          type="button"
          aria-current={
            activeSection === "carte" ? "page" : undefined
          }
          onClick={() => navigateTo("carte")}
        >
          ⌖
          <small>Carte</small>
        </button>

        <button
          type="button"
          aria-current={
            activeSection === "signaler" ? "page" : undefined
          }
          onClick={() => navigateTo("signaler")}
        >
          ＋
          <small>Signaler</small>
        </button>

        <button
          type="button"
          aria-current={
            activeSection === "alertes" ? "page" : undefined
          }
          onClick={() => navigateTo("alertes")}
        >
          ♧
          <small>Alertes</small>
        </button>

        <button
          type="button"
          aria-current={
            activeSection === "compte" ? "page" : undefined
          }
          onClick={() => navigateTo("compte")}
        >
          <UserRound size={19} />
          <small>Compte</small>
        </button>
      </nav>
    </main>
  );
}
