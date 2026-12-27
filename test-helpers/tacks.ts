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
    return `https://${faker.string.alphanumeric(12).toLowerCase()}.invalid`;
}

export const google = {
    url: "https://google.invalid",
    tags: ["search"],
};
export const java = {
    url: "https://java.invalid",
    tags: ["programming"],
};
export const springboot = {
    url: "https://springboot.invalid",
    tags: ["programming", "java", "framework"],
};
export const nextjs = {
    url: "https://nextjs.invalid",
    tags: ["javascript", "typescript", "framework", "frontend", "backend", "serverless"],
};
export const nodejs = {
    url: "https://nodejs.invalid",
    tags: ["javascript", "typescript"],
};
export const django = {
    url: "https://django.invalid",
    tags: ["programming", "python", "framework"],
};
export const react = {
    url: "https://react.invalid",
    tags: ["javascript", "typescript", "frontend"],
};
export const allenHolub = {
    url: "https://allenholub.invalid",
    tags: ["agile", "c++"],
};
export const daveFarley = {
    url: "https://davefarley.invalid",
    tags: ["agile", "devops", "continuous-delivery", "continuous-integration"],
};
export const jezHumble = {
    url: "https://jeshumble.invalid",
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
