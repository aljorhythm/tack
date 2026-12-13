import { movedLegacyAccount } from "./legacy-account";

const signedUp = new Date("2023-05-01T00:00:00Z");
const now = new Date("2026-12-13T00:00:00Z");

describe("movedLegacyAccount()", () => {
    test("the password is copied to a credential account; the user gets Better Auth's fields", () => {
        expect(
            movedLegacyAccount(
                {
                    id: "u1",
                    email: "Me@Example.com",
                    username: "Me",
                    password: "$2a$10$hash",
                    signedUp,
                },
                now,
            ),
        ).toEqual({
            account: {
                providerId: "credential",
                accountId: "u1",
                password: "$2a$10$hash",
                createdAt: signedUp,
                updatedAt: now,
            },
            user: {
                email: "me@example.com",
                name: "Me",
                displayUsername: "Me",
                emailVerified: false,
                createdAt: signedUp,
                updatedAt: now,
            },
        });
    });
});
