import http from "node:http";
import type { AddressInfo } from "node:net";
import { ApiClient, ApiError } from "../src/index";

interface Hit {
    method?: string;
    url?: string;
    body: string;
    contentType?: string;
}

let server: http.Server;
let baseUrl: string;
let hits: Hit[] = [];

beforeAll(async () => {
    server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
            const body = Buffer.concat(chunks).toString();
            hits.push({
                method: req.method,
                url: req.url,
                body,
                contentType: req.headers["content-type"],
            });
            const json = (status: number, data: unknown) => {
                res.writeHead(status, { "content-type": "application/json" });
                res.end(JSON.stringify(data));
            };
            const status = /^\/status\/(\d+)/.exec(req.url ?? "");
            if (status) return json(Number(status[1]), {});
            if (req.url?.startsWith("/stalled")) {
                // Headers arrive, the body never finishes
                const code = req.url.includes("error") ? 500 : 200;
                res.writeHead(code, { "content-type": "application/json" });
                res.write("{");
                return;
            }
            if (req.url?.startsWith("/hang")) return;
            json(200, {
                url: req.url,
                body,
                user: req.headers["x-user"] ?? null,
            });
        });
    });
    await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve)
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
    hits = [];
});

const settle = (promise: Promise<unknown>) =>
    promise.then(
        () => {
            throw new Error("Expected the request to fail");
        },
        (error) => error
    );

describe("ApiClient batching", () => {
    const client = () => new ApiClient({ baseUrl, batch: { windowMs: 10 } });

    it("sends every POST that has a different body", async () => {
        const api = client();
        const results = await Promise.all([
            api.post<{ body: string }>("/x", { a: 1 }),
            api.post<{ body: string }>("/x", { a: 2 }),
        ]);
        expect(results.map((r) => r.body)).toEqual(['{"a":1}', '{"a":2}']);
        expect(hits).toHaveLength(2);
    });

    it("keeps requests with different searchParams apart", async () => {
        const api = client();
        const results = await Promise.all([
            api.get<{ url: string }>("/x", { searchParams: { id: 1 } }),
            api.get<{ url: string }>("/x", { searchParams: { id: 2 } }),
        ]);
        expect(results.map((r) => r.url)).toEqual(["/x?id=1", "/x?id=2"]);
    });

    it("never shares a response between requests with different headers", async () => {
        const api = client();
        const results = await Promise.all([
            api.get<{ user: string }>("/x", { headers: { "X-User": "ana" } }),
            api.get<{ user: string }>("/x", { headers: { "X-User": "leo" } }),
        ]);
        expect(results.map((r) => r.user)).toEqual(["ana", "leo"]);
    });

    it("sends every binary body", async () => {
        const api = client();
        await Promise.all([
            api.post("/x", new Uint8Array([65])),
            api.post("/x", new Uint8Array([66])),
        ]);
        expect(hits.map((h) => h.body).sort()).toEqual(["A", "B"]);
    });

    it("does not cancel a request because another caller aborted", async () => {
        const api = client();
        const controller = new AbortController();
        const cancelled = settle(api.get("/x", { signal: controller.signal }));
        const kept = api.get<{ url: string }>("/x");
        controller.abort();
        expect((await cancelled).name).toBe("AbortError");
        expect((await kept).url).toBe("/x");
    });

    it("still coalesces equal requests", async () => {
        const api = client();
        const options = () => ({
            searchParams: { id: 1 },
            headers: { "X-User": "ana" },
        });
        await Promise.all([api.get("/x", options()), api.get("/x", options())]);
        expect(hits).toHaveLength(1);
    });

    it("gives a custom keyFn the path with its query, and the body", async () => {
        const keys: string[] = [];
        const api = new ApiClient({
            baseUrl,
            batch: {
                windowMs: 10,
                keyFn: (url, init) => {
                    const key = `${init.method} ${url} ${String(init.body)}`;
                    keys.push(key);
                    return key;
                },
            },
        });
        await api.request("/x?a=1", {
            method: "POST",
            searchParams: { b: 2 },
            body: { c: 3 },
        });
        expect(keys).toHaveLength(1);
        expect(keys[0]).toMatch(
            /^POST http:\/\/127\.0\.0\.1:\d+\/x\?a=1&b=2 \{"c":3\}$/
        );
    });
});

