import type { Tack } from "../lib/tacks/tack";
import TackItem from "./tack-item";

// The page's tacks, and those deleted here that it no longer has (it got its tacks again since), each
// in its place, newest first: its row still has an undo.
export function withDeleted(tacks: Tack[], deleted: Tack[]): Tack[] {
    const gone = deleted.filter(({ id }) => !tacks.some((tack) => tack.id === id));
    const savedAt = (tack: Tack) => new Date(tack.created_at).getTime();
    return [...tacks, ...gone].sort((a, b) => savedAt(b) - savedAt(a));
}

export default function TacksList({
    tacks = [],
    tagOnClick,
    canEdit = false,
    canReadText = false,
    onDelete,
    onRestore,
}: {
    tacks?: Array<Tack>;
    tagOnClick?: (tag: string) => void;
    canEdit?: boolean;
    canReadText?: boolean;
    onDelete?: (tack: Tack) => void;
    onRestore?: (tack: Tack) => void;
}) {
    return (
        <>
            {tacks.map((tack) => {
                return (
                    <div key={tack.id} className="tack w-full">
                        <TackItem
                            tagOnClick={tagOnClick}
                            tack={tack}
                            canEdit={canEdit}
                            canReadText={canReadText}
                            onDelete={onDelete}
                            onRestore={onRestore}
                        ></TackItem>
                    </div>
                );
            })}
        </>
    );
}
