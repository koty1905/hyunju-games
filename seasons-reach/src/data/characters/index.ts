import type { CharacterId } from "../../shared/schema";
import type { CharacterProfile } from "./types";
import { seoyeon } from "./seoyeon";
import { doyoon, harin, jiwoo } from "./others";

export const CHARACTERS: Record<CharacterId, CharacterProfile> = { seoyeon, jiwoo, harin, doyoon };

export function getCharacter(id: CharacterId): CharacterProfile {
  return CHARACTERS[id];
}

export type { CharacterProfile } from "./types";
