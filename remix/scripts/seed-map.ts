import { db } from "../app/db/connection";

const INITIAL_ENTRIES = [
  {
    id: "seed-al-thaqil-al-awwal",
    name: "Al-Thaqil Al-Awwal",
    country: "Bagdá",
    pattern: "1001001000101000",
    description:
      "Ano de 1289 o músico Safi-Al-Din escreve a notação circular do ritmo al-thaqil al-awwa",
    youtube_url: "https://www.youtube.com/watch?v=Migo5Wm4QK8",
    latitude: 33.312755,
    longitude: 44.385422,
    bpm: 110,
    sample: "/samples/djembe1.wav",
  },
  {
    id: "seed-son-cubano",
    name: "Clave do Son Cubano",
    country: "Cuba",
    pattern: "0101000100100100",
    description: "Compay Segundo cantando Guantanamera",
    youtube_url: "https://www.youtube.com/watch?v=oEJtFGdKc5M",
    latitude: 23.145985,
    longitude: -82.282514,
    bpm: 120,
    sample: "/samples/claves.wav",
  },
  {
    id: "seed-kpalongo",
    name: "Ritmos Kpalongo",
    country: "Gana",
    pattern: "101010010100",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=MGZ9rDoMEs4",
    latitude: 7.778734,
    longitude: -1.253607,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo1.wav",
  },
  {
    id: "seed-pigmeu-aka",
    name: "Pigmeu AKA",
    country: "República Centro-Africana",
    pattern: "100101001010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=v8kobQSd8C8",
    latitude: 6.797015,
    longitude: 19.933336,
    bpm: 120,
    sample: "/samples/latin-percussion/block1.wav",
  },
  {
    id: "seed-columbia-cubana",
    name: "Columbia Cubana",
    country: "Cuba",
    pattern: "010100101010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=Fsty4X2Blqc",
    latitude: 20.987115,
    longitude: -77.419584,
    bpm: 125,
    sample: "/samples/claves.wav",
  },
  {
    id: "seed-chakacha",
    name: "Danza Chakacha",
    country: "Quênia",
    pattern: "101010010100",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=b3INIY66iew",
    latitude: -0.768386,
    longitude: 38.992468,
    bpm: 120,
    sample: "/samples/djembe2.wav",
  },
  {
    id: "seed-bo-diddley",
    name: "Bo Diddley (1955)",
    country: "Estados Unidos",
    pattern: "100101001010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=lJj22Z006ec",
    latitude: 29.528267,
    longitude: -82.528454,
    bpm: 120,
    sample: "/samples/brazilian-percussion/snare.wav",
  },
  {
    id: "seed-adzogbo",
    name: "Adzogbo",
    country: "Gana (Ewe)",
    pattern: "101011010110",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=7NUjDKOiyas",
    latitude: 7.1026,
    longitude: -0.426244,
    bpm: 125,
    sample: "/samples/latin-percussion/cowbell.wav",
  },
  {
    id: "seed-bambe",
    name: "Bira dance",
    country: "Zimbábue",
    pattern: "101010110101",
    description: null,
    youtube_url:
      "https://www.youtube.com/watch?time_continue=64&v=6EYv9-tQdUM&feature=emb_logo",
    latitude: -19.344512,
    longitude: 29.501208,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo1.wav",
  },
  {
    id: "seed-malfuf",
    name: "Malfuf",
    country: "Séc. IX - Pérsia",
    pattern: "10010010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=l85_t52sD4Q",
    latitude: 32.753434,
    longitude: 53.72541,
    bpm: 120,
    sample: "/samples/djembe1.wav",
  },
  {
    id: "seed-tango",
    name: "Tango",
    country: "Argentina",
    pattern: "10010010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=VTPec8z5vdY",
    latitude: -34.62654,
    longitude: -58.389527,
    bpm: 115,
    sample: "/samples/latin-percussion/block2.wav",
  },
  {
    id: "seed-milonga",
    name: "Milonga",
    country: "Uruguai",
    pattern: "10010010",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=Bb9rif4mC8M",
    latitude: -33.044279,
    longitude: -55.602114,
    bpm: 120,
    sample: "/samples/latin-percussion/block2.wav",
  },
  {
    id: "seed-capoeira-angola",
    name: "Capoeira Angola",
    country: "Brasil",
    pattern: "10101000",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=KcUHf2FnLlY",
    latitude: -12.99768,
    longitude: -38.471832,
    bpm: 110,
    sample: "/samples/berimbau1.wav",
  },
  {
    id: "seed-ayoub",
    name: "Aiúb lento",
    country: "Árabe",
    pattern: "10101000",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=IE-hu0znYwY",
    latitude: 22.805124,
    longitude: 46.242501,
    bpm: 105,
    sample: "/samples/djembe3.wav",
  },
  {
    id: "seed-avamunha-ogun",
    name: "Avamunha - Ogun",
    country: "Brasil - Rio de Janeiro",
    pattern: "1001001000101000",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=fGevK2TNlPA",
    latitude: -22.906972,
    longitude: -43.195715,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo1.wav",
  },
  {
    id: "seed-daro",
    name: "Daró",
    country: "Brasil - Bahia",
    pattern: "1101011011010110",
    description: null,
    youtube_url: "https://www.youtube.com/watch?v=kKRpWU51KSk&t=29s",
    latitude: -12.664006,
    longitude: -38.24643,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo2.wav",
  },
  {
    id: "seed-bambuco",
    name: "Bambuco",
    country: "Equador",
    pattern: "011011",
    description: null,
    youtube_url: null,
    latitude: -1.333274,
    longitude: -79.341498,
    bpm: 120,
    sample: "/samples/latin-percussion/conga2.wav",
  },
];

