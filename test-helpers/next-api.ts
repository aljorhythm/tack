import type { IncomingHttpHeaders } from "node:http";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import type { GetServerSidePropsContext, NextApiRequest } from "next";

// Requests and responses as Next gives them to API routes and pages, for unit tests (node
// environment): real node objects with what Next adds.

export function apiRequest({
    method = "GET",
    url = "/api/x",
    headers = {},
    body,
}: { method?: string; url?: string; headers?: IncomingHttpHeaders; body?: unknown } = {}) {
    const req = new IncomingMessage(new Socket());
    req.method = method;
    req.url = url;
    req.headers = headers;
    const fields: Pick<NextApiRequest, "query" | "cookies" | "body" | "env"> = {
        query: {},
        cookies: {},
        body,
        env: {},
    };
    return Object.assign(req, fields);
}

// Every method Next adds is a jest.fn(); status() answers the response, so calls chain.
export function apiResponse() {
    const res = Object.assign(new ServerResponse(new IncomingMessage(new Socket())), {
        status: jest.fn(),
        json: jest.fn(),
        send: jest.fn(),
        end: jest.fn(),
        redirect: jest.fn(),
        setDraftMode: jest.fn(),
        setPreviewData: jest.fn(),
        clearPreviewData: jest.fn(),
        revalidate: jest.fn(),
    });
    res.status.mockReturnValue(res);
    return res;
}

export function pageContext(): GetServerSidePropsContext {
    const req = Object.assign(new IncomingMessage(new Socket()), { cookies: {} });
    return { req, res: new ServerResponse(req), query: {}, resolvedUrl: "/" };
}
