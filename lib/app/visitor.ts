import type { Filter } from "mongodb";
import { countTacksByUserId, getTacksByUserId, groupTagsByUserId } from "../tacks/tack-repository";
import type { DbTack } from "../tacks/tack-repository";
import type { PopularTag, Tack } from "../tacks/tack";
import { findUser, UserClass } from "./user";
import type { NotLoggedInUser, User } from "./types";

// A visitor who isn't signed in: reads profiles (accounts + tacks).

class NotLoggedInUserClass implements NotLoggedInUser {
    async getTacksByUserId(userId: string, query: string | null): Promise<Tack[]> {
        let filter: Filter<DbTack> | undefined;
        if (query === "") {
            return [];
        }
        if (query) {
            filter = UserClass.queryToGetTacksFilter(query);
        }
        return await getTacksByUserId(userId, filter);
    }

    async getUserByUsername(username: string): Promise<User | null> {
        return await findUser({ username });
    }

    async getTagCountsByUserId(userId: string): Promise<PopularTag[]> {
        return await groupTagsByUserId(userId);
    }

    async countTacksByUserId(userId: string): Promise<number> {
        return await countTacksByUserId(userId);
    }
}

export default NotLoggedInUserClass;
