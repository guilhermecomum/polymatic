import { db } from "../app/db/connection";

const INITIAL_ENTRIES = [
  {
    id: "seed-al-thaqil-al-awwal",
    name: "Al-Thaqil Al-Awwal",
    country: "Bagdá (Iraque)",
    pattern: "1001001000101000",
    description:
      "Em 1289 o músico Safi al-Din al-Urmawi escreve a notação circular do ritmo al-thaqil al-awwal.",
    youtube_url: "https://www.youtube.com/watch?v=Migo5Wm4QK8",
    latitude: 33.3152,
    longitude: 44.3661,
    bpm: 110,
    sample: "/samples/djembe1.wav",
  },
  {
    id: "seed-son-cubano",
    name: "Clave do Son Cubano",
    country: "Cuba",
    pattern: "1001001000101000",
    description:
      "Clave 3-2 do Son Cubano (ex.: Compay Segundo cantando Guantanamera).",
    youtube_url: "https://www.youtube.com/watch?v=oEJtFGdKc5M",
    latitude: 23.1136,
    longitude: -82.3666,
    bpm: 120,
    sample: "/samples/claves.wav",
  },
  {
    id: "seed-kpalongo",
    name: "Kpalongo",
    country: "Gana",
    pattern: "101010010100",
    description: "Ritmo tradicional Ga de Acra, Gana.",
    youtube_url: "https://www.youtube.com/watch?v=MGZ9rDoMEs4",
    latitude: 5.6037,
    longitude: -0.187,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo1.wav",
  },
  {
    id: "seed-fume-fume",
    name: "Fume-Fume",
    country: "Gana",
    pattern: "101010010100",
    description: "Dança e ritmo tradicional de Gana em 12 pulsos.",
    youtube_url: "https://www.youtube.com/watch?v=OLARBLFLtVE",
    latitude: 6.6885,
    longitude: -1.6244,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo2.wav",
  },
  {
    id: "seed-pigmeu-aka",
    name: "Pigmeu Aka",
    country: "República Centro-Africana",
    pattern: "100101001010",
    description:
      "Padrão polirrítmico tradicional do povo Aka na África Central.",
    youtube_url: "https://www.youtube.com/watch?v=v8kobQSd8C8",
    latitude: 4.3947,
    longitude: 18.5582,
    bpm: 120,
    sample: "/samples/latin-percussion/block1.wav",
  },
  {
    id: "seed-columbia-cubana",
    name: "Columbia Cubana",
    country: "Cuba",
    pattern: "010100101010",
    description: "Estilo de rumba cubana em compasso composto (12 pulsos).",
    youtube_url: "https://www.youtube.com/watch?v=Fsty4X2Blqc",
    latitude: 23.0411,
    longitude: -81.5775,
    bpm: 125,
    sample: "/samples/claves.wav",
  },
  {
    id: "seed-chakacha",
    name: "Danza Chakacha",
    country: "Quênia",
    pattern: "101010010100",
    description: "Ritmo e dança tradicional da costa suaíli do Quênia.",
    youtube_url: "https://www.youtube.com/watch?v=b3INIY66iew",
    latitude: -4.0435,
    longitude: 39.6682,
    bpm: 120,
    sample: "/samples/djembe2.wav",
  },
  {
    id: "seed-bo-diddley",
    name: "Bo Diddley (1955)",
    country: "Estados Unidos",
    pattern: "100101001010",
    description:
      "Batida icônica popularizada por Bo Diddley em 1955, derivada da clave afro-cubana.",
    youtube_url: "https://www.youtube.com/watch?v=lJj22Z006ec",
    latitude: 41.8781,
    longitude: -87.6298,
    bpm: 120,
    sample: "/samples/brazilian-percussion/snare.wav",
  },
  {
    id: "seed-adzogbo",
    name: "Adzogbo",
    country: "Gana (Ewe)",
    pattern: "101011010110",
    description: "Ritmo tradicional do povo Ewe em 12 pulsos.",
    youtube_url: "https://www.youtube.com/watch?v=7NUjDKOiyas",
    latitude: 6.1319,
    longitude: 0.9969,
    bpm: 125,
    sample: "/samples/latin-percussion/cowbell.wav",
  },
  {
    id: "seed-bambe",
    name: "Bambe",
    country: "Zimbábue",
    pattern: "101010110101",
    description: "Linha-guia assimétrica de 12 pulsos do Zimbábue.",
    youtube_url: "https://www.youtube.com/watch?v=6EYv9-tQdUM",
    latitude: -17.8252,
    longitude: 31.0335,
    bpm: 120,
    sample: "/samples/brazilian-percussion/agogo1.wav",
  },
  {
    id: "seed-malfuf",
    name: "Malfuf",
    country: "Pérsia (Séc. IX)",
    pattern: "10010010",
    description: "Ritmo árabe/persa clássico em 8 pulsos (3+3+2).",
    youtube_url: "https://www.youtube.com/watch?v=l85_t52sD4Q",
    latitude: 32.6546,
    longitude: 51.668,
    bpm: 120,
    sample: "/samples/djembe1.wav",
  },
  {
    id: "seed-tango",
    name: "Tango",
    country: "Argentina",
    pattern: "10010010",
    description: "Base rítmica habanera/tresillo do Tango portenho.",
    youtube_url: "https://www.youtube.com/watch?v=VTPec8z5vdY",
    latitude: -34.6037,
    longitude: -58.3816,
    bpm: 115,
    sample: "/samples/latin-percussion/block2.wav",
  },
  {
    id: "seed-milonga",
    name: "Milonga",
    country: "Uruguai",
    pattern: "10010010",
    description: "Padrão 3+3+2 da Milonga rio-platense.",
    youtube_url: "https://www.youtube.com/watch?v=Bb9rif4mC8M",
    latitude: -34.9011,
    longitude: -56.1645,
    bpm: 120,
    sample: "/samples/latin-percussion/block2.wav",
  },
  {
    id: "seed-capoeira-angola",
    name: "Capoeira Angola",
    country: "Brasil",
    pattern: "10101000",
    description: "Toque tradicional da Capoeira Angola na Bahia.",
    youtube_url: "https://www.youtube.com/watch?v=KcUHf2FnLlY",
    latitude: -12.9714,
    longitude: -38.5014,
    bpm: 110,
    sample: "/samples/berimbau1.wav",
  },
  {
    id: "seed-ayoub",
    name: "Aiúb Lento",
    country: "Mundo Árabe",
    pattern: "1010100",
    description: "Ritmo cíclico tradicional árabe.",
    youtube_url: "https://www.youtube.com/watch?v=IE-hu0znYwY",
    latitude: 30.0444,
    longitude: 31.2357,
    bpm: 105,
    sample: "/samples/djembe3.wav",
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
    name: "Clave do Son (16 pulsos)",
    description:
      "Do tratado circular de Bagdá (1289) à Clave do Son Cubano e Bo Diddley.",
    entryIds: ["seed-al-thaqil-al-awwal", "seed-son-cubano", "seed-bo-diddley"],
  },
  {
    id: "seed-route-12-8",
    name: "Rota 12/8 Afro-Atlântica",
    description: "Linhas-guia em 12 pulsos pela África e Cuba.",
    entryIds: [
      "seed-chakacha",
      "seed-bambe",
      "seed-pigmeu-aka",
      "seed-kpalongo",
      "seed-adzogbo",
      "seed-columbia-cubana",
    ],
  },
];

async function main() {
  console.log("Seeding map entries and routes...");

  for (const entry of INITIAL_ENTRIES) {
    await db
      .insertInto("map_entries")
      .values(entry)
      .onConflict((oc) => oc.column("id").doNothing())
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
      .onConflict((oc) => oc.column("id").doNothing())
      .execute();

    for (let i = 0; i < route.entryIds.length; i++) {
      await db
        .insertInto("map_route_entries")
        .values({
          route_id: route.id,
          entry_id: route.entryIds[i],
          position: i,
        })
        .onConflict((oc) => oc.columns(["route_id", "entry_id"]).doNothing())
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
