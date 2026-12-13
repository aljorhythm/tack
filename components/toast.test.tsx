import { Toast } from "./toast";
import { act, render } from "@testing-library/react";

beforeEach(() => {
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
});

test("should disappear after 2 seconds", () => {
    const rendered = render(<Toast milliseconds={2000} message={"this is a toast"} id={123} />);

    expect(rendered.getByText("this is a toast")).toBeVisible();
    act(() => {
        jest.advanceTimersByTime(1999);
    });
    expect(rendered.getByText("this is a toast")).toBeVisible();
    act(() => {
        jest.advanceTimersByTime(1);
    });
    expect(rendered.queryByText("this is a toast")).toBeNull();
});

test("should not show if no time given", () => {
    const rendered = render(<Toast milliseconds={0} message={"this is a toast"} id={0} />);
    expect(rendered.queryByText("this is a toast")).toBeNull();
});
