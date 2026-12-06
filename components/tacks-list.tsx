import type { Tack } from "../pages/api/tack/types";
import TackItem from "./tack-item";

export default function TacksList({
    tacks = [],
    tagOnClick,
    canEdit = false,
    canReadText = false,
}: {
    tacks: Array<Tack>;
    tagOnClick?: (tag: string) => void;
    canEdit?: boolean;
    canReadText?: boolean;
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
                        ></TackItem>
                    </div>
                );
            })}
        </>
    );
}
