import * as z from "zod";
import { POPULAR_TAG, TACK_JSON, TACK_TEXT, tackFromJson } from "../tacks/tack";
import type { PopularTag, Tack } from "../tacks/tack";
import { IMPORT_RESPONSE } from "../tacks/archive";
import type { ImportResponse } from "../tacks/archive";
import { SIGN_UP_RESPONSE, TOKEN_RESPONSE, USER } from "../accounts/account";
import type { SignUpResponse, UserType } from "../accounts/account";
import { SignUpRefusedError } from "../accounts/account";
import type { CreateTackFrom } from "../tacks/tack";
import { CHANGED, CREATE_RESPONSE, TAG_RENAME_RESPONSE } from "../app/types";
import type { CreateResponse, TagRenameResponse, UserEditTagResponse } from "../app/types";
import { ERROR } from "../shared/error-message";
import { LOGIN_LINK, TELEGRAM_LINK } from "../web/login-link";
import { NEW_API_KEY } from "../identity/api-key";
import type { NewApiKey, Scope } from "../identity/api-key";
import type { LoginLinkResponse } from "../web/login-link";

const SERVER_PROBLEM = "the server had a problem";

// A refused request as an error: the server's reason, or `fallback` when it gave none (an error
// page isn't JSON).
async function refusal(response: Response, fallback: string): Promise<Error> {
    const body = ERROR.partial()
        .nullable()
        .parse(await response.json().catch(() => null));
    return new Error(body?.error || fallback);
}

const api = {
    async getTackText(tackId: string): Promise<string | null> {
        const response = await fetch(`/api/tack/${tackId}/text`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
        });
        const { text } = TACK_TEXT.parse(await response.json());
        return text;
    },
    // "Log in on another device": a link that signs another browser in as me, once
    async createLoginLink(): Promise<LoginLinkResponse | null> {
        const response = await fetch("/api/login-links", { method: "POST" });
        if (!response.ok) {
            return null;
        }
        return LOGIN_LINK.parse(await response.json());
    },
    // the link that opens tagpin's Telegram bot, and connects that Telegram to me
    async telegramLink(): Promise<string> {
        const response = await fetch("/api/telegram", { method: "POST" });
        if (!response.ok) {
            throw await refusal(response, "could not connect Telegram");
        }
        return TELEGRAM_LINK.parse(await response.json()).url;
    },
    async disconnectTelegram(): Promise<void> {
        const response = await fetch("/api/telegram", { method: "DELETE" });
        if (!response.ok) {
            throw await refusal(response, "could not disconnect Telegram");
        }
    },
    // makes a key with these scopes: the answer carries the key, this once
    async createApiKey(name: string, scopes: Scope[]): Promise<NewApiKey> {
        const response = await fetch("/api/user/keys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, scopes }),
        });
        if (!response.ok) {
            throw await refusal(response, "could not make the key");
        }
        return NEW_API_KEY.parse(await response.json());
    },
    // it stops working at once
    async revokeApiKey(id: string): Promise<void> {
        const response = await fetch(`/api/user/keys/${id}`, { method: "DELETE" });
        if (!response.ok) {
            throw await refusal(response, "could not revoke the key");
        }
    },
    async getMe(): Promise<UserType | null> {
        const response = await fetch("/api/user");
        if (!response.ok) {
            return null;
        }
        return USER.parse(await response.json());
    },
    async deleteMyTack(tackId: string): Promise<boolean> {
        const response = await fetch(`/api/user/tack/${tackId}`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json",
            },
        });
        if (!response.ok) {
            throw await refusal(response, SERVER_PROBLEM);
        }
        return CHANGED.parse(await response.json());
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
        if (!response.ok) {
            throw await refusal(response, SERVER_PROBLEM);
        }
        return CHANGED.parse(await response.json());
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
        const data = SIGN_UP_RESPONSE.parse(await response.json());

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
            throw await refusal(response, "Login unsuccessful");
        }
        const { token } = TOKEN_RESPONSE.parse(await response.json());
        return token;
    },
    // where to send the browser to sign in with Google; `next`: the page it leads to after
    async googleSignInUrl(next?: unknown): Promise<string> {
        const response = await fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ next }),
        });
        if (!response.ok) {
            throw new Error("could not start Google sign-in");
        }
        return z.object({ url: z.string() }).parse(await response.json()).url;
    },
    // whether an app may use tack as me: where to go back to
    async answerApp(request: Record<string, string>, allow: boolean): Promise<string> {
        const response = await fetch("/api/oauth/authorize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...request, allow }),
        });
        if (!response.ok) {
            throw await refusal(response, "could not connect the app");
        }
        return z.object({ url: z.string() }).parse(await response.json()).url;
    },
    // an account made with Google: choose its username, once
    async chooseUsername(username: string): Promise<string> {
        const response = await fetch("/api/user/username", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username }),
        });
        if (!response.ok) {
            throw await refusal(response, "could not set the username");
        }
        return USER.pick({ username: true }).parse(await response.json()).username;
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
        if (!response.ok) {
            throw await refusal(response, SERVER_PROBLEM);
        }
        return CREATE_RESPONSE.parse(await response.json());
    },
    async importTacks(archive: unknown): Promise<ImportResponse> {
        const response = await fetch("/api/user/import", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(archive),
        });
        if (response.status !== 200) {
            throw await refusal(response, "could not import");
        }
        return IMPORT_RESPONSE.parse(await response.json());
    },
    // my tags with counts, most used first: the search box suggests from these
    async getMyTags(): Promise<PopularTag[]> {
        const response = await fetch("/api/user/tags");
        if (!response.ok) {
            return [];
        }
        return z.array(POPULAR_TAG).parse(await response.json());
    },
    // rename one of my tags on all my tacks (merging into `to` if I have it)
    async renameMyTag(from: string, to: string): Promise<TagRenameResponse> {
        const response = await fetch("/api/user/tags", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ from, to }),
        });
        if (!response.ok) {
            throw await refusal(response, "could not rename the tag");
        }
        return TAG_RENAME_RESPONSE.parse(await response.json());
    },
    async getMyTack(tackId: string): Promise<Tack> {
        const response = await fetch(`/api/user/tack/${tackId}`, {
            headers: {
                "Content-Type": "application/json",
            },
        });
        if (!response.ok) {
            throw await refusal(response, SERVER_PROBLEM);
        }
        return tackFromJson(TACK_JSON.parse(await response.json()));
    },
};

export default api;
