export type Category = "english" | "math" | "akhlak" | "agama";
export type Difficulty = "easy" | "medium" | "hard";
export type Direction = "up" | "down" | "left" | "right";
export type GameMode = "meadow" | "halloween" | "homestead";
export type MatchDuration = 3 | 5 | 7 | 10 | 15 | "untimed";
export function durationsForMode(mode: GameMode): MatchDuration[] {
  return mode === "homestead" ? [10, 15, "untimed"] : [3, 5, 7];
}
export const GAME_MODES: Record<
  GameMode,
  { name: string; description: string }
> = {
  meadow: {
    name: "Sunny Meadow",
    description: "Jelajah peti dan memancing di padang rumput.",
  },
  halloween: {
    name: "Halloween Night",
    description: "Jawab soal, bawa satu balok, bangun benteng bersama!",
  },
  homestead: {
    name: "Dream House & Garden",
    description: "Bangun rumah impian, kebun, dan halaman bersama teman!",
  },
};
export const CATEGORIES: Record<
  Category,
  { label: string; icon: string; color: string }
> = {
  math: { label: "Matematika", icon: "＋", color: "#d59448" },
  english: { label: "English", icon: "Aa", color: "#6597c7" },
  akhlak: { label: "Akhlak", icon: "♡", color: "#ca7d92" },
  agama: { label: "Agama Islam", icon: "☾", color: "#7b9d63" },
};
export const DIFFICULTIES: Record<
  Difficulty,
  { label: string; points: number; color: string }
> = {
  easy: { label: "Mudah", points: 10, color: "#77a95b" },
  medium: { label: "Sedang", points: 20, color: "#689ed0" },
  hard: { label: "Menantang", points: 30, color: "#e2b44b" },
};
export const STYLES = [
  "Petualang",
  "Penjelajah",
  "Hoodie",
  "Mahkota",
  "Overall",
  "Bunga",
] as const;
export const COLORS = [
  "#db755f",
  "#6d99c9",
  "#78a569",
  "#e1b853",
  "#a287bf",
  "#d98ca9",
  "#db9959",
  "#65b5b4",
];
export interface Avatar {
  styleId: number;
  colorHex: string;
}
export interface Question {
  id: string;
  category: Category;
  difficulty: Difficulty;
  points: number;
  ageGroup: "3-5" | "6-8";
  question: string;
  options: [string, string, string];
  correctIndex: number;
  ttsLang: "id-ID" | "en-US";
  visual?: string;
}
export type PublicQuestion = Omit<Question, "correctIndex">;
export interface Player {
  id: string;
  name: string;
  avatar: Avatar;
  ready: boolean;
  connected: boolean;
  x: number;
  y: number;
  direction: Direction;
  isMoving: boolean;
  score: number;
  correct: number;
  answered: number;
  fishCaught: number;
  hasBlock: boolean;
  carriedItem: BuildItem | null;
  rideId: string | null;
  deerHunted: number;
}
export interface MysteryItem {
  id: string;
  x: number;
  y: number;
  category: Category;
  difficulty: Difficulty;
  points: number;
  lockedBy: string | null;
  lockExpiresAt: number | null;
  buildItem?: BuildItem;
}
export interface RoomState {
  mode: GameMode;
  roomCode: string;
  hostId: string;
  phase: "lobby" | "countdown" | "playing" | "ended";
  players: Player[];
  items: MysteryItem[];
  duration: MatchDuration;
  startsAt: number | null;
  endsAt: number | null;
  serverTime: number;
  matchId: string;
  collected: number;
  totalItems: number;
  fishing: FishingState[];
  fortressSlots: FortressSlot[];
  fortressComplete: boolean;
  zombies: Zombie[];
  homesteadSlots: HomesteadSlot[];
  homesteadCompletedAt: number | null;
  rides: Ride[];
  deer: Deer[];
  arrows: BowArrow[];
  homesteadActivities: HomesteadActivities | null;
}
export interface Credentials {
  roomCode: string;
  playerId: string;
  token: string;
}
export interface QuestionSession {
  id: string;
  source: "item" | "fishing";
  question: PublicQuestion;
  wrongAttempts: number;
  expiresAt: number;
}
export interface AnswerResult {
  correct: boolean;
  wrongAttempts: number;
  blocked: boolean;
  points: number;
  fishKind?: FishKind;
  earnedBlock?: boolean;
  earnedItem?: BuildItem;
}
export type Result<T = Record<string, never>> =
  { ok: true; data: T } | { ok: false; error: string };
