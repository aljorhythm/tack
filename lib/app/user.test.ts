import { UserClass } from "./user";

test("editing tags: a double space or a lone # adds no empty tag", () => {
    expect(UserClass.tagsStringToTags("#hello  # #Bye ")).toEqual(["hello", "bye"]);
});
