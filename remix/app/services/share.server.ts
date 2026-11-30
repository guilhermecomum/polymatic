import { db } from "~/db";
import { instruments } from "~/framework/instruments";
import { inferPatternSource, MAX_STEPS } from "~/framework/patterns";
import type { ChannelData } from "~/db/types";

// Types
export const SHARE_FORMAT_VERSION = 2;

export interface ShareData {
  v?: number;
  channels: ChannelData[];
  bpm: number;
}

export interface LegacyGuia {
  sequence: string;
  tempo: string | number;
  sample: string;
}

// Instrument name to path mapping
const instrumentNameToPath: Record<string, string> = {};
const instrumentPathToName: Record<string, string> = {};

for (const instrument of instruments) {
  instrumentNameToPath[instrument.name] = instrument.path;
  instrumentPathToName[instrument.path] = instrument.name;
}

// URL Serialization (Base64 encoded JSON)
export function encodeShareData(data: ShareData): string {
  const json = JSON.stringify({ ...data, v: SHARE_FORMAT_VERSION });
  // Use Buffer for server-side Base64 encoding
  return Buffer.from(json, "utf-8").toString("base64url");
}

// Aceita payloads v2 e v1 (links antigos com string binária) — links já
// compartilhados não podem ser migrados, então o formato antigo é suportado
// indefinidamente via normalizeChannels.
export function decodeShareData(encoded: string): ShareData | null {
  try {
    const json = Buffer.from(encoded, "base64url").toString("utf-8");
    const data = JSON.parse(json);
    const channels = normalizeChannels(data.channels);

    if (!channels) return null;

    return {
      v: SHARE_FORMAT_VERSION,
      channels,
      bpm: Number(data.bpm) || 120,
    };
  } catch {
    return null;
  }
}

// Legacy format parsing (supports single- and double-URL-encoded CRA links)
function parseJsonPossiblyEncoded(input: string): unknown {
  let current = input;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return JSON.parse(current);
    } catch (error) {
      const decoded = decodeURIComponent(current);
      if (decoded === current) throw error;
      current = decoded;
    }
  }
  return JSON.parse(current);
}

export function parseLegacyGuias(guiasJson: string): ShareData | null {
  try {
    const guias = parseJsonPossiblyEncoded(guiasJson) as LegacyGuia[];

    if (!Array.isArray(guias) || guias.length === 0) {
      return null;
    }

    // Use the tempo from the first guia as the global BPM
    const bpm = Number(guias[0].tempo) || 120;

    const channels = normalizeChannels(
      guias.map((guia) => ({
        pattern: guia.sequence,
        sample:
          instrumentNameToPath[guia.sample] || `/samples/${guia.sample}.wav`,
      }))
    );

    if (!channels) return null;

    return { v: SHARE_FORMAT_VERSION, channels, bpm };
  } catch {
    return null;
  }
}

// Generate short slug for compositions using crypto-secure randomness
export function generateSlug(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let slug = "";
  for (let i = 0; i < 8; i++) {
    slug += chars.charAt(bytes[i] % chars.length);
  }
  return slug;
}

function isBinaryPattern(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_STEPS &&
    /^[01]+$/.test(value)
  );
}

// Valida e normaliza canais em qualquer formato conhecido. Canais v1
// ({pattern, sample}) são convertidos para o formato canônico
// {pulses, steps, offset[, customPattern]} inferindo a origem euclidiana.
// Retorna null se algum canal for inválido.
export function normalizeChannels(data: unknown): ChannelData[] | null {
  if (!Array.isArray(data)) return null;

  const channels: ChannelData[] = [];

  for (const ch of data) {
    if (typeof ch !== "object" || ch === null) return null;
    if (typeof ch.sample !== "string" || ch.sample.length > 255) return null;

    // Formato v1: string binária
    if ("pattern" in ch) {
      if (!isBinaryPattern(ch.pattern)) return null;
      channels.push({ ...inferPatternSource(ch.pattern), sample: ch.sample });
      continue;
    }

    const { pulses, steps, offset, customPattern, volume, muted } = ch;

    if (
      !Number.isInteger(pulses) ||
      !Number.isInteger(steps) ||
      !Number.isInteger(offset) ||
      steps < 1 ||
      steps > MAX_STEPS ||
      pulses < 0 ||
      pulses > steps ||
      offset < 0 ||
      offset >= steps
    ) {
      return null;
    }

    if (customPattern !== undefined) {
      if (!isBinaryPattern(customPattern) || customPattern.length !== steps) {
        return null;
      }
      const customPulses = customPattern
        .split("")
        .filter((step) => step === "1").length;
      if (customPulses !== pulses) {
        return null;
      }
    }

    if (
      volume !== undefined &&
      (typeof volume !== "number" ||
        !Number.isFinite(volume) ||
        volume < 0 ||
        volume > 100)
    ) {
      return null;
    }

    if (muted !== undefined && typeof muted !== "boolean") {
      return null;
    }

    const channel: ChannelData = { pulses, steps, offset, sample: ch.sample };
    if (customPattern !== undefined) channel.customPattern = customPattern;
    if (volume !== undefined) channel.volume = volume;
    if (muted !== undefined) channel.muted = muted;
    channels.push(channel);
  }

  return channels;
}

