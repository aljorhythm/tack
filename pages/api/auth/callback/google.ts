import { toNodeHandler } from "better-auth/node";
import { auth } from "../../../../lib/identity/auth";

// Where Google sends the browser back: Better Auth checks the answer is to a sign-in this browser
// started, then signs in (or up). The address is registered with Google, exactly.
export const config = { api: { bodyParser: false } };

export default toNodeHandler((request: Request) => auth().handler(request));
