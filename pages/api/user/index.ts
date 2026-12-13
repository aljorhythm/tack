import { findUserById } from "../../../lib/app/user";
import { sessionHeaders, tackNextConnect, withUser } from "../../../lib/web/request";
import type { CreateUserRequest } from "../../../lib/accounts/sign-up";
import { createUser } from "../../../lib/accounts/sign-up";
import { UserClass } from "../../../lib/app/user";
import type { SignUpResponse } from "../../../lib/accounts/account";

const handler = tackNextConnect(findUserById, UserClass)
    .post(async (req, res) => {
        const user: CreateUserRequest = req.body as CreateUserRequest;
        try {
            const result: SignUpResponse = {
                ...(await createUser(user, sessionHeaders(req))),
                errors: {},
            };
            res.status(200).json(result);
        } catch (errors) {
            const response: SignUpResponse = { errors: errors as { [key: string]: string } };
            res.status(400).json(response);
        }
    })
    .get(
        withUser(async (req, res, user) => {
            res.status(200).json(user);
        }),
    );

export default handler;
