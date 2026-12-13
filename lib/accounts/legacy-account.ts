// Accounts made before Better Auth (2026-12-13) keep their bcrypt hash on the user. Better Auth
// reads it from a credential account and looks emails up in lowercase; the username, id and tacks
// stay as they are. The hash is copied, not moved, so the code from before can still check it
// (a rollback, or the old prod while a preview has moved the shared database).

export type LegacyUser = {
    id: string;
    email: string;
    username: string;
    password: string;
    signedUp: Date; // from the id: MongoDB ids hold when they were made
};

export function movedLegacyAccount(legacy: LegacyUser, now: Date) {
    return {
        account: {
            providerId: "credential",
            accountId: legacy.id,
            password: legacy.password,
            createdAt: legacy.signedUp,
            updatedAt: now,
        },
        user: {
            email: legacy.email.toLowerCase(),
            name: legacy.username,
            displayUsername: legacy.username,
            emailVerified: false,
            createdAt: legacy.signedUp,
            updatedAt: now,
        },
    };
}
