import * as z from "zod";
import type { Endpoint } from "./api";
import { API_URL, forbidden, needsToken, unauthorized } from "./api";

// What /docs and /api/openapi show of the endpoints in api.ts.

export type Field = { name: string; type: string; optional: boolean; description: string };

type JsonSchema = {
    type?: string | string[] | undefined; // a list: any of them
    const?: unknown;
    description?: string | undefined;
    properties?: Record<string, JsonSchema> | undefined;
    required?: string[] | undefined;
    items?: JsonSchema | undefined;
    additionalProperties?: boolean | undefined;
};

// What reference.ts reads of a JSON schema; other keywords (formats, patterns) are kept as they are.
const JSON_SCHEMA: z.ZodType<JsonSchema> = z.lazy(() =>
    z.looseObject({
        type: z.union([z.string(), z.array(z.string())]).optional(),
        const: z.unknown().optional(),
        description: z.string().optional(),
        properties: z.record(z.string(), JSON_SCHEMA).optional(),
        required: z.array(z.string()).optional(),
        items: JSON_SCHEMA.optional(),
        additionalProperties: z.boolean().optional(),
    }),
);

// Without "no other fields": the tests hold tack to that, but clients should expect new ones.
function jsonSchema(schema: z.ZodType): JsonSchema {
    const { $schema: _, ...json } = z.toJSONSchema(schema, {
        override: ({ jsonSchema }) => {
            delete jsonSchema.additionalProperties;
        },
    });
    return JSON_SCHEMA.parse(json);
}

function typeName(schema: JsonSchema): string {
    if (schema.items) {
        return `list of ${typeName(schema.items)}`;
    }
    return schema.const === undefined
        ? [schema.type].flat().join(" or ")
        : JSON.stringify(schema.const);
}

// The fields of an object, or of the objects in a list; none for anything else.
export function fields(schema: z.ZodType): Field[] {
    const json = jsonSchema(schema);
    const { properties = {}, required = [] } = json.items ?? json;
    return Object.entries(properties).map(([name, field]) => ({
        name,
        type: typeName(field),
        optional: !required.includes(name),
        description: field.description ?? "",
    }));
}

export function curl(endpoint: Endpoint): string {
    const { method, path, query, body } = endpoint;
    const url = `${API_URL}${path}${
        query ? `?${new URLSearchParams({ [query.name]: query.example })}` : ""
    }`;
    return [
        `curl${method === "GET" ? "" : ` -X ${method}`} "${url}"`,
        ...(needsToken(endpoint) ? ['-H "token: $TACK_TOKEN"'] : []),
        ...(body
            ? ['-H "content-type: application/json"', `-d '${JSON.stringify(body.example)}'`]
            : []),
    ].join(" \\\n  ");
}

// An endpoint as /docs shows it: plain data, so the page doesn't carry the schemas to the browser.
export type EndpointDoc = {
    id: string;
    method: string;
    path: string;
    summary: string;
    details: string;
    needs: Endpoint["needs"];
    request: Field[];
    curl: string;
    answer: { status: number; fields: Field[]; example: string };
    refusal: { status: number; when: string; example: string } | null;
};

const pretty = (example: unknown) => JSON.stringify(example, null, 2);

export function endpointDoc(endpoint: Endpoint): EndpointDoc {
    const { method, path, summary, details = "", needs, query, body, answer } = endpoint;
    const status = answer.status ?? 200;
    const { refusal } = endpoint;
    return {
        id: `${method}${path}`
            .toLowerCase()
            .replace(/[^a-z]+/g, "-")
            .replace(/-$/, ""),
        method,
        path,
        summary,
        details,
        needs,
        request: [
            ...(query
                ? [
                      {
                          name: query.name,
                          type: "string, in the url",
                          optional: true,
                          description: query.description,
                      },
                  ]
                : []),
            ...(body ? fields(body.schema) : []),
        ],
        curl: curl(endpoint),
        answer:
            status === 204
                ? { status, fields: [], example: "" }
                : { status, fields: fields(answer.schema), example: pretty(answer.example) },
        refusal: refusal
            ? {
                  status: refusal.status,
                  when: refusal.when,
                  example: JSON.stringify(refusal.example),
              }
            : null,
    };
}

const content = ({ schema, example }: { schema: z.ZodType; example: unknown }) => ({
    "application/json": { schema: jsonSchema(schema), example },
});

// A scope, as OpenAPI says it: what the token, sent either way, must allow.
function security({ needs }: Endpoint) {
    if (needs === null) {
        return [];
    }
    const scopes = needs === "key" ? [] : [needs];
    return [{ token: scopes }, { bearer: scopes }];
}

type Response = { description: string; content?: ReturnType<typeof content> };

const response = (
    description: string,
    refusal: { schema: z.ZodType; example: unknown },
): Response => ({ description, content: content(refusal) });

function operation(endpoint: Endpoint) {
    const { path, summary, details, query, body, answer, refusal } = endpoint;
    const status = String(answer.status ?? 200);
    const notAllowed = unauthorized(endpoint);
    const noScope = forbidden(endpoint);
    const responses: Record<string, Response> = {
        [status]:
            status === "204"
                ? { description: summary }
                : { description: summary, content: content(answer) },
        ...(notAllowed ? { "401": response("Not logged in", notAllowed) } : {}),
        ...(noScope ? { "403": response(`A key without ${endpoint.needs}`, noScope) } : {}),
        ...(refusal ? { [refusal.status]: response(refusal.when, refusal) } : {}),
    };
    const pathParts = [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
    return {
        operationId: endpointDoc(endpoint).id,
        summary,
        description: details,
        security: security(endpoint),
        parameters: [
            ...pathParts.map((name) => ({
                name,
                in: "path",
                required: true,
                schema: { type: "string" },
            })),
            ...(query
                ? [
                      {
                          name: query.name,
                          in: "query",
                          required: false,
                          description: query.description,
                          example: query.example,
                          schema: { type: "string" },
                      },
                  ]
                : []),
        ],
        requestBody: body && { required: true, content: content(body) },
        responses,
    };
}

// The OpenAPI 3.1 document, for API clients, generators and agents.
export function openApi(endpoints: Endpoint[], version: string) {
    const paths: Record<string, Record<string, ReturnType<typeof operation>>> = {};
    for (const endpoint of endpoints) {
        paths[endpoint.path] = {
            ...paths[endpoint.path],
            [endpoint.method.toLowerCase()]: operation(endpoint),
        };
    }
    return {
        openapi: "3.1.0",
        info: {
            title: "tagpin",
            version,
            description: `Save links with tags, and find them again. A saved link is a pin; in paths, fields and scopes it has its older name, tack. Guide: ${API_URL}/docs`,
        },
        servers: [{ url: API_URL }],
        components: {
            securitySchemes: {
                token: {
                    type: "apiKey",
                    in: "header",
                    name: "token",
                    description:
                        "An API key (tack_…, made in settings), a 15-minute token from one (tackt_…, POST /api/key-tokens), or a token from logging in (POST /api/token). A key or a token from one may do only what its scopes allow.",
                },
                bearer: {
                    type: "http",
                    scheme: "bearer",
                    description: "The same, as Authorization: Bearer",
                },
            },
        },
        paths,
    };
}
