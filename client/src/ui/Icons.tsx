import type { CSSProperties } from "react";
import { STYLES, type Avatar, type FishKind } from "../../../shared/types";
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    sound: (
      <>
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      </>
    ),
    mute: (
      <>
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        <path d="m16 9 5 6m0-6-5 6" />
      </>
    ),
    arrow: (
      <>
        <path d="M4 12h16m-6-6 6 6-6 6" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
    swim: (
      <>
        <circle cx="16" cy="5" r="2" />
        <path d="m3 13 6-5 5 3 5 2M3 18q3-3 6 0t6 0 6 0M3 22q3-3 6 0t6 0 6 0" />
      </>
    ),
    slide: <path d="M3 21V5h5l12 16h3M3 9h5M3 13h5M3 17h5M8 5v16m2-11 8 11" />,
    seesaw: (
      <>
        <path d="m2 10 20 6M8 21l4-7 4 7H8M3 7v6m18 0v6" />
        <circle cx="5" cy="4" r="2" />
        <circle cx="19" cy="8" r="2" />
      </>
    ),
    "panel-expand": (
      <>
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M3 9h18m-12 4 3 3 3-3" />
      </>
    ),
    "panel-collapse": (
      <>
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M3 9h18m-12 7 3-3 3 3" />
      </>
    ),
    bike: (
      <>
        <circle cx="5" cy="16" r="4" />
        <circle cx="19" cy="16" r="4" />
        <path d="m5 16 5-9 5 9H5m10 0 3-12h3M8 6h5" />
      </>
    ),
    horse: (
      <>
        <path d="M5 20v-6l-2-3V8l6-2 1-4 4 4 3 1 4 6-5 2-3-4-3 4v5M6 6l3 5m6-3h.01" />
      </>
    ),
    bow: (
      <>
        <path d="M7 3c15 5 15 13 0 18V3Zm0 9h15m-4-4 4 4-4 4" />
      </>
    ),
    fish: (
      <>
        <path d="M16 12c-2-6-8-6-12 0 4 6 10 6 12 0Zm0 0 5-5v10l-5-5Z" />
        <path d="M8 10h.01M10 7l2-3 2 4" />
      </>
    ),
    "zoom-in": (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 6 6M7 10h6m-3-3v6" />
      </>
    ),
    "zoom-out": (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 6 6M7 10h6" />
      </>
    ),
    fullscreen: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
    "fullscreen-exit": <path d="M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5" />,
    copy: (
      <>
        <rect x="8" y="8" width="12" height="13" rx="2" />
        <path d="M16 8V3H3v13h5" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 6v6l4 2" />
      </>
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8M5 9v12h14V9M9 21v-8h6v8" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 3C6 1 2 10 6 16s15 2 14-13Z" />
        <path d="M4 21 15 9" />
      </>
    ),
    exit: (
      <>
        <path d="M10 4H4v16h6m5-14 6 6-6 6M9 12h12" />
      </>
    ),
    music: (
      <>
        <path d="M9 18V5l11-2v13M9 9l11-2" />
        <ellipse cx="6" cy="18" rx="3" ry="2" />
        <ellipse cx="17" cy="16" rx="3" ry="2" />
      </>
    ),
    trophy: (
      <>
        <path d="M7 3h10v7a5 5 0 0 1-10 0V3Zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 3v6m-5 0h10" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.leaf}
    </svg>
  );
}
export function FishView({
  kind,
  size = 90,
}: {
  kind: FishKind;
  size?: number;
}) {
  const colors = {
    gold: ["#e6ba68", "#ffe0a0"],
    blue: ["#76b4c8", "#b1d9df"],
    pink: ["#cf90a9", "#f0c0cc"],
  }[kind];
  return (
    <svg
      width={size}
      height={(size * 18) / 28}
      viewBox="0 0 28 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        fill={colors[0]}
        d="M4 4h17v10H4zM1 6h5v6H1zm21-4h5v14h-5zm-2 4h4v6h-4z"
      />
      <path fill={colors[1]} d="M7 3h10v3H7zm-1 8h12v3H6zm6-11h5v5h-5z" />
      <path fill="#405448" d="M6 6h2v2H6z" />
      <path fill="#fff8df" d="M6 5h1v1H6z" />
    </svg>
  );
}
export function AvatarView({
  avatar,
  size = 72,
  style,
}: {
  avatar: Avatar;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      className="avatar-svg"
      width={size * 0.72}
      height={size}
      viewBox="0 0 24 34"
      role="img"
      aria-label={`Karakter ${STYLES[avatar.styleId]}`}
      style={style}
      shapeRendering="crispEdges"
    >
      <path fill="#3c574126" d="M3 30h19v3H3z" />
      <path fill="#596355" d="M6 24h5v8H6zm8 0h5v8h-5z" />
      <path fill="#3f5146" d="M5 30h7v3H5zm8 0h7v3h-7z" />
      <path fill={avatar.colorHex} d="M5 16h15v11H5z" />
      <path fill="#ecc5a0" d="M2 17h4v9H2zm18 0h3v9h-3zM5 4h15v12H5z" />
      <path fill="#6b5440" d="M5 1h15v5H5zM4 4h3v8H4zm13 0h3v7h-3z" />
      <path fill="#384b40" d="M8 9h2v3H8zm7 0h2v3h-2z" />
      <path fill="#be8971" d="M11 13h3v1h-3z" />
      {avatar.styleId === 0 && (
        <path fill="#decca0" d="M7 17h3v11H7zm-2 5h15v2H5z" />
      )}
      {avatar.styleId === 1 && (
        <>
          <path fill="#d6bd85" d="M3 2h19v5H3zm3-2h13v5H6z" />
          <path fill="#80905d" d="M6 3h13v2H6z" />
        </>
      )}
      {avatar.styleId === 2 && (
        <>
          <path
            fill={avatar.colorHex}
            d="M3 2h4v12H3zm16 0h3v12h-3zM5 0h15v4H5z"
          />
          <path fill="#e8dfb8" d="M11 18h2v8h-2z" />
        </>
      )}
      {avatar.styleId === 3 && (
        <>
          <path fill="#ebc467" d="M4 0h17v5H4z" />
          <path fill="#fff0a5" d="M4 0h3v2H4zm7 0h3v2h-3zm7 0h3v2h-3z" />
          <path fill="#d67e6c" d="M11 3h3v2h-3z" />
        </>
      )}
      {avatar.styleId === 4 && (
        <>
          <path fill="#6c8a98" d="M7 20h11v7H7zm0-4h3v8H7zm8 0h3v8h-3z" />
          <path fill="#f3d58b" d="M8 21h2v2H8zm7 0h2v2h-2z" />
        </>
      )}
      {avatar.styleId === 5 &&
        [4, 9, 14, 19].map((x) => (
          <g key={x}>
            <path fill="#e7a2b0" d={`M${x} 2h4v4h-4z`} />
            <path fill="#f7e7a4" d={`M${x + 1} 3h2v2h-2z`} />
          </g>
        ))}
    </svg>
  );
}
export function PixelLogo() {
  return (
    <svg
      viewBox="0 0 32 36"
      width="34"
      height="38"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path fill="#74975b" d="M0 5h32v22H0z" />
      <path fill="#9ebc76" d="M0 1h32v10H0z" />
      <path fill="#b9d195" d="M4 1h9v4H4zm14 3h8v4h-8z" />
      <path fill="#a37d51" d="M0 12h32v19H0z" />
      <path fill="#c49e6e" d="M0 12h9v6H0zm18 5h8v6h-8zM7 25h8v6H7z" />
      <path fill="#6e6945" d="M0 9h5v7H0zm11 0h5v6h-5zm16 0h5v9h-5z" />
      <path fill="#785c3e" d="M0 31h32v4H0z" />
    </svg>
  );
}
