/**
 * @jest-environment node
 */
import { isPublicAddress, lookupPublic } from "./public-address";

describe("isPublicAddress()", () => {
    test("an address on the internet is public", () => {
        for (const address of ["8.8.8.8", "93.184.215.14", "2606:4700::6810:84e5"]) {
            expect([address, isPublicAddress(address)]).toEqual([address, true]);
        }
    });

    test("this machine, a private network, link-local and reserved addresses aren't", () => {
        const internal = [
            "127.0.0.1",
            "127.255.0.9",
            "0.0.0.0",
            "10.1.2.3",
            "172.16.0.1",
            "172.31.255.255",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "198.18.0.1",
            "224.0.0.1",
            "255.255.255.255",
            "::",
            "::1",
            "::ffff:127.0.0.1",
            "64:ff9b::7f00:1",
            "fc00::1",
            "fd12:3456::1",
            "fe80::1",
            "ff02::1",
        ];
        for (const address of internal) {
            expect([address, isPublicAddress(address)]).toEqual([address, false]);
        }
    });

    test("a name or anything else that isn't an address isn't", () => {
        expect(isPublicAddress("localhost")).toBe(false);
        expect(isPublicAddress("")).toBe(false);
    });
});

describe("lookupPublic()", () => {
    test("a public address is answered as found (an address needs no network to look up)", async () => {
        expect(await lookupPublic("8.8.8.8")).toEqual([{ address: "8.8.8.8", family: 4 }]);
        expect(await lookupPublic("2606:4700::1")).toEqual([
            { address: "2606:4700::1", family: 6 },
        ]);
    });

    test("a name that resolves to this machine is refused", async () => {
        await expect(lookupPublic("localhost")).rejects.toThrow(
            "localhost is not a public address",
        );
    });

    test("an unknown name is the lookup's own error", async () => {
        await expect(lookupPublic("tack-test.invalid")).rejects.toThrow(/ENOTFOUND/);
    });
});
