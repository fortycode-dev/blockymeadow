import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { MeadowScene } from "./scenes/MeadowScene";

export function GameCanvas({
  night = false,
  homestead = false,
}: {
  night?: boolean;
  homestead?: boolean;
}) {
  const parent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!parent.current) return;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: parent.current,
      backgroundColor: "#9fbb73",
      pixelArt: true,
      roundPixels: true,
      antialias: false,
      scale: {
        mode: Phaser.Scale.RESIZE,
        width: Math.max(16, parent.current.clientWidth),
        height: Math.max(16, parent.current.clientHeight),
        // A layout/fullscreen transition can briefly report zero size. Post-FX framebuffers need nonzero dimensions.
        min: { width: 16, height: 16 },
      },
      scene: [MeadowScene],
      audio: { noAudio: true },
      input: { keyboard: false },
      render: { powerPreference: "low-power" },
    });
    const observer = new ResizeObserver(() => {
      if (
        parent.current &&
        parent.current.clientWidth > 0 &&
        parent.current.clientHeight > 0
      )
        game.scale.setParentSize(
          parent.current.clientWidth,
          parent.current.clientHeight,
        );
    });
    observer.observe(parent.current);
    return () => {
      observer.disconnect();
      game.destroy(true);
    };
  }, []);
  return (
    <div
      className="game-canvas"
      ref={parent}
      role="img"
      aria-label={
        homestead
          ? "Rumah dan kebun berpiksel, cetak biru, tanaman, dan peti bahan belajar"
          : night
            ? "Malam Halloween berpiksel dengan lentera, benteng bersama, zombie ramah, dan peti pertanyaan"
            : "Padang rumput berpiksel dengan pohon, kolam, hewan, dan peti pertanyaan"
      }
    />
  );
}
