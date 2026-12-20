import * as z from "zod";
import type { Endpoint } from "./api";
import { API_URL, NOT_LOGGED_IN } from "./api";

// What /docs and /api/openapi show of the endpoints in api.ts.

export type Field = { name: string; type: string; optional: boolean; description: string };

type JsonSchema = {
    type?: string | string[]; // a list: any of them
    const?: unknown;
    description?: string;
    properties?: Record<string, JsonSchema>;
    required?: string[];
    items?: JsonSchema;
    additionalProperties?: boolean;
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

export function curl({ method, path, needsToken, query, body }: Endpoint): string {
    const url = `${API_URL}${path}${
        query ? `?${new URLSearchParams({ [query.name]: query.example })}` : ""
    }`;
    return [
        `curl${method === "GET" ? "" : ` -X ${method}`} "${url}"`,
        ...(needsToken ? ['-H "token: $TACK_TOKEN"'] : []),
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
    needsToken: boolean;
    request: Field[];
    curl: string;
    answer: { fields: Field[]; example: string };
    refusal: { status: number; when: string; example: string } | null;
};

const pretty = (example: unknown) => JSON.stringify(example, null, 2);

export function endpointDoc(endpoint: Endpoint): EndpointDoc {
    const { method, path, summary, details = "", needsToken, query, body, answer } = endpoint;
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
        needsToken,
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
        answer: { fields: fields(answer.schema), example: pretty(answer.example) },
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

function operation(endpoint: Endpoint) {
    const { path, summary, details, needsToken, query, body, answer, refusal } = endpoint;
    const pathParts = [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
    return {
        operationId: endpointDoc(endpoint).id,
        summary,
        description: details,
        security: needsToken ? [{ token: [] }] : [],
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
        responses: {
            "200": { description: summary, content: content(answer) },
            ...(needsToken
                ? { "401": { description: "Not logged in", content: content(NOT_LOGGED_IN) } }
                : {}),
            ...(refusal
                ? { [refusal.status]: { description: refusal.when, content: content(refusal) } }
                : {}),
        },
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
            title: "tack",
            version,
            description: `Save links with tags, and find them again. Guide: ${API_URL}/docs`,
        },
        servers: [{ url: API_URL }],
        components: {
            securitySchemes: {
                token: {
                    type: "apiKey",
                    in: "header",
                    name: "token",
                    description: "From POST /api/token",
                },
            },
        },
        paths,
    };
}
