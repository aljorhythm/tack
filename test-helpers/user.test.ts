import { faker } from "@faker-js/faker";
import { uniqueEmail, usernameFrom } from "./user";

test("two test accounts never share an email or a username, even with the same made-up name", () => {
    faker.seed(1);
    const one = uniqueEmail();
    faker.seed(1);
    const other = uniqueEmail();
    faker.seed();

    expect(other).not.toEqual(one);
    expect(usernameFrom(other)).not.toEqual(usernameFrom(one));
    expect(usernameFrom(one)).toMatch(/^[a-zA-Z0-9]+$/);
});
