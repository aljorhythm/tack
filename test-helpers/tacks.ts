import { faker } from "@faker-js/faker";
import type { APIRequestContext } from "@playwright/test";
import type { CreateTackFrom } from "../lib/tacks/tack";

export async function createTack(request: APIRequestContext, data: CreateTackFrom, token?: string) {
    return await request.post(`/api/tack`, {
        data,
        headers: { ...(token ? { token } : {}) },
    });
}

export async function createTacks(
    request: APIRequestContext,
    list: CreateTackFrom[],
    token?: string,
) {
    return await Promise.all(list.map((item) => createTack(request, item, token)));
}

// Tacks for tag and search tests. Their urls are on the reserved .invalid domain, which never resolves,
// so the server's title fetch fails fast instead of reaching the internet.
export type TestTack = { url: string; tags: string[] };

// A url that never resolves, for tests that need a unique tack.
export function invalidUrl(): string {
    return `https://${faker.string.alphanumeric(12)}.invalid/`;
}

export const google = {
    url: "google.invalid",
    tags: ["search"],
};
export const java = {
    url: "java.invalid",
    tags: ["programming"],
};
export const springboot = {
    url: "springboot.invalid",
    tags: ["programming", "java", "framework"],
};
export const nextjs = {
    url: "nextjs.invalid",
    tags: ["javascript", "typescript", "framework", "frontend", "backend", "serverless"],
};
export const nodejs = {
    url: "nodejs.invalid",
    tags: ["javascript", "typescript"],
};
export const django = {
    url: "django.invalid",
    tags: ["programming", "python", "framework"],
};
export const react = {
    url: "react.invalid",
    tags: ["javascript", "typescript", "frontend"],
};
export const allenHolub = {
    url: "allenholub.invalid",
    tags: ["agile", "c++"],
};
export const daveFarley = {
    url: "davefarley.invalid",
    tags: ["agile", "devops", "continuous-delivery", "continuous-integration"],
};
export const jezHumble = {
    url: "jeshumble.invalid",
    tags: ["devops", "continuous-delivery", "agile"],
};

export const testTacks: { [key: string]: TestTack } = {
    google,
    java,
    nodejs,
    django,
    springboot,
    nextjs,
    react,
    allenHolub,
    daveFarley,
    jezHumble,
};

export default testTacks;

export async function createTestTacks(
    request: APIRequestContext,
    token: string | undefined,
): Promise<{ [key: string]: TestTack }> {
    await Promise.all(
        Object.entries(testTacks).map(([_, tack]) => {
            return createTack(
                request,
                {
                    inputString: `${tack.url} ${tack.tags.join(" ")}`,
                },
                token,
            );
        }),
    );
    return testTacks;
}

// A tack saved some days ago, which only an import can make.
export async function importTackFrom(
    request: APIRequestContext,
    { url, tags, savedAt }: TestTack & { savedAt: Date },
    token?: string,
) {
    const response = await request.post(`/api/user/import`, {
        data: {
            version: 1,
            tacks: [{ url, tags, title: null, created_at: savedAt.toISOString() }],
        },
        ...(token ? { headers: { token } } : {}),
    });
    if (!response.ok()) {
        throw new Error(`import failed: ${response.status()} ${await response.text()}`);
    }
}
