const PING_PATH = "/rest/v1/rpc/ping";

function readEnv(name) {
  const fromNetlify = globalThis.Netlify?.env?.get?.(name);
  if (typeof fromNetlify === "string" && fromNetlify.length > 0) {
    return fromNetlify;
  }

  const fromProcess = process.env[name];
  if (typeof fromProcess === "string" && fromProcess.length > 0) {
    return fromProcess;
  }

  return undefined;
}

export default async function keepSupabaseAlive() {
  const url = readEnv("VITE_SUPABASE_URL");
  const key = readEnv("VITE_SUPABASE_ANON_KEY");

  if (!url || !key) {
    throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY");
  }

  const endpoint = `${url.replace(/\/$/, "")}${PING_PATH}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(
      `Supabase ping failed with status ${response.status}: ${detail}`
    );
  }

  console.log(`ShareSplit keep-alive ok at ${new Date().toISOString()}`);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

export const config = {
  schedule: "0 8,14,20 * * *",
};
