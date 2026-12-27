/**
 * @jest-environment node
 */
import { hashPassword, isPasswordOf } from "./password-hash";

test("a hash is of its own password only", async () => {
    const hash = await hashPassword("Passw0rd");
    expect(hash).toMatch(/^\$2[aby]\$10\$/);
    expect(await isPasswordOf(hash, "Passw0rd")).toBe(true);
    expect(await isPasswordOf(hash, "passw0rd")).toBe(false);
});

// every account made before 2026-12-27 has one of these
test("a hash made by bcryptjs still works", async () => {
    const hash = "$2a$10$AdsjPoqKxSWMJhINVIkW3eibRsF10FfhCyg.ThBaEEV.3bHHVus/.";
    expect(await isPasswordOf(hash, "Pässw0rd-from-before")).toBe(true);
    expect(await isPasswordOf(hash, "Passw0rd-from-before")).toBe(false);
});

// a server instance answers many requests at once: checking a password mustn't hold up the others
test("other work goes on while passwords are hashed and checked", async () => {
    const hash = await hashPassword("Passw0rd");
    const order: string[] = [];
    const finished = (what: string) => () => order.push(what);
    await Promise.all([
        hashPassword("Passw0rd").then(finished("password")),
        isPasswordOf(hash, "Passw0rd").then(finished("password")),
        new Promise((resolve) => setTimeout(resolve, 0)).then(finished("other work")),
    ]);
    expect(order[0]).toEqual("other work");
});
