import { afterEach, describe, expect, it, vi } from "vitest";
import keepSupabaseAlive, {
  config,
} from "../../netlify/functions/keep-supabase-alive.js";

describe("keep-supabase-alive", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts to rpc/ping three times a day", async () => {
    expect(config.schedule).toBe("0 8,14,20 * * *");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "alive" }), { status: 200 })
    );
    vi.stubGlobal("Netlify", {
      env: {
        get: (name: string) =>
          name === "VITE_SUPABASE_URL"
            ? "https://example.supabase.co/"
            : "anon-key",
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await keepSupabaseAlive();

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.supabase.co/rest/v1/rpc/ping");
    expect(init.method).toBe("POST");
    expect(init.headers.apikey).toBe("anon-key");
    expect(init.headers.Authorization).toBe("Bearer anon-key");
    expect(init.body).toBe("{}");
  });

  it("fails when the database does not accept the ping", async () => {
    vi.stubGlobal("Netlify", {
      env: { get: () => "present" },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("missing", { status: 404 }))
    );

    await expect(keepSupabaseAlive()).rejects.toThrow(/status 404/);
  });

  it("fails before calling the network when credentials are missing", async () => {
    vi.stubGlobal("Netlify", { env: { get: () => undefined } });
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(keepSupabaseAlive()).rejects.toThrow(/Missing VITE_SUPABASE_URL/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
