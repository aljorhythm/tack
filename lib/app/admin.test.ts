import { hasVerifiedEmail } from "../accounts/account-repository";
import { adminEmail } from "../identity/admin";
import { adminPage, isAdmin } from "./admin";

jest.mock("../accounts/account-repository", () => ({ hasVerifiedEmail: jest.fn() }));
jest.mock("../identity/admin", () => ({ adminEmail: jest.fn() }));

const verified = jest.mocked(hasVerifiedEmail);
const setting = jest.mocked(adminEmail);
const user = (email: string) => ({ toObject: () => ({ id: "1", email, username: "someone" }) });

describe("isAdmin()", () => {
    beforeEach(() => {
        setting.mockReturnValue("owner@example.com");
        verified.mockResolvedValue(true);
    });

    test("the account with the admin's email, once that email is verified", async () => {
        expect(await isAdmin(user("owner@example.com"))).toBe(true);
        expect(verified).toHaveBeenCalledWith("1");
    });

    test("not with an email nobody has proved is theirs: a password sign-up checks none", async () => {
        verified.mockResolvedValue(false);
        expect(await isAdmin(user("owner@example.com"))).toBe(false);
    });

    test("nobody else, nobody logged out, and nobody at all without the setting", async () => {
        expect(await isAdmin(user("other@example.com"))).toBe(false);
        expect(await isAdmin(null)).toBe(false);
        expect(await isAdmin(undefined)).toBe(false);
        setting.mockReturnValue(null);
        expect(await isAdmin(user("owner@example.com"))).toBe(false);
    });
});

describe("adminPage()", () => {
    const props = jest.fn(async () => ({ accounts: 3 }));

    beforeEach(() => {
        props.mockClear();
        setting.mockReturnValue("owner@example.com");
        verified.mockResolvedValue(true);
    });

    test("the admin gets the page", async () => {
        expect(await adminPage(user("owner@example.com"), props)).toEqual({
            props: { accounts: 3 },
        });
    });

    test("logged out it leads to login, for anyone else it isn't there; nothing is read", async () => {
        expect(await adminPage(null, props)).toEqual({
            redirect: { destination: "/login", permanent: false },
        });
        expect(await adminPage(user("other@example.com"), props)).toEqual({ notFound: true });
        expect(props).not.toHaveBeenCalled();
    });
});
