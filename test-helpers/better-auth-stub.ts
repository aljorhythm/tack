// Unit tests never run Better Auth: it's ES modules Jest won't load, and the API tests run it
// against a real database. jest.config.js maps every better-auth import here, so a module that
// only imports it still loads; a test that reaches it mocks lib/identity/auth instead.
const notInUnitTests = () => {
    throw new Error("Better Auth doesn't run in unit tests: mock lib/identity/auth");
};

export class APIError extends Error {}
export const isAPIError = (e: unknown): e is APIError => e instanceof APIError;
export const betterAuth = () => ({
    api: new Proxy({}, { get: notInUnitTests }),
    handler: notInUnitTests,
});
export const mongodbAdapter = () => ({});
export const createAuthEndpoint = () => notInUnitTests;
export const setSessionCookie = notInUnitTests;
export const bearer = () => ({});
export const username = () => ({});
export const toNodeHandler = () => notInUnitTests;
