import { findUserById } from "../../../lib/app/user";
import { sessionHeaders, tackNextConnect, withUser } from "../../../lib/web/request";
import type { CreateUserRequest } from "../../../lib/accounts/sign-up";
import { createUser } from "../../../lib/accounts/sign-up";
import { UserClass } from "../../../lib/app/user";
import type { SignUpResponse } from "../../../lib/accounts/account";
import { SignUpRefusedError } from "../../../lib/accounts/account";

const handler = tackNextConnect(findUserById, UserClass)
    .post(async (req, res) => {
        const user: CreateUserRequest = req.body;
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
        withUser(async (req, res, user) => {
            res.status(200).json(user);
        }),
    );

export default handler;
