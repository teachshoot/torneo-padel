import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export default async (req) => {
  const store = getStore({ name: "torneo-padel", consistency: "strong" });

  if (req.method === "GET") {
    const saved = await store.get("state", { type: "json" });
    return json(saved || { rev: 0, state: null });
  }

  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "JSON no válido" }, 400); }

    const PIN = (globalThis.Netlify?.env?.get("ADMIN_PIN")) ?? process.env.ADMIN_PIN;
    if (!PIN) return json({ error: "Falta la variable ADMIN_PIN en Netlify" }, 500);
    if (String(body.pin || "") !== String(PIN)) return json({ error: "PIN incorrecto" }, 401);
    if (body.check) return json({ ok: true });

    const st = body.state;
    if (!st || !Array.isArray(st.players) || !Array.isArray(st.rounds) || typeof st.scores !== "object")
      return json({ error: "Estado no válido" }, 400);
    if (JSON.stringify(st).length > 100000) return json({ error: "Demasiado grande" }, 413);

    const saved = (await store.get("state", { type: "json" })) || { rev: 0 };
    if ((body.rev ?? 0) !== saved.rev) return json({ error: "Hay cambios más recientes", rev: saved.rev }, 409);

    const rev = saved.rev + 1;
    await store.setJSON("state", { rev, state: st, updatedAt: new Date().toISOString() });
    return json({ ok: true, rev });
  }

  return json({ error: "Método no permitido" }, 405);
};

export const config = { path: "/api/state" };
