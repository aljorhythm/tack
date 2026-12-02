import api from "./client";

describe("api.getMe", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("gives no user when the token is not accepted", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({ error: "not logged in" }),
        });
        expect(await api.getMe()).toBeNull();
    });

    it("gives the logged-in user", async () => {
        const user = { id: "1", username: "dave", email: "dave@example.invalid" };
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => user,
        });
        expect(await api.getMe()).toEqual(user);
    });
});
