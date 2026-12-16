import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  CATEGORIES,
  durationsForMode,
  type RoomState,
} from "../../shared/types";
import { act, leaveRoom, openItem, socket, store } from "./network/store";
import { GameCanvas } from "./game/GameCanvas";
import { audio } from "./game/audio/AudioManager";
import { AvatarView, Icon, PixelLogo } from "./ui/Icons";
import { CharacterPicker } from "./ui/CharacterPicker";
import { Modal } from "./ui/Modal";
import { QuestionModal } from "./ui/QuestionModal";
import { HUD } from "./ui/HUD";
import { VictoryModal } from "./ui/VictoryModal";
import { AnswerOutcome } from "./ui/AnswerOutcome";
import { ModeSelector } from "./ui/ModeSelector";
import { NarrationButton } from "./ui/SpeechButton";

export default function App() {
  const state = useSyncExternalStore(store.subscribe, store.get);
  const [entry, setEntry] = useState<"create" | "join" | "edit" | null>(null),
    [help, setHelp] = useState(false),
    [soundSettings, setSoundSettings] = useState(false),
    [audioVersion, setAudioVersion] = useState(0),
    [exit, setExit] = useState(false),
    [topInfoHidden, setTopInfoHidden] = useState(() => {
      try {
        return localStorage.getItem("meadow-top-info-hidden") === "true";
      } catch {
        return false;
      }
    });
  const room = state.room,
    phase = room?.phase ?? "home",
    playing = phase !== "home" && phase !== "lobby";
  const closeEntry = useCallback(() => {
    setEntry(null);
    store.set({ error: "" });
  }, []);
  const closeHelp = useCallback(() => setHelp(false), []);
  const closeExit = useCallback(() => setExit(false), []);
  useEffect(() => {
    store.set({ inputBlocked: !!entry || help || exit || soundSettings });
    audio.stopSpeech();
  }, [entry, help, exit, soundSettings]);
  useEffect(() => audio.stopSpeech(), [phase]);
  useEffect(() => {
    audio.setTheme(playing ? (room?.mode ?? "meadow") : "lobby");
  }, [playing, room?.mode]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("button")) audio.sfx("click");
    };
    const join = () => audio.sfx("join");
    document.addEventListener("click", click);
    socket.on("player:joined", join);
    return () => {
      document.removeEventListener("click", click);
      socket.off("player:joined", join);
    };
  }, []);
  useEffect(() => {
    if (phase !== "countdown") return;
    audio.sfx("beep");
    const interval = setInterval(() => audio.sfx("beep"), 1000);
    return () => {
      clearInterval(interval);
      if (store.get().room?.phase === "playing") audio.sfx("start");
    };
  }, [phase]);
  useEffect(() => {
    if (!state.error) return;
    const timer = setTimeout(() => store.set({ error: "" }), 6500);
    return () => clearTimeout(timer);
  }, [state.error]);
  function toggleAudio(key: "muted" | "bgm" | "sfx") {
    audio.toggle(key);
    setAudioVersion(audioVersion + 1);
  }
  function toggleTopInfo() {
    const hidden = !topInfoHidden;
    setTopInfoHidden(hidden);
    setSoundSettings(false);
    try {
      localStorage.setItem("meadow-top-info-hidden", String(hidden));
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }
  return (
    <div
      className={`app phase-${phase} mode-${room?.mode ?? "meadow"} ${playing ? "has-top-info-toggle" : ""} ${playing && topInfoHidden ? "top-info-hidden" : ""}`}
    >
      {playing && (
        <button
          className="top-info-toggle"
          aria-label={
            topInfoHidden
              ? "Tampilkan informasi atas"
              : "Sembunyikan informasi atas"
          }
          title={
            topInfoHidden
              ? "Tampilkan informasi atas"
              : "Sembunyikan informasi atas"
          }
          aria-expanded={!topInfoHidden}
          onClick={toggleTopInfo}
        >
          <Icon name={topInfoHidden ? "panel-expand" : "panel-collapse"} />
          <span>{topInfoHidden ? "Info" : "Sembunyikan"}</span>
        </button>
      )}
      <header className="site-header">
        <button
          className="brand"
          onClick={() =>
            room
              ? setExit(true)
              : window.scrollTo({ top: 0, behavior: "smooth" })
          }
          aria-label="Blocky Meadow Quest — beranda"
        >
          <PixelLogo />
          <span>
            BLOCKY<span>MEADOW QUEST</span>
          </span>
        </button>
        <div className="header-center">LITTLE STEPS. BIG DISCOVERIES.</div>
        <div className="header-actions">
          {room && (
            <span className="header-room">
              RUANGAN <b>{room.roomCode}</b>
            </span>
          )}
          <button
            className="icon-button"
            aria-label={
              audio.settings.muted ? "Nyalakan suara" : "Matikan suara"
            }
            aria-pressed={audio.settings.muted}
            onClick={() => toggleAudio("muted")}
          >
            <Icon name={audio.settings.muted ? "mute" : "sound"} />
          </button>
          <button
            className="icon-button audio-settings-button"
            aria-label="Pengaturan musik dan efek suara"
            aria-expanded={soundSettings}
            onClick={() => setSoundSettings(!soundSettings)}
          >
            <Icon name="music" />
          </button>
          <button
            className="help-button"
            aria-label="Cara bermain"
            onClick={() => setHelp(true)}
          >
            <Icon name="help" />
            <span>Cara bermain</span>
          </button>
          {room && (
            <button
              className="icon-button"
              aria-label="Keluar ruangan"
              onClick={() => setExit(true)}
            >
              <Icon name="exit" />
            </button>
          )}
        </div>
        {soundSettings && (
          <div className="sound-menu">
            <strong>Suara petualangan</strong>
            <label>
              <span>Musik latar</span>
              <input
                type="checkbox"
                checked={audio.settings.bgm}
                onChange={() => toggleAudio("bgm")}
              />
            </label>
            <label>
              <span>Efek suara</span>
              <input
                type="checkbox"
                checked={audio.settings.sfx}
                onChange={() => toggleAudio("sfx")}
              />
            </label>
            <button
              className="text-button"
              onClick={() => setSoundSettings(false)}
            >
              Selesai
            </button>
          </div>
        )}
      </header>
      <main className={`stage ${playing ? "stage-play" : "stage-home"}`}>
        {!playing && (
          <section className={`intro ${room ? "intro-lobby" : ""}`}>
            {room ? (
              <Lobby
                room={room}
                playerId={state.credentials!.playerId}
                onEdit={() => setEntry("edit")}
              />
            ) : (
              <>
                <span className="welcome-label">
                  <span className="status-dot" /> DUNIA KECIL, RASA INGIN TAHU
                  BESAR
                </span>
                <h1>
                  Jelajah alam.
                  <br />
                  Temukan ilmu<span className="title-flower">✳</span>
                </h1>
                <p className="hero-description">
                  Di balik setiap peti, ada hal baru untuk dipelajari. Ajak
                  temanmu menjelajahi padang rumput penuh kejutan!
                </p>
                <div className="hero-buttons">
                  <button
                    className="button primary"
                    disabled={!state.connected}
                    onClick={() => {
                      store.set({ error: "" });
                      setEntry("create");
                    }}
                  >
                    <Icon name="plus" />
                    Buat ruangan
                    <Icon name="arrow" />
                  </button>
                  <button
                    className="button secondary"
                    disabled={!state.connected}
                    onClick={() => {
                      store.set({ error: "" });
                      setEntry("join");
                    }}
                  >
                    <Icon name="users" />
                    Gabung teman
                  </button>
                </div>
                <div className="hero-meta">
                  <span>
                    <Icon name="users" size={16} />
                    1–4 petualang
                  </span>
                  <i />
                  <span>Usia 3–8 tahun</span>
                  <i />
                  <span>Gratis menjelajah</span>
                </div>
                <NarrationButton
                  narration="welcome"
                  label="Dengarkan sambutan"
                />
                <div className="subjects">
                  <span className="section-caption">
                    SEDIKIT BERMAIN, BANYAK BELAJAR
                  </span>
                  <div>
                    {Object.values(CATEGORIES).map((c) => (
                      <span className="subject" key={c.label}>
                        <span
                          style={{ color: c.color, background: c.color + "1a" }}
                        >
                          {c.icon}
                        </span>
                        {c.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="parent-note">
                  <span>♡</span>
                  <p>
                    Dibuat untuk si kecil.
                    <br />
                    <strong>Lebih seru ditemani orang tua.</strong>
                  </p>
                </div>
              </>
            )}
          </section>
        )}
        <section className="world" aria-label="Dunia permainan">
          <GameCanvas
            night={room?.mode === "halloween"}
            homestead={room?.mode === "homestead"}
          />
          {!playing && (
            <>
              <div className="world-vignette" />
              <div className="world-top">
                <span>
                  <Icon name="leaf" size={16} />{" "}
                  {room?.mode === "homestead"
                    ? "DREAM HOUSE & GARDEN"
                    : room?.mode === "halloween"
                      ? "HALLOWEEN NIGHT"
                      : "THE BLOCKY MEADOW"}
                </span>
                <span className="world-live">
                  <span className="status-dot" />
                  Siap dijelajahi
                </span>
              </div>
              <div className="world-note">
                <div className="note-chest">
                  ▣<span>!</span>
                </div>
                <div>
                  <strong>
                    {room?.mode === "homestead"
                      ? "Rumah impian dimulai dari satu jawaban."
                      : room?.mode === "halloween"
                        ? "Satu jawaban, satu balok."
                        : "Ada apa di dalam peti?"}
                  </strong>
                  <p>
                    {room?.mode === "homestead"
                      ? "Rumah, kebun, dan halaman. Kita bangun bersama."
                      : room?.mode === "halloween"
                        ? "Bangun benteng bersama temanmu."
                        : "Matematika, English, dan kebaikan baru."}
                  </p>
                </div>
                <span className="note-sparkle">✧</span>
              </div>
              <div className="world-caption">
                <span>
                  {room?.mode === "homestead"
                    ? "03 — RUMAH & KEBUN IMPIAN"
                    : room?.mode === "halloween"
                      ? "02 — MALAM BENTENG"
                      : "01 — PADANG RUMPUT"}
                </span>
                <span>Selalu ada yang bisa ditemukan. ↗</span>
              </div>
            </>
          )}
          {playing && room && (
            <HUD room={room} playerId={state.credentials!.playerId} />
          )}
        </section>
      </main>
      {!playing && (
        <footer className="site-footer">
          <span>
            <span className="footer-flower">✳</span> Tumbuh bersama rasa ingin
            tahu.
          </span>
          <span>
            ORIGINAL PIXEL WORLD <i /> MADE FOR LITTLE EXPLORERS
          </span>
        </footer>
      )}
      {!state.connected && (
        <div className="connection-banner" role="status">
          <span className="status-dot" />
          Menyambungkan ke padang rumput…{" "}
          {room && "Tempatmu disimpan selama 30 detik."}
        </div>
      )}
      {state.error && !entry && (
        <div className="toast error-toast" role="alert">
          {state.error}
          <button
            className="icon-button"
            onClick={() => store.set({ error: "" })}
            aria-label="Tutup pesan"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {entry && <CharacterPicker mode={entry} onClose={closeEntry} />}
      {help && (
        <Modal title="Cara bermain" onClose={closeHelp} className="help-modal">
          <div className="eyebrow">PETUNJUK PETUALANG KECIL</div>
          <h2>Belajar sambil menjelajah.</h2>
          <NarrationButton
            narration="help-basics"
            label="Dengarkan cara bermain"
          />
          <ol className="help-steps">
            <li>
              <span>01</span>
              <div>
                <strong>Ajak temanmu</strong>
                <p>
                  Buat ruangan, lalu bagikan kode 7 angka. Bisa bermain sendiri
                  atau hingga 4 orang di Wi-Fi yang sama.
                </p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Temukan peti bercahaya</strong>
                <p>
                  Bergerak dengan WASD, tombol panah, atau joystick sentuh.
                  Dekati peti untuk melihat mata pelajaran dan poinnya.
                </p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Buka, dengarkan, pikirkan</strong>
                <p>
                  Pilih satu dari 3 jawaban. Boleh meminta bantuan orang tua.
                  Jawaban benar memberi 10, 20, atau 30 poin.
                </p>
              </div>
            </li>
            <li>
              <span>04</span>
              <div>
                <strong>Terus mencoba, terus belajar</strong>
                <p>
                  Setiap pemain boleh salah hingga 3 kali di setiap peti.
                  Setelah itu, cari peti lain. Temanmu tetap bisa membuka peti
                  tadi.
                </p>
              </div>
            </li>
            <li>
              <span>05</span>
              <div>
                <strong>
                  {room?.mode === "homestead"
                    ? "Bangun rumah dan kebun impian"
                    : room?.mode === "halloween"
                      ? "Bangun benteng bersama"
                      : "Memancing di kolam"}
                </strong>
                <p>
                  {room?.mode === "homestead" ? (
                    "Bangun rumah besar dengan dua kamar tidur, ruang keluarga, dapur, dan kamar mandi. Jawab peti Rumah, Kebun, atau Halaman dan bawa satu bahan ke kotak emas yang cocok untuk memasangnya otomatis (+10 poin). Semua bagian boleh dibangun dalam urutan apa saja. Setelah rumah selesai, peti Perabot memberi tempat tidur, lemari, sofa, meja, perlengkapan dapur, dan kamar mandi. Bawa satu perabot ke kotak yang cocok di ruangan. Peti kandang tetap tersedia: 6 bagian kandang ayam dan 8 bagian kandang sapi. Hewan muncul otomatis setelah kandangnya selesai."
                  ) : room?.mode === "halloween" ? (
                    "Setiap jawaban peti yang benar memberi satu balok. Bawa ke sisi garis benteng untuk memasangnya otomatis dan mendapat 5 poin. Pasang dahulu sebelum membuka peti lain. Setelah benteng selesai, lanjut kumpulkan peti! Zombie hanya berkata Boo, tanpa kehilangan poin. Mode ini tidak menyediakan memancing."
                  ) : (
                    <>
                      Dekati kolam dan pilih Mancing. Tunggu pelampung bergerak,
                      lalu Tarik pancing! Jawab pertanyaan untuk menangkap ikan
                      dan mendapat poin. Belum tepat? Ikannya berenang lagi, dan
                      kamu boleh mencoba pancing baru.
                    </>
                  )}
                </p>
              </div>
            </li>
            {room?.mode === "homestead" && (
              <li>
                <span>06</span>
                <div>
                  <strong>Petualangan setelah membangun</strong>
                  <p>
                    Setelah rumah selesai, cari kuda dan sepeda di selatan
                    halaman. Dekati lalu pilih Naik, atau tekan E. Bergerak
                    seperti biasa dan pilih Turun untuk berjalan lagi. Dekati
                    rusa di tempat lapang, lalu pilih Panah rusa atau tekan
                    Spasi. Busur membidik otomatis; rusa kartun akan muncul
                    lagi. Semua ini permainan bebas. Kamu boleh terus menjelajah
                    sampai keluar ruangan. Kolam renang di utara: dekati tangga
                    dan pilih Berenang, lalu gerakkan joystick atau tombol
                    panah. Di timur ada seluncuran dengan gerakan naik dan
                    meluncur otomatis, serta jungkat-jungkit yang perlu dua
                    pemain duduk. Dekati kolam alami untuk memancing bebas:
                    lempar, tunggu gigitan, lalu tarik ikan tanpa soal atau poin
                    belajar. Tekan E atau tombol keluar untuk mengakhiri
                    kegiatan.
                  </p>
                </div>
              </li>
            )}
          </ol>
          <NarrationButton
            narration={`help-${room?.mode ?? "meadow"}`}
            label="Dengarkan petunjuk mode"
          />
          {room?.mode === "homestead" && (
            <NarrationButton
              narration="exploration"
              label="Dengarkan petualangan setelah membangun"
            />
          )}
          <button className="button primary full" onClick={closeHelp}>
            Aku mengerti
            <Icon name="check" />
          </button>
        </Modal>
      )}
      {state.question && room?.phase === "playing" && (
        <QuestionModal key={state.question.id} session={state.question} />
      )}
      {state.outcome && room?.phase === "playing" && (
        <AnswerOutcome key={state.outcome.id} />
      )}
      {room?.phase === "ended" && (
        <VictoryModal room={room} playerId={state.credentials!.playerId} />
      )}
      {exit && (
        <Modal title="Keluar ruangan" onClose={closeExit}>
          <div className="eyebrow">SAMPAI JUMPA LAGI</div>
          <h2>Selesai menjelajah?</h2>
          <p className="muted">
            Kamu akan keluar dari ruangan ini. Temanmu bisa melanjutkan
            petualangannya.
          </p>
          <button
            className="button primary full"
            onClick={() => {
              setExit(false);
              void leaveRoom();
            }}
          >
            Kembali ke beranda
            <Icon name="home" />
          </button>
          <button className="button secondary full" onClick={closeExit}>
            Tetap bermain
          </button>
        </Modal>
      )}
    </div>
  );
}
function Lobby({
  room,
  playerId,
  onEdit,
}: {
  room: RoomState;
  playerId: string;
  onEdit: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const host = room.hostId === playerId,
    me = room.players.find((p) => p.id === playerId)!;
  async function copy() {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const el = document.getElementById("room-code");
      const range = document.createRange();
      if (el) {
        range.selectNodeContents(el);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      store.set({ error: "Pilih dan salin kode ruangan yang ditandai, ya." });
    }
  }
  return (
    <>
      <div className="eyebrow">TEMPAT BERKUMPUL PARA PENJELAJAH</div>
      <div className="lobby-title">
        <h1>Siap bertualang?</h1>
        <span className="lobby-player-count">
          <Icon name="users" size={16} />
          {room.players.filter((p) => p.connected).length}/4
        </span>
      </div>
      <p className="muted lobby-subtitle">
        Bagikan kode ini. Petualangan lebih seru bersama.
      </p>
      <div className="room-code-box">
        <div>
          <span>KODE RUANGAN</span>
          <strong id="room-code">{room.roomCode}</strong>
        </div>
        <button
          className="copy-button"
          onClick={() => void copy()}
          aria-label="Salin kode ruangan"
        >
          <Icon name={copied ? "check" : "copy"} />
          <span>{copied ? "Tersalin" : "Salin"}</span>
        </button>
      </div>
      <div className="lobby-players">
        {Array.from({ length: 4 }, (_, i) => {
          const p = room.players[i];
          return p ? (
            <div className="lobby-player" key={p.id}>
              <div className="lobby-avatar">
                <AvatarView avatar={p.avatar} size={50} />
              </div>
              <span className="lobby-name">
                <strong>
                  {p.name}
                  {p.id === playerId ? " (kamu)" : ""}
                </strong>
                <small>
                  {p.id === room.hostId ? "Tuan rumah" : "Teman petualang"}
                  {!p.connected ? " · menyambung…" : ""}
                </small>
              </span>
              <span className={`ready-state ${p.ready ? "is-ready" : ""}`}>
                {p.ready ? (
                  <>
                    <Icon name="check" size={14} />
                    Siap
                  </>
                ) : (
                  "Menunggu"
                )}
              </span>
              {p.id === playerId && (
                <button className="edit-avatar text-button" onClick={onEdit}>
                  Ubah
                </button>
              )}
            </div>
          ) : (
            <div className="lobby-player empty" key={i}>
              <div className="empty-avatar">
                <Icon name="plus" />
              </div>
              <span>Menunggu teman kecil…</span>
              <span className="empty-dots">···</span>
            </div>
          );
        })}
      </div>
      <ModeSelector mode={room.mode} host={host} />
      <div className="match-settings">
        <span>
          <Icon name="clock" size={16} />
          Waktu menjelajah
        </span>
        <div className="duration-options">
          {durationsForMode(room.mode).map((duration) => (
            <button
              key={duration}
              className={duration === room.duration ? "selected" : ""}
              disabled={!host}
              onClick={() => void act("room:settings", { duration })}
              aria-pressed={duration === room.duration}
            >
              {duration === "untimed" ? "Sampai selesai" : `${duration} menit`}
            </button>
          ))}
        </div>
      </div>
      <div className="mixed-note">
        <Icon name="leaf" size={16} />
        <span>Semua pelajaran · Kesulitan campuran</span>
      </div>
      <button
        className={`button ${me.ready ? "secondary" : "primary"} full ready-button`}
        disabled={store.get().pending}
        onClick={() => void act("player:update", { ready: !me.ready })}
      >
        <Icon name={me.ready ? "check" : "plus"} />
        {me.ready ? "Aku sudah siap! Ubah status" : "Aku siap bermain!"}
      </button>
      {host ? (
        <button
          className="button primary full"
          disabled={
            store.get().pending ||
            room.players.some((p) => p.connected && !p.ready)
          }
          onClick={() => void act("game:start")}
        >
          Mulai petualangan
          <Icon name="arrow" />
        </button>
      ) : (
        <p className="waiting-message">
          {me.ready
            ? "Tunggu tuan rumah memulai petualangan."
            : "Klik siap jika kamu sudah siap bermain."}
        </p>
      )}
      <p className="lobby-tip">
        Sendirian juga seru. Orang tua boleh ikut membantu. ♡
      </p>
    </>
  );
}