const INITIAL_ROUTES = [
  {
    id: "seed-route-tresillo",
    name: "Tresillo (10010010)",
    description: "A travessia do padrão 3+3+2 da Pérsia ao Rio da Prata.",
    entryIds: ["seed-malfuf", "seed-milonga", "seed-tango"],
  },
  {
    id: "seed-route-son",
    name: "Clave de 16 pulsos",
    description:
      "Do tratado circular de Bagdá (1289) à Clave do Son Cubano e Avamunha - Ogun.",
    entryIds: [
      "seed-al-thaqil-al-awwal",
      "seed-son-cubano",
      "seed-avamunha-ogun",
    ],
  },
  {
    id: "seed-route-12-8",
    name: "Rota 12/8 Afro-Atlântica",
    description: "Linhas-guia em 12 pulsos pela África, Cuba e Estados Unidos.",
    entryIds: [
      "seed-chakacha",
      "seed-bambe",
      "seed-pigmeu-aka",
      "seed-kpalongo",
      "seed-adzogbo",
      "seed-columbia-cubana",
      "seed-bo-diddley",
    ],
  },
];

async function main() {
  console.log("Seeding map entries and routes...");

  for (const entry of INITIAL_ENTRIES) {
    await db
      .insertInto("map_entries")
      .values(entry)
      .onConflict((oc) =>
        oc.column("id").doUpdateSet({
          name: entry.name,
          country: entry.country,
          pattern: entry.pattern,
          description: entry.description,
          youtube_url: entry.youtube_url,
          latitude: entry.latitude,
          longitude: entry.longitude,
          bpm: entry.bpm,
          sample: entry.sample,
        })
      )
      .execute();
  }

  for (const route of INITIAL_ROUTES) {
    await db
      .insertInto("map_routes")
      .values({
        id: route.id,
        name: route.name,
        description: route.description,
      })
      .onConflict((oc) =>
        oc.column("id").doUpdateSet({
          name: route.name,
          description: route.description,
        })
      )
      .execute();

    for (let i = 0; i < route.entryIds.length; i++) {
      await db
        .insertInto("map_route_entries")
        .values({
          route_id: route.id,
          entry_id: route.entryIds[i],
          position: i,
        })
        .onConflict((oc) =>
          oc.columns(["route_id", "entry_id"]).doUpdateSet({ position: i })
        )
        .execute();
    }
  }

  console.log(
    `Seeded ${INITIAL_ENTRIES.length} entries and ${INITIAL_ROUTES.length} routes.`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error("Map seed failed:", error);
  process.exit(1);
});