describe("ApiClient body or options", () => {
    const send = async (value: Record<string, unknown>) => {
        await new ApiClient({ baseUrl }).post("/x", value);
        return hits[0].body;
    };

    it.each([
        ["only body", { body: { a: 1 } }],
        ["body and headers", { body: { a: 1 }, headers: { "X-A": "1" } }],
        ["body and timeoutMs", { body: { a: 1 }, timeoutMs: 1000 }],
        ["body and a real method", { body: { a: 1 }, method: "POST" }],
        [
            "body and signal",
            { body: { a: 1 }, signal: new AbortController().signal },
        ],
    ])("treats %s as options", async (_name, value) => {
        expect(await send(value)).toBe('{"a":1}');
    });

    it.each([
        ["a method field", { method: "card", amount: 5 }],
        ["only a method field", { method: "card" }],
        ["a mode field", { mode: "dark" }],
        ["a cache field", { cache: true, name: "x" }],
        ["a body field next to other data", { title: "Hi", body: "text" }],
        ["a headers field next to other data", { headers: ["a"], rows: 2 }],
        ["no fields", {}],
    ])("sends data with %s untouched", async (_name, value) => {
        expect(await send(value)).toBe(JSON.stringify(value));
    });
});

describe("ApiClient native bodies", () => {
    it("sends typed arrays as raw bytes", async () => {
        const api = new ApiClient({ baseUrl });
        await api.post("/x", new Uint8Array([65, 66]));
        await api.post("/x", { body: new Uint8Array([67]) });
        expect(hits.map((h) => h.body)).toEqual(["AB", "C"]);
        expect(hits[0].contentType).toBeUndefined();
    });

    it("sends URLSearchParams as a form", async () => {
        const api = new ApiClient({ baseUrl });
        await api.post("/x", new URLSearchParams({ a: "1", b: "x y" }));
        expect(hits[0].body).toBe("a=1&b=x+y");
        expect(hits[0].contentType).toMatch(
            /^application\/x-www-form-urlencoded/
        );
    });
});

describe("ApiClient circuit breaker", () => {
    const run = async (status: number, times: number) => {
        const api = new ApiClient({
            baseUrl,
            circuitBreaker: { failureThreshold: 2 },
        });
        for (let i = 0; i < times; i++) {
            await settle(api.get(`/status/${status}`, { skipRetry: true }));
        }
        return api.get("/x");
    };

    it.each([400, 401, 404, 422])("stays closed after %i", async (status) => {
        await expect(run(status, 5)).resolves.toBeDefined();
    });

    it.each([408, 429, 500, 503])("opens after %i", async (status) => {
        await expect(run(status, 2)).rejects.toThrow(/Circuit breaker is open/);
    });

    it("stays closed when the caller cancels", async () => {
        const api = new ApiClient({
            baseUrl,
            circuitBreaker: { failureThreshold: 1 },
        });
        await settle(api.get("/hang", { signal: AbortSignal.timeout(20) }));
        await expect(api.get("/x")).resolves.toBeDefined();
    });
});

describe("ApiClient timeout", () => {
    it.each(["/stalled", "/stalled/error"])(
        "covers the response body of %s",
        async (path) => {
            const api = new ApiClient({ baseUrl, timeoutMs: 60 });
            const error = await settle(api.get(path, { skipRetry: true }));
            expect(error).toBeInstanceOf(ApiError);
            expect(error).toMatchObject({ status: 408, isTimeout: true });
        },
        2000
    );
});

describe("ApiClient cancellation", () => {
    it("rejects with the native AbortError and does not retry", async () => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), 30);
        const error = await settle(
            new ApiClient({
                baseUrl,
                retryPolicy: { shouldRetry: () => true },
            }).get("/hang", { signal: controller.signal })
        );
        expect(error).toBe(controller.signal.reason);
        expect(error.name).toBe("AbortError");
        expect(hits).toHaveLength(1);
    });

    it("rejects with the caller's own reason", async () => {
        const reason = new Error("user left the page");
        const error = await settle(
            new ApiClient({ baseUrl }).get("/x", {
                signal: AbortSignal.abort(reason),
            })
        );
        expect(error).toBe(reason);
        expect(hits).toHaveLength(0);
    });

    it("stops waiting for the next retry", async () => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), 60);
        const started = Date.now();
        const error = await settle(
            new ApiClient({
                baseUrl,
                retryPolicy: { initialDelayMs: 5000 },
            }).get("/status/500", { signal: controller.signal })
        );
        expect(error.name).toBe("AbortError");
        expect(Date.now() - started).toBeLessThan(2000);
    });

    it("cancels while the body is downloading", async () => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), 60);
        const error = await settle(
            new ApiClient({ baseUrl }).get("/stalled/error", {
                signal: controller.signal,
            })
        );
        expect(error.name).toBe("AbortError");
    }, 2000);
});

