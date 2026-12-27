// A value a test needs: fails the test when it isn't there.
export function present<T>(value: T): NonNullable<T> {
    if (value === null || value === undefined) {
        throw new Error(`the test needs a value here, and got ${value}`);
    }
    return value;
}
