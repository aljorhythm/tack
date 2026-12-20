/**
 * @jest-environment node
 */
import { googleClient, withUsername } from "./google";

describe("googleClient()", () => {
    test("needs both the id and the secret", () => {
        expect(googleClient({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" })).toEqual({
            clientId: "id",
            clientSecret: "secret",
        });
        expect(googleClient({ GOOGLE_CLIENT_ID: "id" })).toBeNull();
        expect(googleClient()).toBeNull();
    });
});

describe("withUsername()", () => {
    test("a sign-up keeps its username", () => {
        const user = { email: "a@example.com", username: "alice" };
        expect(withUsername(user)).toBe(user);
    });

    test("an account without one gets a random one, to be replaced", () => {
        const first = withUsername({ email: "a@example.com" });
        if (!("username" in first)) {
            throw new Error("no username");
        }
        expect(first).toEqual({
            email: "a@example.com",
            username: first.username,
            displayUsername: first.username,
            usernamePending: true,
        });
        expect(first.username).toMatch(/^user[0-9a-f]{12}$/);
        expect(withUsername({ email: "a@example.com" })).not.toEqual(first);
    });
});
