import { db } from "../app/db/connection";

const OFFICIAL_BLOG_ID = "official-polymatic-blog";
const TOUSSAINT_POST_ID = "seed-post-toussaint-euclidean-2005";
const TOUSSAINT_POST_SLUG =
  "the-euclidean-algorithm-generates-traditional-musical-rhythms";

const TOUSSAINT_MDX_CONTENT = `<Callout title="Sobre este documento interativo">
  Adaptação interativa em português do artigo clássico de **Godfried Toussaint** (McGill University, Bridges Banff 2005): *"The Euclidean Algorithm Generates Traditional Musical Rhythms"*. Clique em **Ouvir**, gire o controle de **Rotação** ou abra qualquer exemplo diretamente no sequenciador do Polymatic.
</Callout>

## 1. Introdução

O que ritmos tradicionais africanos, aceleradores de partículas nucleares (Spallation Neutron Source), combinatória de palavras na ciência da computação e um algoritmo escrito por Euclides por volta de 300 a.C. têm em comum?

A resposta curta é: **padrões distribuídos da maneira mais uniforme possível**.

Desde Pitágoras, matemática e música sempre estiveram profundamente conectadas — porém quase sempre no domínio das alturas, intervalos e escalas. O ritmo, historicamente, recebeu bem menos atenção matemática. Em 2005, Godfried Toussaint mostrou que o algoritmo de Euclides gera, de forma direta e elegante, uma família inteira de linhas-guia (*timelines* / ostinatos) presentes nas músicas tradicionais do mundo inteiro, especialmente na África Subsaariana e nas Américas.

---

## 2. O Algoritmo de Bjorklund (Aceleradores de Nêutrons)

Antes de chegar à música, o problema foi formulado por **E. Bjorklund (2003)** para sistemas de temporização de aceleradores de partículas em Los Alamos: dado um ciclo dividido em \`n\` intervalos de tempo e \`k < n\` pulsos, como distribuir os \`k\` pulsos o mais uniformemente possível entre os \`n\` intervalos?

Representando pulsos por \`1\` e silêncios por \`0\`, quando \`k\` divide \`n\` exatamente (como \`k = 4\` e \`n = 16\`), a solução é imediata: \`[1000100010001000]\`. O caso realmente interessante surge quando \`k\` e \`n\` são primos entre si — como no exemplo clássico de Bjorklund, **E(5, 13)**.

Use o simulador abaixo para percorrer cada iteração do algoritmo (ou testar seus próprios valores de \`k\` e \`n\`):

<BjorklundStepper pulses={5} steps={13} bpm={130} sample="claves" />

A cada etapa, o algoritmo distribui os blocos do resto sobre os blocos da cabeça até que reste apenas um bloco no resto (ou nenhum zero). Como o ritmo é **cíclico**, Bjorklund observa que o ponto de parada não altera a estrutura circular do padrão.

---

## 3. A Conexão com o Algoritmo de Euclides

No Livro VII dos *Elementos*, Euclides descreveu o método de subtrações sucessivas para calcular o máximo divisor comum entre dois inteiros \`m\` e \`k\`. Para \`m = 8\` zeros e \`k = 5\` uns (totalizando \`n = 13\` passos):

\`\`\`text
8 = (1)(5) + 3
5 = (1)(3) + 2
3 = (1)(2) + 1
2 = (1)(2) + 0   →  mdc(8, 5) = 1
\`\`\`

Os restos sucessivos (\`3 → 2 → 1\`) espelham exatamente a quantidade de blocos restantes em cada etapa do algoritmo de Bjorklund! Por isso Toussaint batizou os padrões resultantes de **Ritmos Euclidianos**, denotados por **E(k, n)** — onde \`k\` é o número de ataques e \`n\` o número total de passos.

---

## 4. Ritmos Euclidianos na Música Tradicional do Mundo

Na musicologia é comum trocar \`1\` e \`0\` por **notação de caixa** (\`x\` para ataque, \`.\` para silêncio) e representar o ritmo como um **polígono inscrito em um círculo**, com o tempo girando no sentido horário a partir do passo \`0\`. Os comprimentos das arestas formam o **vetor de intervalos entre ataques** — por exemplo, \`(332)\` para o Tresillo.

### Tresillo E(3, 8) e Cinquillo E(5, 8) — Figura 1 do artigo

Dois dos padrões mais influentes do planeta emergem diretamente de \`n = 8\`:
- **E(3, 8) = [x . . x . . x .] = (332)** — o **Tresillo** cubano (também conhecido como *Habanera*, base do rockabilly dos anos 1950 como *Hound Dog* de Elvis Presley, toque do sino *atoke* na dança *Sohu* do povo Ewe de Gana, e a primeira metade da Clave do Son).
- **E(5, 8) = [x . x x . x x .] = (21212)** — o **Cinquillo** cubano, amplamente usado no jazz, no rockabilly e na música tradicional da África Ocidental.

<RhythmRow>
  <RhythmPlayer pulses={3} steps={8} bpm={120} sample="claves" label="E(3,8) — Tresillo" subtitle="Cuba, África Ocidental, Habanera" />
  <RhythmPlayer pulses={5} steps={8} bpm={120} sample="agogo1" label="E(5,8) — Cinquillo" subtitle="Cuba, Jazz, África Ocidental" />
</RhythmRow>

Ouça o Tresillo e o Cinquillo sobrepostos em polirritmia:

<PolyrhythmPlayer label="Tresillo E(3,8) + Cinquillo E(5,8)" bpm={115} channels='[{"pulses":3,"steps":8,"sample":"claves","label":"E(3,8) Tresillo"},{"pulses":5,"steps":8,"sample":"agogo1","label":"E(5,8) Cinquillo"}]' />

### Catálogo de Ritmos Euclidianos pelo Mundo

Explore os principais padrões catalogados por Toussaint na Seção 4 — experimente girar o controle **Rotação** para descobrir variações tradicionais que pertencem ao mesmo *colar rítmico*:

<RhythmRow>
  <RhythmPlayer pulses={4} steps={12} bpm={120} sample="eclap" label="E(4,12) — Fandango" subtitle="Palmas do Flamenco (Espanha, 12/8)" />
  <RhythmPlayer pulses={2} steps={3} bpm={115} sample="conga2" label="E(2,3) — Swing Tumbao" subtitle="Conga afro-cubana e Cueca (6/8)" />
  <RhythmPlayer pulses={2} steps={5} offset={2} bpm={125} sample="snare" label="E(2,5) — Khafif-e-ramal / Take Five" subtitle="Pérsia (séc. XIII) e Dave Brubeck" />
  <RhythmPlayer pulses={3} steps={4} bpm={110} sample="conga4" label="E(3,4) — Cumbia / Calypso" subtitle="Colômbia, Trinidad e Pérsia" />
  <RhythmPlayer pulses={3} steps={7} bpm={120} sample="block2" label="E(3,7) — Ruchenitza / Money" subtitle="Dança folclórica búlgara e Pink Floyd" />
  <RhythmPlayer pulses={4} steps={9} bpm={120} sample="djembe1" label="E(4,9) — Aksak" subtitle="Turquia e Rondo a la Turk" />
  <RhythmPlayer pulses={5} steps={12} bpm={120} sample="eclap" label="E(5,12) — Palmas Venda" subtitle="Canção infantil da África do Sul" />
  <RhythmPlayer pulses={5} steps={16} offset={6} bpm={125} sample="claves" label="E(5,16) — Bossa-Nova" subtitle="Colar da Bossa-Nova (Brasil)" />
  <RhythmPlayer pulses={7} steps={16} offset={14} bpm={115} sample="tamborim1" label="E(7,16) — Samba" subtitle="Colar do Samba (Brasil)" />
</RhythmRow>

---

## 5. Colares Rítmicos (Necklaces) e Rotações — Figuras 2 e 3

Quando um ritmo é obtido pela rotação circular de outro, dizemos que ambos pertencem ao **mesmo colar rítmico** (*rhythm necklace*): a geometria do polígono é idêntica, mudando apenas qual vértice ocupa o passo \`0\`.

Um dos exemplos mais belos do artigo (Figura 3) é o **Bembé E(7, 12)**, linha-guia fundamental da África Ocidental e de Cuba. Girando o mesmo polígono:
- **Rotação 0:** Sino *Bembé* (África Ocidental / Mpre Ashanti) — \`(2122122)\`
- **Rotação 1:** Padrão de palmas da África Ocidental — \`(1221222)\`
- **Rotação 7:** Ritmo *Tambú* de Curaçao — \`(2221221)\`

<RhythmRow>
  <RhythmPlayer pulses={7} steps={12} offset={0} bpm={120} sample="agogo1" label="Bembé — ρ⁰" subtitle="África Ocidental (Mpre Ashanti)" />
  <RhythmPlayer pulses={7} steps={12} offset={1} bpm={120} sample="eclap" label="Palmas — ρ¹" subtitle="África Ocidental (rotação +1)" />
  <RhythmPlayer pulses={7} steps={12} offset={7} bpm={120} sample="cowbell" label="Tambú — ρ⁷" subtitle="Curaçao (rotação +7)" />
</RhythmRow>

E na África Central, os **Pigmeus Aka** levam o mesmo princípio para ciclos de 24 pulsos, como **E(11, 24)** e **E(13, 24)**:

<PolyrhythmPlayer label="Pigmeus Aka — E(11,24) e E(13,24)" bpm={115} channels='[{"pulses":11,"steps":24,"sample":"block1","label":"E(11,24) Aka"},{"pulses":13,"steps":24,"sample":"agogo2","label":"E(13,24) Upper Sangha"}]' />

---

## 6. Strings Euclidianas, Reversão R(P) e Conclusões

Na Seção 5, Toussaint compara os ritmos euclidianos com as **strings euclidianas** (Ellis et al., 2003), analisando seus vetores de intervalos \`P = (p₀, p₁, ..., pₙ₋₁)\` e suas reversões (espelhamentos) \`R(P)\`. Ele descobre uma divisão surpreendente em **três famílias culturais**:

| Grupo matemático | Exemplos | Onde predominam |
| --- | --- | --- |
| **Strings Euclidianas** | \`E(2,5)\`, \`E(3,7)\`, \`E(4,9)\`, \`E(5,11)\`, \`E(5,16)\` | Música clássica, jazz, Bálcãs, Turquia, Pérsia (raros na África) |
| **Strings Euclidianas Reversas** | \`E(2,3)\`, \`E(3,4)\`, \`E(3,8)\`, \`E(5,12)\`, \`E(7,16)\`, \`E(11,24)\` | Apelo universal — África, Américas, Mundo Árabe, Europa |
| **Nem Euclidianas nem Reversas** | \`E(5,8)\`, \`E(7,12)\`, \`E(9,16)\`, \`E(13,24)\` | Uso característico da África Subsaariana e diáspora afro-americana |

<Callout title="Referência original">
  Godfried T. Toussaint, *"The Euclidean Algorithm Generates Traditional Musical Rhythms"*, Proceedings of BRIDGES: Mathematical Connections in Art, Music, and Science, Banff, Alberta, Canada, 2005, pp. 47–56.
</Callout>
`;

