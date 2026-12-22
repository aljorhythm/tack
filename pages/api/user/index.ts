import { findUserById } from "../../../lib/app/user";
import { sessionHeaders, tackNextConnect, withUser } from "../../../lib/web/request";
import { SIGN_UP_INPUT, createUser, passwordSignUpOpen } from "../../../lib/accounts/sign-up";
import { UserClass } from "../../../lib/app/user";
import type { SignUpResponse } from "../../../lib/accounts/account";
import { SignUpRefusedError } from "../../../lib/accounts/account";

const handler = tackNextConnect(findUserById, UserClass)
    .post(async (req, res) => {
        // on prod, accounts are made with Google only
        if (!passwordSignUpOpen()) {
            const refused: SignUpResponse = { errors: { signUp: "sign up with Google" } };
            res.status(403).json(refused);
            return;
        }
        const user = SIGN_UP_INPUT.parse(req.body);
        try {
            const result: SignUpResponse = {
                ...(await createUser(user, sessionHeaders(req))),
                errors: {},
            };
            res.status(200).json(result);
        } catch (e) {
            // any other failure is answered as a refusal without reasons, as it always was
            const response: SignUpResponse = {
                errors: e instanceof SignUpRefusedError ? e.errors : {},
            };
            res.status(400).json(response);
        }
    })
    .get(
        withUser("tacks:read", async (req, res, user) => {
            res.status(200).json(user);
        }),
    );

export default handler;
