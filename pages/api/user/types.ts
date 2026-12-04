import type { ObjectId } from "mongodb";
import type { Tack } from "../tack/types";
import type { Archive, ImportResponse } from "../tack/archive";

export type PopularTag = {
    tag: string;
    count: number;
};

export type UserType = {
    id: string;
    email: string;
    username: string;
};

export interface User {
    deleteMyTack(tackId: string): Promise<boolean>;
    getTacksByUserId(username: string, query?: string | null): Promise<Tack[]>;
    getUserByUsername(username: string | null): Promise<User | null>;
    getMyPopularTags(): Promise<PopularTag[]>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
    getTackText(arg0: string): Promise<string | null>;
    getTack(arg0: string): Promise<Tack | null>;
    editTags(tackId: string, tagsString: string): Promise<boolean>;
    addTack(createFrom: CreateTackFrom): Promise<CreateResponse>;
    getMyTacks: (query?: string | null) => Promise<Tack[]>;
    getSearchPrompts(): Promise<string[]>;
    exportMyTacks(): Promise<Archive>;
    importTacks(archive: unknown): Promise<ImportResponse>;
    toObject: () => UserType;
}

export type DbUser = {
    _id?: ObjectId;
    email: string;
    password: string;
    username: string;
};

export type CreateTackFrom = {
    inputString: string;
};

export type CreateResponse = {
    id: string;
};

export type SignUpResponse = {
    errors: { [key: string]: string };
    id?: string;
};

export type UserEditTagResponse = boolean;
