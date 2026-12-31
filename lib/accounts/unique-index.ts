import type { IndexDescriptionInfo } from "mongodb";

// Whether one of a collection's indexes stops any two documents from sharing the field, whatever the
// index is called. A partial or sparse one only covers some of them.
export function hasUniqueIndex(indexes: IndexDescriptionInfo[], field: string): boolean {
    return indexes.some(
        ({ key, unique, partialFilterExpression, sparse }) =>
            unique &&
            !partialFilterExpression &&
            !sparse &&
            Object.keys(key).length === 1 &&
            field in key,
    );
}