export interface Input {
  dx: number;
  dy: number;
}
export interface Celebration {
  playerId: string;
  x: number;
  y: number;
  points: number;
}
export type FishKind = "gold" | "blue" | "pink";
export const FISH_NAMES: Record<FishKind, string> = {
  gold: "ikan emas",
  blue: "ikan biru",
  pink: "ikan pelangi",
};
export interface FishingState {
  id: string;
  playerId: string;
  pondId: number;
  x: number;
  y: number;
  phase: "casting" | "waiting" | "bite" | "answering";
  castAt: number;
  expiresAt: number;
  freePlay?: boolean;
}
export interface FishCelebration extends Celebration {
  fishKind: FishKind;
  lureX: number;
  lureY: number;
}
export interface FortressSlot {
  id: string;
  tileX: number;
  tileY: number;
  gate: boolean;
  filled: boolean;
  placedBy?: string;
}
export interface Zombie {
  id: string;
  x: number;
  y: number;
  direction: Direction;
  isMoving: boolean;
  pausedUntil: number;
}
export interface BlockPlaced extends Celebration {
  slotId: string;
}
export interface ZombieBoo {
  zombieId: string;
  playerId: string;
  x: number;
  y: number;
}
export type BuildCategory = "house" | "garden" | "yard" | "furniture";
export type HouseRoomId =
  "bedroom_one" | "bedroom_two" | "living_room" | "kitchen" | "bathroom";
export type BuildItemType =
  | "foundation"
  | "wood_wall"
  | "window"
  | "front_door"
  | "roof"
  | "chimney"
  | "flower_bed"
  | "vegetable_plot"
  | "berry_bush"
  | "mini_tree"
  | "lily_pad"
  | "fence"
  | "gate"
  | "cobble_path"
  | "lantern"
  | "bench"
  | "mailbox"
  | "well"
  | "chicken_barn_part"
  | "cow_barn_part"
  | "interior_wall"
  | "room_door"
  | FurnitureType;
export type FurnitureType =
  | "bed"
  | "wardrobe"
  | "bedside_table"
  | "sofa"
  | "coffee_table"
  | "bookshelf"
  | "rug"
  | "kitchen_counter"
  | "stove"
  | "fridge"
  | "dining_table"
  | "bathtub"
  | "toilet"
  | "washbasin"
  | "armchair";
export interface BuildItem {
  category: BuildCategory;
  itemType: BuildItemType;
  label: string;
}
export interface HomesteadSlot {
  id: string;
  tileX: number;
  tileY: number;
  category: BuildCategory;
  itemType: BuildItemType;
  layer: number;
  filled: boolean;
  placedBy?: string;
  width?: number;
  height?: number;
  roomId?: HouseRoomId;
}
export interface HomePlacement extends Celebration {
  slotId: string;
  item: BuildItem;
}
export type RideKind = "horse" | "bike";
export interface Ride {
  id: string;
  kind: RideKind;
  x: number;
  y: number;
  direction: Direction;
  riderId: string | null;
}
export interface Deer {
  id: string;
  x: number;
  y: number;
  direction: Direction;
  state: "idle" | "wander" | "flee" | "hunted";
  huntedAt: number | null;
  respawnAt: number | null;
}
export interface BowArrow {
  id: string;
  playerId: string;
  x: number;
  y: number;
  angle: number;
}
export interface DeerHunted {
  playerId: string;
  deerId: string;
  x: number;
  y: number;
}
export type FarmAnimalKind = "chicken" | "cow";
export interface FarmAnimal {
  id: string;
  kind: FarmAnimalKind;
  x: number;
  y: number;
  direction: Direction;
  isMoving: boolean;
}
export interface PlayerActivity {
  playerId: string;
  kind: "swim" | "slide" | "seesaw";
  phase: "swimming" | "climbing" | "sliding" | "waiting" | "playing";
  startedAt: number;
  progress: number;
  lift: number;
  seat?: number;
}
export interface HomesteadActivities {
  barnSlots: HomesteadSlot[];
  furnitureSlots: HomesteadSlot[];
  animals: FarmAnimal[];
  actions: PlayerActivity[];
  seesawStartedAt: number | null;
}
