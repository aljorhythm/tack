import type { Tack } from "../tack/types";
import type { PopularTag, User } from "../user/types";

export interface NotLoggedInUser {
    getTacksByUserId(id: string, query: string | null): Promise<Tack[]>;
    getUserByUsername(username: string): Promise<User | null>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
}
