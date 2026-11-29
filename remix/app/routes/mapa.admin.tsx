import type {
  ActionFunctionArgs,
  LoaderFunctionArgs,
  MetaFunction,
} from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Form,
  Link,
  isRouteErrorResponse,
  useActionData,
  useLoaderData,
  useNavigation,
  useRouteError,
} from "@remix-run/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  TrashIcon,
  PencilIcon,
  ArrowLeftIcon,
  PlusIcon,
  ShieldCheckIcon,
  MapIcon,
} from "@heroicons/react/16/solid";
import { Button } from "~/components/button";
import { CircularPattern } from "~/components/CircularPattern";
import { instruments } from "~/framework/instruments";
import { parsePatternInput, resolvePattern } from "~/framework/patterns";
import {
  createMapEntry,
  createMapRoute,
  deleteMapEntry,
  deleteMapRoute,
  getMapEntries,
  getMapRoutes,
  updateMapEntry,
  validateMapEntryInput,
} from "~/services/map.server";
import {
  listUsers,
  requireAdmin,
  requireCartographerOrAdmin,
  updateUserRoles,
} from "~/services/session.server";

export const meta: MetaFunction = () => {
  return [{ title: "Administração do Mapa - Polymatic" }];
};

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await requireCartographerOrAdmin(request);

  const [entries, routes, users] = await Promise.all([
    getMapEntries(),
    getMapRoutes(),
    user.is_admin ? listUsers() : Promise.resolve([]),
  ]);

  return json({
    user,
    entries,
    routes,
    users,
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "createEntry" || intent === "updateEntry") {
    const user = await requireCartographerOrAdmin(request);
    const validated = validateMapEntryInput({
      name: formData.get("name"),
      country: formData.get("country"),
      pattern: formData.get("pattern"),
      description: formData.get("description"),
      youtube_url: formData.get("youtube_url"),
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      bpm: formData.get("bpm"),
      sample: formData.get("sample"),
    });

    if (!validated.ok) {
      return json(
        { error: validated.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    if (intent === "createEntry") {
      await createMapEntry(validated.data, user.id);
      return json({
        error: null,
        success: "Entrada adicionada ao mapa.",
        completedIntent: "createEntry",
      });
    }

    const id = formData.get("id");
    if (typeof id !== "string" || !id) {
      return json(
        {
          error: "ID da entrada é obrigatório.",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    const updated = await updateMapEntry(id, validated.data);
    if (!updated) {
      return json(
        {
          error: "Entrada não encontrada.",
          success: null,
          completedIntent: null,
        },
        { status: 404 }
      );
    }

    return json({
      error: null,
      success: "Entrada atualizada.",
      completedIntent: "updateEntry",
    });
  }

  if (intent === "deleteEntry") {
    await requireCartographerOrAdmin(request);
    const id = formData.get("id");
    if (typeof id !== "string" || !id) {
      return json(
        {
          error: "ID da entrada é obrigatório.",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    const deleted = await deleteMapEntry(id);
    if (!deleted) {
      return json(
        {
          error: "Entrada não encontrada.",
          success: null,
          completedIntent: null,
        },
        { status: 404 }
      );
    }

    return json({
      error: null,
      success: "Entrada removida do mapa.",
      completedIntent: "deleteEntry",
    });
  }

  if (intent === "createRoute") {
    const user = await requireCartographerOrAdmin(request);
    const name = formData.get("name");
    const description = formData.get("description");
    const entryIds = formData
      .getAll("entryIds")
      .filter((v): v is string => typeof v === "string" && v.length > 0);

    if (typeof name !== "string" || !name.trim()) {
      return json(
        {
          error: "Nome da rota é obrigatório.",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    const result = await createMapRoute(
      name,
      typeof description === "string" ? description : null,
      entryIds,
      user.id
    );

    if (!result.ok) {
      return json(
        { error: result.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    return json({
      error: null,
      success: "Rota criada com sucesso.",
      completedIntent: "createRoute",
    });
  }

  if (intent === "deleteRoute") {
    await requireCartographerOrAdmin(request);
    const id = formData.get("id");
    if (typeof id !== "string" || !id) {
      return json(
        {
          error: "ID da rota é obrigatório.",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    const deleted = await deleteMapRoute(id);
    if (!deleted) {
      return json(
        {
          error: "Rota não encontrada.",
          success: null,
          completedIntent: null,
        },
        { status: 404 }
      );
    }

    return json({
      error: null,
      success: "Rota removida.",
      completedIntent: "deleteRoute",
    });
  }

  if (intent === "updateUserRoles") {
    const admin = await requireAdmin(request);
    const targetUserId = formData.get("userId");
    const isAdmin = formData.get("is_admin") === "on";
    const isCartographer = formData.get("is_cartographer") === "on";

    if (typeof targetUserId !== "string" || !targetUserId) {
      return json(
        { error: "Usuário inválido.", success: null, completedIntent: null },
        { status: 400 }
      );
    }

    const result = await updateUserRoles(
      targetUserId,
      { is_admin: isAdmin, is_cartographer: isCartographer },
      admin.id
    );

    if (!result.ok) {
      return json(
        { error: result.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    return json({
      error: null,
      success: "Permissões atualizadas.",
      completedIntent: "updateUserRoles",
    });
  }

  return json(
    { error: "Ação desconhecida.", success: null, completedIntent: null },
    { status: 400 }
  );
}

type TabKey = "entries" | "routes" | "users";

export default function MapaAdminPage() {
  const { user, entries, routes, users } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  const [tab, setTab] = useState<TabKey>("entries");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Entry form controlled state (allows quick edit & live circular preview)
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [patternInput, setPatternInput] = useState("10010010");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [bpm, setBpm] = useState("120");
  const [sample, setSample] = useState(
    "/samples/brazilian-percussion/agogo1.wav"
  );
  const [description, setDescription] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");

  // Ordered entry selection for creating routes
  const [selectedRouteEntries, setSelectedRouteEntries] = useState<string[]>([]);
  const routeFormRef = useRef<HTMLFormElement>(null);

  const previewPattern = useMemo(() => {
    try {
      return resolvePattern(parsePatternInput(patternInput.trim())).join("");
    } catch {
      return "";
    }
  }, [patternInput]);

  const resetEntryForm = () => {
    setEditingId(null);
    setName("");
    setCountry("");
    setPatternInput("10010010");
    setLatitude("");
    setLongitude("");
    setBpm("120");
    setSample("/samples/brazilian-percussion/agogo1.wav");
    setDescription("");
    setYoutubeUrl("");
  };

  // Reset forms only after server confirms success
  useEffect(() => {
    if (
      actionData?.completedIntent === "createEntry" ||
      actionData?.completedIntent === "updateEntry"
    ) {
      resetEntryForm();
    } else if (actionData?.completedIntent === "createRoute") {
      setSelectedRouteEntries([]);
      routeFormRef.current?.reset();
    }
  }, [actionData]);

  // Drop deleted entries from route selection
  useEffect(() => {
    const validIds = new Set(entries.map((e) => e.id));
    setSelectedRouteEntries((prev) => prev.filter((id) => validIds.has(id)));
  }, [entries]);

  const startEditing = (entry: (typeof entries)[number]) => {
    setEditingId(entry.id);
    setName(entry.name);
    setCountry(entry.country);
    setPatternInput(entry.pattern);
    setLatitude(String(entry.latitude));
    setLongitude(String(entry.longitude));
    setBpm(String(entry.bpm));
    setSample(entry.sample);
    setDescription(entry.description ?? "");
    setYoutubeUrl(entry.youtube_url ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleRouteEntry = (entryId: string) => {
    setSelectedRouteEntries((prev) =>
      prev.includes(entryId)
        ? prev.filter((id) => id !== entryId)
        : [...prev, entryId]
    );
  };

  const entryById = useMemo(
    () => new Map(entries.map((e) => [e.id, e])),
    [entries]
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/mapa"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Voltar ao mapa
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Administração do Mapa
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
            <span>{user.name}</span>
            {user.is_admin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-900/60 px-2 py-0.5 text-red-200">
                <ShieldCheckIcon className="h-3 w-3" />
                Admin
              </span>
            )}
            {user.is_cartographer && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-zinc-200">
                <MapIcon className="h-3 w-3" />
                Cartógrafo
              </span>
            )}
          </div>
        </div>
      </div>

      {actionData?.error && (
        <div className="mb-4 rounded-lg border border-red-800 bg-red-950/70 px-4 py-3 text-sm text-red-200">
          {actionData.error}
        </div>
      )}

      {actionData?.success && (
        <div className="mb-4 rounded-lg border border-emerald-800 bg-emerald-950/70 px-4 py-3 text-sm text-emerald-200">
          {actionData.success}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex gap-2 border-b border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("entries")}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
            tab === "entries"
              ? "border-[#cc2c11] text-white"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Entradas ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("routes")}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
            tab === "routes"
              ? "border-[#cc2c11] text-white"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Rotas ({routes.length})
        </button>
        {user.is_admin && (
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
              tab === "users"
                ? "border-[#cc2c11] text-white"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Usuários e Permissões ({users.length})
          </button>
        )}
      </div>

      {/* TAB 1: Map Entries */}
      {tab === "entries" && (
        <div className="space-y-8">
          <Form
            method="post"
            className="rounded-xl border border-zinc-800 bg-zinc-950 p-6"
          >
            <input
              type="hidden"
              name="intent"
              value={editingId ? "updateEntry" : "createEntry"}
            />
            {editingId && <input type="hidden" name="id" value={editingId} />}

            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "Editar entrada" : "Nova entrada no mapa"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetEntryForm}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-[1fr_140px]">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Nome do ritmo *
                  </label>
                  <input
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Clave do Son Cubano"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    País / Região *
                  </label>
                  <input
                    name="country"
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Ex.: Cuba"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Padrão (binário ou euclidiano) *
                  </label>
                  <input
                    name="pattern"
                    type="text"
                    required
                    value={patternInput}
                    onChange={(e) => setPatternInput(e.target.value)}
                    placeholder="10010010 ou 3,8"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      BPM
                    </label>
                    <input
                      name="bpm"
                      type="number"
                      min={1}
                      max={5000}
                      value={bpm}
                      onChange={(e) => setBpm(e.target.value)}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Instrumento
                    </label>
                    <select
                      name="sample"
                      value={sample}
                      onChange={(e) => setSample(e.target.value)}
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                    >
                      {instruments.map((inst) => (
                        <option key={inst.name} value={inst.path}>
                          {inst.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Latitude (-90 a 90) *
                  </label>
                  <input
                    name="latitude"
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="Ex.: -12.9714"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400">
                    Longitude (-180 a 180) *
                  </label>
                  <input
                    name="longitude"
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="Ex.: -38.5014"
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    URL do YouTube (opcional)
                  </label>
                  <input
                    name="youtube_url"
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    Descrição / contexto histórico (opcional)
                  </label>
                  <textarea
                    name="description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Contexto histórico, origem ou curiosidades do ritmo..."
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                  />
                </div>
              </div>

              {/* Live circular preview */}
              <div className="flex flex-col items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                {previewPattern ? (
                  <>
                    <CircularPattern pattern={previewPattern} size={110} />
                    <span className="mt-2 break-all text-center font-mono text-[11px] text-zinc-400">
                      {previewPattern}
                    </span>
                  </>
                ) : (
                  <span className="text-center text-xs text-red-400">
                    Padrão inválido
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting || !previewPattern}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium"
              >
                <PlusIcon className="h-4 w-4" />
                {editingId ? "Salvar alterações" : "Adicionar ao mapa"}
              </Button>
            </div>
          </Form>

          {/* Existing entries list */}
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">
              Entradas cadastradas
            </h2>
            {entries.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nenhuma entrada cadastrada ainda.
              </p>
            ) : (
              <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div className="flex items-center gap-4">
                      <CircularPattern
                        pattern={entry.pattern}
                        size={56}
                        className="shrink-0"
                      />
                      <div>
                        <p className="font-medium text-white">
                          {entry.name}{" "}
                          <span className="text-xs font-normal text-zinc-400">
                            · {entry.country}
                          </span>
                        </p>
                        <p className="font-mono text-xs text-red-400">
                          {entry.pattern}{" "}
                          <span className="text-zinc-500">
                            ({entry.bpm} BPM · {entry.latitude.toFixed(3)},{" "}
                            {entry.longitude.toFixed(3)})
                          </span>
                        </p>
                        {entry.author_name && (
                          <p className="text-[11px] text-zinc-500">
                            Adicionado por {entry.author_name}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(entry)}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-500 hover:text-white"
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                        Editar
                      </button>

                      <Form
                        method="post"
                        onSubmit={(e) => {
                          if (
                            !confirm(
                              `Remover "${entry.name}" do mapa permanentemente?`
                            )
                          ) {
                            e.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="intent" value="deleteEntry" />
                        <input type="hidden" name="id" value={entry.id} />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-md bg-red-900/60 px-2.5 py-1.5 text-xs text-red-200 hover:bg-red-800"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Remover
                        </button>
                      </Form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Routes */}
      {tab === "routes" && (
        <div className="space-y-8">
          <Form
            ref={routeFormRef}
            method="post"
            className="rounded-xl border border-zinc-800 bg-zinc-950 p-6"
          >
            <input type="hidden" name="intent" value="createRoute" />
            {selectedRouteEntries.map((entryId) => (
              <input
                key={entryId}
                type="hidden"
                name="entryIds"
                value={entryId}
              />
            ))}

            <h2 className="mb-4 text-lg font-semibold text-white">Nova rota</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-400">
                  Nome da rota *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="Ex.: Rota do Tresillo"
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400">
                  Descrição (opcional)
                </label>
                <input
                  name="description"
                  type="text"
                  placeholder="Breve descrição da rota..."
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-zinc-400">
                Clique nas entradas na ordem do trajeto (mínimo 2):
              </p>
              <div className="flex flex-wrap gap-2">
                {entries.map((entry) => {
                  const idx = selectedRouteEntries.indexOf(entry.id);
                  const selected = idx !== -1;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => toggleRouteEntry(entry.id)}
                      className={`rounded-full px-3 py-1 text-xs transition ${
                        selected
                          ? "bg-[#cc2c11] text-white"
                          : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {selected ? `${idx + 1}. ` : ""}
                      {entry.name} ({entry.country})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting || selectedRouteEntries.length < 2}
                className="rounded-md px-4 py-2 text-sm font-medium"
              >
                Criar rota
              </Button>
            </div>
          </Form>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">
              Rotas cadastradas
            </h2>
            {routes.length === 0 ? (
              <p className="text-sm text-zinc-500">Nenhuma rota cadastrada.</p>
            ) : (
              <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {routes.map((route) => (
                  <div
                    key={route.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div>
                      <p className="font-medium text-white">{route.name}</p>
                      {route.description && (
                        <p className="text-xs text-zinc-400">
                          {route.description}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-zinc-500">
                        {route.entryIds
                          .map((id) => entryById.get(id)?.name)
                          .filter(Boolean)
                          .join(" → ")}
                      </p>
                    </div>

                    <Form
                      method="post"
                      onSubmit={(e) => {
                        if (!confirm(`Remover a rota "${route.name}"?`)) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="intent" value="deleteRoute" />
                      <input type="hidden" name="id" value={route.id} />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-md bg-red-900/60 px-2.5 py-1.5 text-xs text-red-200 hover:bg-red-800"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        Remover
                      </button>
                    </Form>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: User Roles (Admins Only) */}
      {tab === "users" && user.is_admin && (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div className="border-b border-zinc-800 px-5 py-4">
            <h2 className="text-lg font-semibold text-white">
              Usuários e Permissões
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Admins gerenciam usuários e o mapa. Cartógrafos podem adicionar,
              editar e remover entradas e rotas do mapa.
            </p>
          </div>

          <div className="divide-y divide-zinc-800">
            {users.map((u) => {
              const isSelf = u.id === user.id;
              return (
                <Form
                  key={u.id}
                  method="post"
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <input type="hidden" name="intent" value="updateUserRoles" />
                  <input type="hidden" name="userId" value={u.id} />

                  <div>
                    <p className="font-medium text-white">
                      {u.name}{" "}
                      {isSelf && (
                        <span className="text-xs text-zinc-500">(você)</span>
                      )}
                    </p>
                    <p className="text-xs text-zinc-400">{u.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5">
                    <label className="inline-flex items-center gap-2 text-sm text-zinc-200">
                      <input
                        type="checkbox"
                        name="is_admin"
                        defaultChecked={u.is_admin}
                        disabled={isSelf}
                        className="h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-[#cc2c11]"
                      />
                      {isSelf && (
                        <input type="hidden" name="is_admin" value="on" />
                      )}
                      Admin
                    </label>

                    <label className="inline-flex items-center gap-2 text-sm text-zinc-200">
                      <input
                        type="checkbox"
                        name="is_cartographer"
                        defaultChecked={u.is_cartographer}
                        className="h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-[#cc2c11]"
                      />
                      Cartógrafo
                    </label>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-md px-3 py-1.5 text-xs font-medium"
                    >
                      Salvar
                    </Button>
                  </div>
                </Form>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const isForbidden = isRouteErrorResponse(error) && error.status === 403;

  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <h1 className="text-2xl font-bold text-white">
        {isForbidden ? "Acesso restrito" : "Erro ao carregar painel"}
      </h1>
      <p className="mt-3 text-sm text-zinc-400">
        {isForbidden
          ? "Você precisa ter permissão de administrador ou cartógrafo para acessar /mapa/admin."
          : "Ocorreu um erro inesperado."}
      </p>
      <Link
        to="/mapa"
        className="mt-6 inline-block rounded-md bg-[#cc2c11] px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
      >
        Voltar para o Mapa
      </Link>
    </div>
  );
}
