import type { NotLoggedInUser, User } from "../lib/app/types";

// A signed-in user for unit tests: every method a jest.fn() to stub as a test needs. Its
// constructor fits where a user class is expected (tackNextConnect).
export class FakeUser implements User {
    usernamePending?: boolean | undefined;
    chooseUsername = jest.fn();
    deleteMyTack = jest.fn();
    getTacksByUserId = jest.fn();
    getUserByUsername = jest.fn();
    getMyPopularTags = jest.fn();
    renameMyTag = jest.fn();
    getTagCountsByUserId = jest.fn();
    countTacksByUserId = jest.fn();
    getTackText = jest.fn();
    getTack = jest.fn();
    editTags = jest.fn();
    addTack = jest.fn();
    getMyTacks = jest.fn();
    exportMyTacks = jest.fn();
    importTacks = jest.fn();
    toObject = jest.fn();

    constructor({ usernamePending }: { usernamePending?: boolean | undefined } = {}) {
        this.usernamePending = usernamePending;
    }
}

// A visitor who isn't signed in, for unit tests.
export class FakeVisitor implements NotLoggedInUser {
    getTacksByUserId = jest.fn();
    getUserByUsername = jest.fn();
    getTagCountsByUserId = jest.fn();
    countTacksByUserId = jest.fn();
}
