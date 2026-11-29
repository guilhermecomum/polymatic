import { db } from "~/db";
import { instruments } from "~/framework/instruments";
import { parsePatternInput, resolvePattern } from "~/framework/patterns";

const VALID_SAMPLE_PATHS = new Set<string>(instruments.map((i) => i.path));
const DEFAULT_SAMPLE = "/samples/brazilian-percussion/agogo1.wav";

export interface ValidatedMapEntryInput {
  name: string;
  country: string;
  pattern: string;
  description: string | null;
  youtube_url: string | null;
  latitude: number;
  longitude: number;
  bpm: number;
  sample: string;
}

export interface MapRouteWithEntries {
  id: string;
  name: string;
  description: string | null;
  entryIds: string[];
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function toYoutubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.replace(/^www\./, "");
    let videoId: string | null = null;

    if (host === "youtu.be") {
      videoId = parsed.pathname.slice(1).split("/")[0] || null;
    } else if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v");
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.slice("/embed/".length).split("/")[0] || null;
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.slice("/shorts/".length).split("/")[0] || null;
      }
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return null;
    }

    return `https://www.youtube.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

export function validateMapEntryInput(raw: {
  name: unknown;
  country: unknown;
  pattern: unknown;
  description?: unknown;
  youtube_url?: unknown;
  latitude: unknown;
  longitude: unknown;
  bpm?: unknown;
  sample?: unknown;
}): { ok: true; data: ValidatedMapEntryInput } | { ok: false; error: string } {
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const country = typeof raw.country === "string" ? raw.country.trim() : "";
  const rawPattern = typeof raw.pattern === "string" ? raw.pattern.trim() : "";
  const description =
    typeof raw.description === "string" && raw.description.trim()
      ? raw.description.trim()
      : null;
  const rawYoutube =
    typeof raw.youtube_url === "string" ? raw.youtube_url.trim() : "";

  if (!name || name.length > 255) {
    return { ok: false, error: "Nome é obrigatório (máx. 255 caracteres)." };
  }

  if (!country || country.length > 255) {
    return { ok: false, error: "País/Região é obrigatório (máx. 255 caracteres)." };
  }

  let pattern: string;
  try {
    const source = parsePatternInput(rawPattern);
    pattern = resolvePattern(source).join("");
  } catch {
    return {
      ok: false,
      error: "Padrão inválido. Use binário (ex.: 10010010) ou euclidiano (ex.: 3,8).",
    };
  }

  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  if (!isValidCoordinate(latitude, longitude)) {
    return {
      ok: false,
      error: "Coordenadas inválidas (latitude -90..90, longitude -180..180).",
    };
  }

  const bpmRaw =
    raw.bpm === undefined || raw.bpm === "" || raw.bpm === null
      ? 120
      : Number(raw.bpm);
  if (!Number.isInteger(bpmRaw) || bpmRaw < 1 || bpmRaw > 5000) {
    return { ok: false, error: "BPM deve ser um número inteiro entre 1 e 5000." };
  }

  let youtube_url: string | null = null;
  if (rawYoutube) {
    if (!toYoutubeEmbedUrl(rawYoutube)) {
      return { ok: false, error: "URL do YouTube inválida." };
    }
    youtube_url = rawYoutube;
  }

  const sampleInput = typeof raw.sample === "string" ? raw.sample.trim() : "";
  const sample = VALID_SAMPLE_PATHS.has(sampleInput)
    ? sampleInput
    : DEFAULT_SAMPLE;

  return {
    ok: true,
    data: {
      name,
      country,
      pattern,
      description,
      youtube_url,
      latitude,
      longitude,
      bpm: bpmRaw,
      sample,
    },
  };
}

export async function getMapEntries() {
  return db
    .selectFrom("map_entries")
    .leftJoin("users", "users.id", "map_entries.created_by")
    .select([
      "map_entries.id",
      "map_entries.name",
      "map_entries.country",
      "map_entries.pattern",
      "map_entries.description",
      "map_entries.youtube_url",
      "map_entries.latitude",
      "map_entries.longitude",
      "map_entries.bpm",
      "map_entries.sample",
      "map_entries.created_by",
      "map_entries.created_at",
      "users.name as author_name",
    ])
    .orderBy("map_entries.created_at", "asc")
    .execute();
}

export async function getMapRoutes(): Promise<MapRouteWithEntries[]> {
  const routes = await db
    .selectFrom("map_routes")
    .select(["id", "name", "description"])
    .orderBy("created_at", "asc")
    .execute();

  const links = await db
    .selectFrom("map_route_entries")
    .select(["route_id", "entry_id", "position"])
    .orderBy("position", "asc")
    .execute();

  const byRoute = new Map<string, string[]>();
  for (const link of links) {
    const list = byRoute.get(link.route_id) ?? [];
    list.push(link.entry_id);
    byRoute.set(link.route_id, list);
  }

  return routes.map((route) => ({
    id: route.id,
    name: route.name,
    description: route.description,
    entryIds: byRoute.get(route.id) ?? [],
  }));
}

export async function createMapEntry(
  data: ValidatedMapEntryInput,
  userId: string
) {
  const id = crypto.randomUUID() as string;
  await db
    .insertInto("map_entries")
    .values({
      id,
      ...data,
      created_by: userId,
    })
    .execute();
  return { id };
}

export async function updateMapEntry(id: string, data: ValidatedMapEntryInput) {
  const result = await db
    .updateTable("map_entries")
    .set({
      ...data,
      updated_at: new Date(),
    })
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numUpdatedRows) > 0;
}

export async function deleteMapEntry(id: string) {
  const result = await db
    .deleteFrom("map_entries")
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}

export async function createMapRoute(
  name: string,
  description: string | null,
  entryIds: string[],
  userId: string
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const uniqueEntryIds = Array.from(new Set(entryIds.filter(Boolean)));
  if (uniqueEntryIds.length < 2) {
    return {
      ok: false,
      error: "Selecione pelo menos 2 entradas válidas para criar uma rota.",
    };
  }

  return db.transaction().execute(async (trx) => {
    const existingRows = await trx
      .selectFrom("map_entries")
      .select("id")
      .where("id", "in", uniqueEntryIds)
      .execute();

    const existingSet = new Set(existingRows.map((r) => r.id));
    const validEntryIds = uniqueEntryIds.filter((id) => existingSet.has(id));

    if (validEntryIds.length < 2) {
      return {
        ok: false,
        error: "Pelo menos 2 entradas válidas são necessárias para criar uma rota.",
      };
    }

    const id = crypto.randomUUID() as string;

    await trx
      .insertInto("map_routes")
      .values({
        id,
        name: name.trim(),
        description: description?.trim() || null,
        created_by: userId,
      })
      .execute();

    for (let i = 0; i < validEntryIds.length; i++) {
      await trx
        .insertInto("map_route_entries")
        .values({
          route_id: id,
          entry_id: validEntryIds[i],
          position: i,
        })
        .execute();
    }

    return { ok: true, id };
  });
}

export async function deleteMapRoute(id: string) {
  const result = await db
    .deleteFrom("map_routes")
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
