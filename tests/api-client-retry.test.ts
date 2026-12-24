import { ApiClient, ApiError } from "../src/index";
import type { ApiClientConfig } from "../src/index";
import { RetryError } from "../src/utils/async/errors";

const reply = (status: number, headers: Record<string, string> = {}) =>
    new Response("{}", {
        status,
        headers: { "content-type": "application/json", ...headers },
    });

/** Client whose fetch returns the replies in order and records when each call happened. */
const setup = (replies: Response[], config: Partial<ApiClientConfig> = {}) => {
    const calls: number[] = [];
    const api = new ApiClient({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
            calls.push(Date.now());
            return replies[Math.min(calls.length, replies.length) - 1].clone();
        },
        ...config,
    });
    const gaps = () => calls.slice(1).map((time, i) => time - calls[i]);
    return { api, calls, gaps };
};

/** Runs a request to the end on fake time. */
const finish = async (request: Promise<unknown>) => {
    const outcome = request.then(
        (value) => ({ value, error: undefined }),
        (error) => ({ value: undefined, error })
    );
    await vi.runAllTimersAsync();
    return outcome;
};

beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
});

afterEach(() => {
    vi.useRealTimers();
});

describe("ApiClient Retry-After", () => {
    it.each([429, 503])("waits the seconds sent with a %i", async (status) => {
        const { api, gaps } = setup([
            reply(status, { "retry-after": "3" }),
            reply(200),
        ]);
        expect((await finish(api.get("/x"))).error).toBeUndefined();
        expect(gaps()).toEqual([3000]);
    });

    it("waits until the HTTP date", async () => {
        const { api, gaps } = setup([
            reply(429, { "retry-after": "Thu, 01 Jan 2026 00:00:05 GMT" }),
            reply(200),
        ]);
        await finish(api.get("/x"));
        expect(gaps()).toEqual([5000]);
    });

    it.each(["0", "Wed, 31 Dec 2025 00:00:00 GMT"])(
        "retries at once after %s",
        async (value) => {
            const { api, gaps } = setup([
                reply(429, { "retry-after": value }),
                reply(200),
            ]);
            await finish(api.get("/x"));
            expect(gaps()).toEqual([0]);
        }
    );

    it.each(["soon", "-5", ""])(
        "uses the normal backoff when the header is %j",
        async (value) => {
            const { api, gaps } = setup([
                reply(429, { "retry-after": value }),
                reply(200),
            ]);
            await finish(api.get("/x"));
            expect(gaps()).toEqual([100]);
        }
    );

    it("fails at once when the server asks for more than maxDelayMs", async () => {
        const { api, calls } = setup([reply(429, { "retry-after": "60" })]);
        const { error } = await finish(api.get("/x"));
        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 429, retryAfterMs: 60000 });
        expect(calls).toHaveLength(1);
    });

    it("waits longer when maxDelayMs allows it", async () => {
        const { api, gaps } = setup(
            [reply(429, { "retry-after": "60" }), reply(200)],
            { retryPolicy: { maxDelayMs: 60000 } }
        );
        await finish(api.get("/x"));
        expect(gaps()).toEqual([60000]);
    });
});

describe("ApiClient backoff", () => {
    it("grows by backoffMultiplier and stops at maxDelayMs", async () => {
        const { api, gaps } = setup([reply(500)], {
            retryPolicy: {
                maxAttempts: 4,
                initialDelayMs: 100,
                backoffMultiplier: 3,
                maxDelayMs: 500,
            },
        });
        const { error } = await finish(api.get("/x"));
        expect(error).toBeInstanceOf(RetryError);
        expect(gaps()).toEqual([100, 300, 500]);
    });
});
