import { GAME_MODES, type GameMode } from "../../../shared/types";
import { act, store } from "../network/store";

export function ModeSelector({
  mode,
  host,
}: {
  mode: GameMode;
  host: boolean;
}) {
  return (
    <fieldset className="mode-selector">
      <legend>
        PETA & CARA BERMAIN {!host && <span>· Dipilih tuan rumah</span>}
      </legend>
      <div className="mode-options">
        {(["meadow", "halloween", "homestead"] as const).map((key) => (
          <button
            type="button"
            key={key}
            className={`mode-option ${key} ${mode === key ? "selected" : ""}`}
            aria-pressed={mode === key}
            disabled={!host || store.get().pending}
            onClick={() => void act("room:settings", { mode: key })}
          >
            <span className="mode-illustration" aria-hidden="true">
              {key === "homestead" ? "⌂" : key === "meadow" ? "☀" : "☾"}
              <i>{key === "homestead" ? "✿" : key === "meadow" ? "✿" : "▦"}</i>
            </span>
            <span>
              <strong>{GAME_MODES[key].name}</strong>
              <small>
                {key === "homestead"
                  ? "RUMAH · KEBUN · HALAMAN"
                  : key === "meadow"
                    ? "KLASIK · PETI & KOLAM"
                    : "BENTENG · ZOMBIE RAMAH"}
              </small>
            </span>
            <span className="mode-radio" aria-hidden="true">
              {mode === key ? "✓" : ""}
            </span>
          </button>
        ))}
      </div>
      <p>{GAME_MODES[mode].description}</p>
    </fieldset>
  );
}