// Linhas antigas do banco guardam canais no formato v1; normaliza na leitura
// para que o resto do app só veja o formato canônico.
function parseStoredChannels(raw: unknown): ChannelData[] {
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return normalizeChannels(parsed) ?? [];
  } catch {
    return [];
  }
}

// Normalize APP_URL by stripping any trailing slashes
export function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:5173";
  return raw.replace(/\/+$/, "");
}

// Validate redirectTo to prevent open redirects
export function safeRedirectTo(redirectTo: unknown): string {
  if (
    typeof redirectTo !== "string" ||
    !redirectTo.startsWith("/") ||
    redirectTo.startsWith("//")
  ) {
    return "/";
  }
  return redirectTo;
}

// Database operations
export async function saveComposition(
  data: ShareData,
  options?: {
    userId?: string;
    folderId?: string;
    title?: string;
    isPublic?: boolean;
  }
) {
  const id = crypto.randomUUID() as string;
  let slug = generateSlug();

  // Ensure slug is unique
  let attempts = 0;
  while (attempts < 10) {
    const existing = await db
      .selectFrom("compositions")
      .select("id")
      .where("slug", "=", slug)
      .executeTakeFirst();

    if (!existing) break;
    slug = generateSlug();
    attempts++;
  }

  await db
    .insertInto("compositions")
    .values({
      id,
      slug,
      title: options?.title || null,
      user_id: options?.userId || null,
      folder_id: options?.folderId || null,
      bpm: data.bpm,
      channels: JSON.stringify(data.channels),
      is_public: options?.isPublic ?? true,
    } as any)
    .execute();

  return { id, slug };
}

export async function getCompositionBySlug(slug: string, requestUserId?: string | null) {
  const composition = await db
    .selectFrom("compositions")
    .selectAll()
    .where("slug", "=", slug)
    .executeTakeFirst();

  if (!composition) return null;

  // Enforce is_public: private compositions only accessible by their owner
  if (!composition.is_public && composition.user_id !== requestUserId) {
    return null;
  }

  // Parse channels JSON
  return {
    ...composition,
    channels: parseStoredChannels(composition.channels),
  };
}

export async function getCompositionsByUser(userId: string) {
  const compositions = await db
    .selectFrom("compositions")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("created_at", "desc")
    .execute();

  return compositions.map((c) => ({
    ...c,
    channels: parseStoredChannels(c.channels),
  }));
}

export async function getCompositionsByFolder(folderId: string) {
  const compositions = await db
    .selectFrom("compositions")
    .selectAll()
    .where("folder_id", "=", folderId)
    .orderBy("created_at", "desc")
    .execute();

  return compositions.map((c) => ({
    ...c,
    channels: parseStoredChannels(c.channels),
  }));
}

export async function updateComposition(
  id: string,
  userId: string,
  data: Partial<{
    title: string | null;
    folderId: string | null;
    bpm: number;
    channels: ChannelData[];
    isPublic: boolean;
  }>
) {
  const updateData: Record<string, any> = {};

  if (data.title !== undefined) updateData.title = data.title;
  if (data.folderId !== undefined) updateData.folder_id = data.folderId;
  if (data.bpm !== undefined) updateData.bpm = data.bpm;
  if (data.channels !== undefined)
    updateData.channels = JSON.stringify(data.channels);
  if (data.isPublic !== undefined) updateData.is_public = data.isPublic;

  const result = await db
    .updateTable("compositions")
    .set(updateData)
    .where("id", "=", id)
    .where("user_id", "=", userId)
    .executeTakeFirst();

  return Number(result.numUpdatedRows) > 0;
}

export async function deleteComposition(id: string, userId: string) {
  const result = await db
    .deleteFrom("compositions")
    .where("id", "=", id)
    .where("user_id", "=", userId)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}

// Folder operations
export async function createFolder(userId: string, name: string) {
  const id = crypto.randomUUID() as string;

  await db
    .insertInto("folders")
    .values({
      id,
      name,
      user_id: userId,
    } as any)
    .execute();

  return { id, name };
}

export async function getFoldersByUser(userId: string) {
  return db
    .selectFrom("folders")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("name", "asc")
    .execute();
}

export async function updateFolder(id: string, userId: string, name: string) {
  const result = await db
    .updateTable("folders")
    .set({ name })
    .where("id", "=", id)
    .where("user_id", "=", userId)
    .executeTakeFirst();

  return Number(result.numUpdatedRows) > 0;
}

export async function deleteFolder(id: string, userId: string) {
  const result = await db
    .deleteFrom("folders")
    .where("id", "=", id)
    .where("user_id", "=", userId)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
