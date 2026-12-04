import type { Filter } from "mongodb";
import { countTacksByUserId, getTacksByUserId, groupTagsByUserId } from "../tack/persistence";
import type { DbTack, Tack } from "../tack/types";
import { UserClass } from "../user/domain";
import { findOne } from "../user/persistence";
import type { PopularTag, User } from "../user/types";

import type { NotLoggedInUser } from "./types";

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
        return await findOne({ username });
    }

    async getTagCountsByUserId(userId: string): Promise<PopularTag[]> {
        return await groupTagsByUserId(userId);
    }

    async countTacksByUserId(userId: string): Promise<number> {
        return await countTacksByUserId(userId);
    }
}

export default NotLoggedInUserClass;
