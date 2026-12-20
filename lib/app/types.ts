import type { UserType } from "../accounts/account";
import type { Archive, ImportResponse } from "../tacks/archive";
import type { CreateTackFrom, PopularTag, Tack } from "../tacks/tack";

// What a signed-in user can do: their account, their tacks, and reading pages.
export interface User {
    // made with Google, username still to be chosen
    usernamePending?: boolean;
    chooseUsername(username: unknown): Promise<string>;
    deleteMyTack(tackId: string): Promise<boolean>;
    getTacksByUserId(username: string, query?: string | null): Promise<Tack[]>;
    getUserByUsername(username: string | null): Promise<User | null>;
    getMyPopularTags(): Promise<PopularTag[]>;
    renameMyTag(request: unknown): Promise<TagRenameResponse>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
    getTackText(arg0: string): Promise<string | null>;
    getTack(arg0: string): Promise<Tack | null>;
    editTags(tackId: string, tagsString: string): Promise<boolean>;
    addTack(createFrom: CreateTackFrom): Promise<CreateResponse>;
    getMyTacks: (query?: string | null) => Promise<Tack[]>;
    exportMyTacks(): Promise<Archive>;
    importTacks(archive: unknown): Promise<ImportResponse>;
    toObject: () => UserType;
}

// What a visitor who isn't signed in can do: read profiles.
export interface NotLoggedInUser {
    getTacksByUserId(id: string, query: string | null): Promise<Tack[]>;
    getUserByUsername(username: string): Promise<User | null>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
}

export type CreateResponse = {
    id: string;
    // set when the url was already one of your tacks: no new tack, its new tags added to that one
    alreadySaved?: { addedTags: string[] };
};

export type UserEditTagResponse = boolean;

// A renamed tag: its new name as stored, and how many of your tacks changed.
export type TagRenameResponse = { to: string; tacks: number };
