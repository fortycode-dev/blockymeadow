import { BUILD_ITEMS } from "./homestead.js";
import type { FurnitureType, HomesteadSlot, HouseRoomId } from "./types.js";

export function createFurnitureSlots(): HomesteadSlot[] {
  const slots: HomesteadSlot[] = [];
  const add = (
    itemType: FurnitureType,
    roomId: HouseRoomId,
    tileX: number,
    tileY: number,
  ) => {
    slots.push({
      id: `furniture-${roomId}-${itemType}`,
      tileX,
      tileY,
      category: "furniture",
      itemType,
      layer: BUILD_ITEMS[itemType].layer,
      roomId,
      filled: false,
    });
  };
  add("bed", "bedroom_one", 18, 17);
  add("wardrobe", "bedroom_one", 21, 17);
  add("bedside_table", "bedroom_one", 20, 17);
  add("bed", "bedroom_two", 28, 17);
  add("wardrobe", "bedroom_two", 30, 20);
  add("bedside_table", "bedroom_two", 27, 17);
  add("sofa", "living_room", 18, 24);
  add("coffee_table", "living_room", 20, 25);
  add("bookshelf", "living_room", 18, 28);
  add("rug", "living_room", 19, 27);
  add("armchair", "living_room", 21, 28);
  add("kitchen_counter", "kitchen", 27, 23);
  add("stove", "kitchen", 29, 23);
  add("fridge", "kitchen", 30, 23);
  add("dining_table", "kitchen", 28, 25);
  add("bathtub", "bathroom", 27, 27);
  add("toilet", "bathroom", 30, 27);
  add("washbasin", "bathroom", 30, 29);
  return slots;
}
export const FURNITURE_TOTAL = createFurnitureSlots().length;
