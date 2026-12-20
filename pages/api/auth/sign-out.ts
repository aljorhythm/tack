import { toNodeHandler } from "better-auth/node";
import { auth } from "../../../lib/identity/auth";

// The only one of Better Auth's own endpoints tack serves. Its sign-up and sign-in would skip tack's
// rules: those are at /api/user and /api/token. Serve another by adding its file here, at its path.
// Better Auth reads the body itself.
export const config = { api: { bodyParser: false } };

export default toNodeHandler((request: Request) => auth().handler(request));
