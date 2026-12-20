import type { PopularTag, Tack } from "../tacks/tack";
import type { ImportResponse } from "../tacks/archive";
import type { SignUpResponse, UserType } from "../accounts/account";
import { SignUpRefusedError } from "../accounts/account";
import type { CreateTackFrom } from "../tacks/tack";
import type { CreateResponse, TagRenameResponse, UserEditTagResponse } from "../app/types";

const api = {
    async getTackText(tackId: string): Promise<string | null> {
        const response = await fetch(`/api/tack/${tackId}/text`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
        });
        const { text } = await response.json();
        return text;
    },
    // "Log in on another device": a link that signs another browser in as me, once
    async createLoginLink(): Promise<{ url: string; expiresAt: string } | null> {
        const response = await fetch("/api/login-links", { method: "POST" });
        if (!response.ok) {
            return null;
        }
        return await response.json();
    },
    async getMe(): Promise<UserType | null> {
        const response = await fetch("/api/user");
        if (!response.ok) {
            return null;
        }
        return await response.json();
    },
    async deleteMyTack(tackId: string) {
        const response = await fetch(`/api/user/tack/${tackId}`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json",
            },
        });
        return await response.json();
    },
    async editMyTack(tackId: string, tagsString: string): Promise<UserEditTagResponse> {
        const response = await fetch(`/api/user/tack/${tackId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                tagsString,
            }),
        });
        return await response.json();
    },
    async signUp(email: string, password: string, username: string): Promise<SignUpResponse> {
        const response = await fetch("/api/user", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email,
                password,
                username,
            }),
        });
        const data: SignUpResponse = await response.json();

        if (response.status === 200) {
            return data;
        } else {
            throw new SignUpRefusedError(data.errors);
        }
    },
    async login(email: string, password: string): Promise<string> {
        const response = await fetch("/api/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                email,
                password,
            }),
        });
        if (response.status != 200) {
            throw await response.json();
        }
        const { token }: TokenResponse = await response.json();
        return token;
    },
    // where to send the browser to sign in with Google
    async googleSignInUrl(): Promise<string> {
        const response = await fetch("/api/auth/google", { method: "POST" });
        if (!response.ok) {
            throw new Error("could not start Google sign-in");
        }
        return (await response.json()).url;
    },
    // an account made with Google: choose its username, once
    async chooseUsername(username: string): Promise<string> {
        const response = await fetch("/api/user/username", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username }),
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || "could not set the username");
        }
        return data.username;
    },
    // ends the session (Better Auth), which also clears its cookie
    async logout(): Promise<void> {
        await fetch("/api/auth/sign-out", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: "{}",
        });
    },
    async addTack(addTackUrl: string): Promise<CreateResponse> {
        const createTackFrom: CreateTackFrom = {
            inputString: addTackUrl,
        };
        const response = await fetch("/api/tack", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(createTackFrom),
        });

        return await response.json();
    },
    async importTacks(archive: unknown): Promise<ImportResponse> {
        const response = await fetch("/api/user/import", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(archive),
        });
        const data = await response.json();
        if (response.status !== 200) {
            throw new Error(data.error || "could not import");
        }
        return data;
    },
    // my tags with counts, most used first: the search box suggests from these
    async getMyTags(): Promise<PopularTag[]> {
        const response = await fetch("/api/user/tags");
        if (!response.ok) {
            return [];
        }
        return await response.json();
    },
    // rename one of my tags on all my tacks (merging into `to` if I have it)
    async renameMyTag(from: string, to: string): Promise<TagRenameResponse> {
        const response = await fetch("/api/user/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ from, to }),
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || "could not rename the tag");
        }
        return data;
    },
    async getMyTack(tackId: string): Promise<Tack> {
        const response = await fetch(`/api/user/tack/${tackId}`, {
            headers: {
                "Content-Type": "application/json",
            },
        });
        return await response.json();
    },
};

export default api;
