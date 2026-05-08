// AsyncStorage-backed warm cache for curriculum content. Read on boot
// for instant first-paint; written through after every successful
// network refresh. A schema-version key fronts the cache key so a
// future schema change invalidates the cache without runtime checks.
//
// Persisting the QuestionIndex as a Map doesn't survive JSON serialize
// — we re-derive it from the questions array in the store after
// hydrating.

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Question, Section } from "./types";

// Bump when the runtime shape (Section / Question) changes in a way
// that breaks JSON-deserialized cached blobs. Stay decoupled from
// the DB content_hash — that's a content delta, this is a code delta.
const SCHEMA_VERSION = 1;
const CACHE_KEY = `cache:curriculum:v${SCHEMA_VERSION}`;

export type CachedContent = {
  sections: Section[];
  questions: Question[];
  contentHash: string;
};

export async function readCache(): Promise<CachedContent | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedContent;
    // Defensive shape check — malformed JSON or older schema =>
    // treat as empty cache, force a network fetch.
    if (
      !Array.isArray(parsed?.sections) ||
      !Array.isArray(parsed?.questions) ||
      typeof parsed?.contentHash !== "string"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function writeCache(content: CachedContent): Promise<void> {
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(content));
}

export async function clearCache(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY);
}