async function main() {
  console.log("Seeding official blog and Toussaint interactive paper...");

  await db
    .insertInto("blogs")
    .values({
      id: OFFICIAL_BLOG_ID,
      slug: "blog",
      title: "Blog Oficial do Polymatic",
      description:
        "Estudos interativos, artigos e aulas sobre ritmos euclidianos, polirritmia e geometria musical.",
      user_id: null,
      is_official: true,
    })
    .onConflict((oc) => oc.column("slug").doNothing())
    .execute();

  const officialBlog = await db
    .selectFrom("blogs")
    .select("id")
    .where("slug", "=", "blog")
    .executeTakeFirstOrThrow();

  await db
    .insertInto("blog_posts")
    .values({
      id: TOUSSAINT_POST_ID,
      blog_id: officialBlog.id,
      author_id: null,
      slug: TOUSSAINT_POST_SLUG,
      title: "O Algoritmo de Euclides Gera Ritmos Musicais Tradicionais",
      subtitle:
        "Versão interativa em português do artigo clássico de Godfried Toussaint (Banff, 2005) — visualize os polígonos, teste rotações e ouça cada ritmo no navegador.",
      content: TOUSSAINT_MDX_CONTENT,
      published: true,
      published_at: new Date(),
    })
    .onConflict((oc) =>
      oc.columns(["blog_id", "slug"]).doUpdateSet({
        title: "O Algoritmo de Euclides Gera Ritmos Musicais Tradicionais",
        subtitle:
          "Versão interativa em português do artigo clássico de Godfried Toussaint (Banff, 2005) — visualize os polígonos, teste rotações e ouça cada ritmo no navegador.",
        content: TOUSSAINT_MDX_CONTENT,
        published: true,
        updated_at: new Date(),
      })
    )
    .execute();

  console.log(
    `Seeded official post at /blog/${TOUSSAINT_POST_SLUG}`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error("Blog seed failed:", error);
  process.exit(1);
});
