import { act, fireEvent, render } from "@testing-library/react";
import Profile from "../pages/profile/[username]";

jest.mock("next/router", () => ({
    useRouter: () => ({ query: {}, push: jest.fn() }),
}));

test("a profile's button copies the titles and urls shown", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const tack = (id: string) => ({
        id,
        userId: "u",
        url: `https://example.com/${id}`,
        title: `Title ${id}`,
        tags: [],
        created_at: new Date(0),
    });
    const rendered = render(
        <Profile
            key={null}
            isOwner={false}
            isSignedIn={false}
            user={{ id: "u", username: "someone" }}
            tacks={[tack("a"), tack("b")]}
            query={null}
            tags={[]}
            total={2}
        />,
    );
    await act(async () => {
        fireEvent.click(rendered.getByRole("button", { name: "Copy list of titles and urls" }));
    });
    expect(writeText).toHaveBeenCalledWith(
        "Title a\nhttps://example.com/a\n\nTitle b\nhttps://example.com/b",
    );
});
