import { toNodeHandler } from "better-auth/node";
import { auth } from "../../../lib/identity/auth";

// Better Auth's endpoints (sign-out, sessions); tack's own sign-in and sign-up stay at /api/token
// and /api/user. Better Auth reads the body itself.
export const config = { api: { bodyParser: false } };

export default toNodeHandler((request: Request) => auth().handler(request));
