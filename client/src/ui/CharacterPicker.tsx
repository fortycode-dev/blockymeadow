import { useState, useCallback } from "react";
import { COLORS, STYLES, type Avatar } from "../../../shared/types";
import { act, enterRoom, store } from "../network/store";
import { Modal } from "./Modal";
import { AvatarView, Icon } from "./Icons";

export function CharacterPicker({
  mode,
  onClose,
}: {
  mode: "create" | "join" | "edit";
  onClose: () => void;
}) {
  const current = store.get(),
    me = current.room?.players.find(
      (p) => p.id === current.credentials?.playerId,
    );
  const [name, setName] = useState(
    me?.name ?? localStorage.getItem("meadow-name") ?? "",
  );
  const [avatar, setAvatar] = useState<Avatar>(
    me?.avatar ?? { styleId: 0, colorHex: COLORS[0] },
  );
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const stableClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    localStorage.setItem("meadow-name", name.trim());
    if (mode === "edit") {
      const result = await act("player:update", {
        playerName: name,
        avatarConfig: avatar,
      });
      if (result) onClose();
    } else if (await enterRoom(mode, name, avatar, code)) onClose();
    setBusy(false);
  }
  return (
    <Modal
      title="Pilih karakter petualangmu"
      onClose={stableClose}
      className="character-modal"
    >
      <div className="eyebrow">PETUALANGAN DIMULAI DARI KAMU</div>
      <h2>Halo, petualang!</h2>
      <p className="muted">Pilih gayamu. Ajak rasa ingin tahumu.</p>
      <form onSubmit={submit}>
        <div className="character-intro">
          <div className="avatar-preview">
            <AvatarView avatar={avatar} size={110} />
            <span className="avatar-shadow" />
          </div>
          <label className="name-field">
            Nama panggilan
            <input
              autoComplete="nickname"
              maxLength={16}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Siapa namamu?"
              aria-label="Nama panggilan"
            />
            <small>Gunakan nama panggilan, ya.</small>
          </label>
        </div>
        <label className="field-label">Pilih karakter</label>
        <div className="style-grid">
          {STYLES.map((style, i) => (
            <button
              key={style}
              type="button"
              className={`style-choice ${avatar.styleId === i ? "selected" : ""}`}
              onClick={() => setAvatar({ ...avatar, styleId: i })}
              aria-pressed={avatar.styleId === i}
            >
              <AvatarView avatar={{ ...avatar, styleId: i }} size={52} />
              <span>{style}</span>
            </button>
          ))}
        </div>
        <label className="field-label">Warna favoritmu</label>
        <div className="color-options">
          {COLORS.map((color, i) => (
            <button
              key={color}
              type="button"
              className={`color-choice ${avatar.colorHex === color ? "selected" : ""}`}
              style={{ background: color }}
              onClick={() => setAvatar({ ...avatar, colorHex: color })}
              aria-label={
                [
                  "Merah",
                  "Biru",
                  "Hijau",
                  "Kuning",
                  "Ungu",
                  "Pink",
                  "Oranye",
                  "Sian",
                ][i]
              }
              aria-pressed={avatar.colorHex === color}
            >
              {avatar.colorHex === color && <Icon name="check" size={20} />}
            </button>
          ))}
        </div>
        {mode === "join" && (
          <label className="code-field">
            Kode ruangan teman
            <input
              inputMode="numeric"
              pattern="[0-9]{7}"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              required
              placeholder="0 0 0 0 0 0 0"
              aria-label="Kode ruangan 7 angka"
            />
            <small>
              Minta 7 angka dari teman atau orang tua. Bisa bergabung saat
              permainan berjalan jika ruangan belum penuh.
            </small>
          </label>
        )}
        {current.error && (
          <p className="form-error" role="alert">
            {current.error}
          </p>
        )}
        <button
          className="button primary full"
          disabled={busy || !current.connected}
          type="submit"
        >
          {busy
            ? "Sebentar, ya…"
            : mode === "edit"
              ? "Simpan karakter"
              : mode === "join"
                ? "Gabung petualangan"
                : "Buat ruangan"}
          <Icon name="arrow" />
        </button>
      </form>
    </Modal>
  );
}
