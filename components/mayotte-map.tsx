
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";

type Coordinates = [number, number];

type ReportMarker = {
  id: string;
  category: string;
  comment: string;
  position: Coordinates;
  mediaCount?: number;
};

type MayotteMapProps = {
  reports: ReportMarker[];
  selectedPosition: Coordinates | null;
  onSelectPosition: (position: Coordinates) => void;
  onUserPositionChange: (position: Coordinates | null) => void;
};

const MAYOTTE_CENTER: Coordinates = [-12.82, 45.15];

const SATELLITE_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const LABEL_TILES =
  "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";

const TILE_ATTRIBUTION =
  '&copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community';

function MapClickHandler({
  onSelectPosition,
}: Pick<MayotteMapProps, "onSelectPosition">) {
  useMapEvents({
    click(event) {
      onSelectPosition([event.latlng.lat, event.latlng.lng]);
    },
  });

  return null;
}

function GpsControl({
  onSelectPosition,
  onUserPositionChange,
}: Pick<
  MayotteMapProps,
  "onSelectPosition" | "onUserPositionChange"
>) {
  const map = useMap();

  const [userPosition, setUserPosition] =
    useState<Coordinates | null>(null);

  const [accuracy, setAccuracy] = useState(0);
  const [message, setMessage] = useState("");
  const [isLocating, setIsLocating] = useState(false);

  const watchId = useRef<number | null>(null);
  const callbackRef = useRef(onUserPositionChange);
  const hasReceivedPosition = useRef(false);

  useEffect(() => {
    callbackRef.current = onUserPositionChange;
  }, [onUserPositionChange]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setMessage("GPS indisponible sur cet appareil.");
      return;
    }

    function stopTracking() {
      if (watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }

      setIsLocating(false);
    }

    function startTracking() {
      if (
        document.visibilityState !== "visible" ||
        watchId.current !== null
      ) {
        return;
      }

      setIsLocating(true);
      setMessage("");

      watchId.current = navigator.geolocation.watchPosition(
        (position) => {
          const coords: Coordinates = [
            position.coords.latitude,
            position.coords.longitude,
          ];

          setUserPosition(coords);
          setAccuracy(position.coords.accuracy);
          callbackRef.current(coords);
          setIsLocating(false);
          setMessage(
            `GPS actif · précision ±${Math.round(
              position.coords.accuracy
            )} m`
          );
        },
        (error) => {
          const messages: Record<number, string> = {
            1: "Autorisez la localisation dans les réglages du téléphone.",
            2: "Position GPS momentanément indisponible.",
            3: "Recherche GPS expirée. Nouvelle tentative possible.",
          };

          setMessage(
            messages[error.code] ?? "Erreur de géolocalisation."
          );

          setIsLocating(false);

          if (error.code === 1) {
            stopTracking();
            callbackRef.current(null);
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 5000,
        }
      );
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        startTracking();
      } else {
        stopTracking();
      }
    }

    startTracking();

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      stopTracking();

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, []);

  function goToMyPosition() {
    if (!userPosition) {
      setMessage("En attente de votre position GPS…");
      return;
    }

    map.flyTo(userPosition, 17, { duration: 1 });
    onSelectPosition(userPosition);
  }

  return (
    <>
      <div
        className="map-gps-control"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={goToMyPosition}
          disabled={!userPosition}
        >
          <span aria-hidden="true">⌖</span>
          {isLocating
            ? "Localisation…"
            : "Ma position"}
        </button>

        {message && (
          <span className="map-gps-message" role="status">
            {message}
          </span>
        )}
      </div>

      {userPosition && (
        <>
          <Circle
            center={userPosition}
            radius={accuracy}
            pathOptions={{
              color: "#1687ff",
              fillColor: "#1687ff",
              fillOpacity: 0.12,
              weight: 1,
            }}
          />

          <CircleMarker
            center={userPosition}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              weight: 3,
              fillColor: "#1687ff",
              fillOpacity: 1,
            }}
          >
            <Popup>
              <strong>Votre position actuelle</strong>
              <br />
              Précision : ±{Math.round(accuracy)} mètres
            </Popup>
          </CircleMarker>
        </>
      )}
    </>
  );
}

function reportColor(category: string) {
  if (
    category === "Accident" ||
    category === "Danger sur la route"
  ) return "#c0392b";

  if (
    category === "Embouteillage" ||
    category === "Route bloquée"
  ) return "#d98208";

  if (category === "Météo") return "#3478b8";

  return "#159f98";
}

export default function MayotteMap({
  reports,
  selectedPosition,
  onSelectPosition,
  onUserPositionChange,
}: MayotteMapProps) {
  return (
    <MapContainer
      center={MAYOTTE_CENTER}
      zoom={11}
      minZoom={3}
      maxZoom={19}
      scrollWheelZoom
      zoomControl={false}
      className="mayotte-leaflet-map"
    >
      <TileLayer
        url={SATELLITE_TILES}
        attribution={TILE_ATTRIBUTION}
        maxZoom={19}
      />

      <TileLayer
        url={LABEL_TILES}
        attribution={TILE_ATTRIBUTION}
        maxZoom={19}
        pane="overlayPane"
      />

      <ZoomControl position="topright" />

      <GpsControl
        onSelectPosition={onSelectPosition}
        onUserPositionChange={onUserPositionChange}
      />

      <MapClickHandler
        onSelectPosition={onSelectPosition}
      />

      {reports.map((report) => (
        <CircleMarker
          key={report.id}
          center={report.position}
          radius={9}
          pathOptions={{
            color: "#ffffff",
            weight: 2,
            fillColor: reportColor(report.category),
            fillOpacity: 0.95,
          }}
        >
          <Popup>
            <strong>{report.category}</strong>
            {report.comment && <p>{report.comment}</p>}
            {report.mediaCount ? (
              <p>{report.mediaCount} pièce(s) jointe(s)</p>
            ) : null}
            <small>Signalement local, non publié</small>
          </Popup>
        </CircleMarker>
      ))}

      {selectedPosition && (
        <CircleMarker
          center={selectedPosition}
          radius={8}
          pathOptions={{
            color: "#ffffff",
            weight: 2,
            fillColor: "#159f98",
            fillOpacity: 0.9,
          }}
        >
          <Popup>
            Emplacement sélectionné pour le signalement
          </Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}