describe("ApiClient fetch options next to body", () => {
    it.each([
        ["credentials", { credentials: "include" }],
        ["cache", { cache: "no-store" }],
        ["keepalive", { keepalive: true }],
        ["mode and headers", { mode: "cors", headers: { "X-A": "1" } }],
        ["redirect", { redirect: "manual" }],
        ["referrer", { referrer: "https://a.test/" }],
        ["referrerPolicy", { referrerPolicy: "no-referrer" }],
        ["integrity", { integrity: "sha256-abc" }],
        ["window", { window: null }],
        ["framework options", { credentials: "include", next: {} }],
        ["a library option and an unknown key", { timeoutMs: 900, foo: 1 }],
    ])("keeps %s as options", async (_name, extra) => {
        let init: RequestInit = {};
        const api = new ApiClient({
            baseUrl,
            fetchImpl: async (_url, received) => {
                init = received ?? {};
                return new Response(null, { status: 204 });
            },
        });
        await api.post("/x", { body: { a: 1 }, ...extra } as never);
        expect(init.body).toBe('{"a":1}');
    });

    it.each([
        { priority: "high" },
        { signal: "SIGTERM" },
        { pipeline: "nightly" },
        { body: "text", mode: "dark" },
        { body: "text", window: "left" },
        { body: "text", referrer: 7 },
    ])("sends %j as data", async (value) => {
        await new ApiClient({ baseUrl }).post("/x", value as never);
        expect(hits[0].body).toBe(JSON.stringify(value));
    });
});

describe("ApiClient cancellation without retries", () => {
    it("rejects with the caller's reason, not a timeout", async () => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), 30);
        const error = await settle(
            new ApiClient({ baseUrl }).get("/hang", {
                signal: controller.signal,
                skipRetry: true,
            })
        );
        expect(error).toBe(controller.signal.reason);
    });
});

describe("ApiClient batching with per-request options", () => {
    const strict = {
        parse: () => {
            throw new Error("bad shape");
        },
    };

    it("validates each request with its own schema", async () => {
        const api = new ApiClient({ baseUrl, batch: { windowMs: 10 } });
        const [plain, validated] = await Promise.allSettled([
            api.get("/x"),
            api.get("/x", { validateResponse: strict }),
        ]);
        expect(plain.status).toBe("fulfilled");
        expect(validated.status).toBe("rejected");
    });

    it("shares requests only when their options match, in any order", async () => {
        const api = new ApiClient({ baseUrl, batch: { windowMs: 10 } });
        await Promise.all([
            api.get("/x", { timeoutMs: 900, errorLocale: "en" }),
            api.get("/x", { errorLocale: "en", timeoutMs: 900 }),
            api.get("/x", { errorLocale: "es", timeoutMs: 900 }),
        ]);
        expect(hits).toHaveLength(2);
    });

    it("still shares requests that use the same schema", async () => {
        const schema = { parse: (data: unknown) => data };
        const api = new ApiClient({ baseUrl, batch: { windowMs: 10 } });
        await Promise.all([
            api.get("/x", { validateResponse: schema }),
            api.get("/x", { validateResponse: schema }),
        ]);
        expect(hits).toHaveLength(1);
    });
});

describe("ApiClient relative baseUrl", () => {
    it.each([
        ["/api", "/users", { q: 1 }, "/api/users?q=1"],
        ["/api/", "users?a=1", { q: 1 }, "/api/users?a=1&q=1"],
        ["/api", "/users", undefined, "/api/users"],
        ["/api", "https://other.test/x", undefined, "https://other.test/x"],
    ])("joins %s and %s", async (base, path, searchParams, expected) => {
        let requested = "";
        const api = new ApiClient({
            baseUrl: base,
            fetchImpl: async (url) => {
                requested = String(url);
                return new Response(null, { status: 204 });
            },
        });
        await api.get(path, { searchParams });
        expect(requested).toBe(expected);
    });

    it("still rejects a host without a protocol", () => {
        expect(() => new ApiClient({ baseUrl: "api.example.com" })).toThrow(
            /Invalid URL/
        );
    });
});

describe("ApiClient request edge cases", () => {
    it("sends a string passed directly to post", async () => {
        await new ApiClient({ baseUrl }).post("/x", "plain text");
        expect(hits[0].body).toBe("plain text");
    });

    it("does not send a request whose signal is already aborted", async () => {
        const reason = new Error("already gone");
        const error = await settle(
            new ApiClient({ baseUrl }).get("/x", {
                signal: AbortSignal.abort(reason),
                skipRetry: true,
            })
        );
        expect(error).toBe(reason);
        expect(hits).toHaveLength(0);
    });

    it("uses POST for streamJsonLines when there is a body", async () => {
        const api = new ApiClient({ baseUrl });
        for await (const _item of api.streamJsonLines("/x", { a: 1 })) {
            // Only the request matters here
        }
        expect(hits[0]).toMatchObject({ method: "POST", body: '{"a":1}' });
    });

    it("logs headers in full only when sensitive logging is on", async () => {
        const logged: unknown[] = [];
        const logger = {
            debug: (_message: string, context: { headers?: unknown }) => {
                if (context.headers) logged.push(context.headers);
            },
            error: () => {},
        };
        const api = new ApiClient({
            baseUrl,
            logger: logger as never,
            logHeaders: true,
            defaultHeaders: { Authorization: "secret" },
        });
        await api.get("/x");
        await api.get("/x", { logSensitiveData: true });
        expect(logged).toEqual([
            { authorization: "[REDACTED]" },
            { authorization: "secret" },
        ]);
    });
});
