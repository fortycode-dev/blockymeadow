import { useEffect, useState, useSyncExternalStore } from "react";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  viewSettings,
  ZOOM_STEP,
} from "../game/viewSettings";
import { store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { Icon } from "./Icons";

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type FullscreenRoot = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};
const fullscreenDocument = document as FullscreenDocument;
function fullscreenElement() {
  return (
    document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement
  );
}
async function exitNativeFullscreen() {
  if (document.exitFullscreen) await document.exitFullscreen();
  else await fullscreenDocument.webkitExitFullscreen?.();
}

export function CameraControls() {
  const zoom = useSyncExternalStore(viewSettings.subscribe, viewSettings.get);
  const [nativeFullscreen, setNativeFullscreen] =
    useState(!!fullscreenElement());
  const [expandedWindow, setExpandedWindow] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [, refreshAudio] = useState(0);
  const expanded = nativeFullscreen || expandedWindow;

  async function toggleFullscreen() {
    if (expanded) {
      if (fullscreenElement()) {
        try {
          await exitNativeFullscreen();
        } catch {
          setAnnouncement(
            "Gunakan tombol kembali perangkat untuk keluar dari layar penuh.",
          );
        }
      }
      setExpandedWindow(false);
      return;
    }
    const root = document.querySelector<FullscreenRoot>(".app");
    if (!root) return;
    try {
      if (root.requestFullscreen)
        await root.requestFullscreen({ navigationUI: "hide" });
      else if (root.webkitRequestFullscreen)
        await root.webkitRequestFullscreen();
      else throw new Error("Fullscreen unavailable");
      setNativeFullscreen(!!fullscreenElement());
      setAnnouncement("");
    } catch {
      setExpandedWindow(true);
      setAnnouncement(
        "Tampilan permainan diperluas. Browser ini belum mendukung layar penuh.",
      );
    }
  }

  useEffect(() => {
    const changed = () => setNativeFullscreen(!!fullscreenElement());
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("webkitfullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("webkitfullscreenchange", changed);
      const root = document.querySelector(".app");
      if (fullscreenElement() === root)
        void exitNativeFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("game-view-expanded", expanded);
    return () => {
      document.body.classList.remove("game-view-expanded");
    };
  }, [expanded]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      )
        return;
      const state = store.get();
      if (state.question || state.outcome || state.inputBlocked) return;
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFullscreen();
      }
      if (event.key === "Escape" && expandedWindow) {
        event.preventDefault();
        setExpandedWindow(false);
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [expanded, expandedWindow]);

  return (
    <div
      className="camera-controls"
      role="group"
      aria-label="Tampilan permainan"
    >
      <div className="camera-toolbar">
        <button
          className="view-button"
          aria-label="Perkecil tampilan"
          title="Perkecil tampilan"
          disabled={zoom <= MIN_ZOOM}
          onClick={() => viewSettings.adjust(-ZOOM_STEP)}
        >
          <Icon name="zoom-out" />
        </button>
        <output
          className="zoom-value"
          aria-live="polite"
          aria-label="Perbesaran tampilan"
        >
          {zoom}%
        </output>
        <button
          className="view-button"
          aria-label="Perbesar tampilan"
          title="Perbesar tampilan"
          disabled={zoom >= MAX_ZOOM}
          onClick={() => viewSettings.adjust(ZOOM_STEP)}
        >
          <Icon name="zoom-in" />
        </button>
        <span className="view-divider" aria-hidden="true" />
        <button
          className="view-button fullscreen-button"
          aria-label={expanded ? "Keluar layar penuh" : "Layar penuh"}
          title={expanded ? "Keluar layar penuh" : "Layar penuh"}
          aria-pressed={expanded}
          onClick={() => void toggleFullscreen()}
        >
          <Icon name={expanded ? "fullscreen-exit" : "fullscreen"} />
        </button>
      </div>
      {expanded && (
        <button
          className="expanded-audio"
          aria-label={
            audio.settings.muted
              ? "Nyalakan suara permainan"
              : "Matikan suara permainan"
          }
          onClick={() => {
            audio.toggle("muted");
            refreshAudio((v) => v + 1);
          }}
        >
          <Icon name={audio.settings.muted ? "mute" : "sound"} size={18} />
          <span>Suara</span>
        </button>
      )}
      <span className="sr-only" role="status">
        {announcement}
      </span>
    </div>
  );
}
