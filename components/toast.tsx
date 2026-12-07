import React, { useEffect, useState } from "react";
import { createGlobalState } from "react-hooks-global-state";

type ToastProps = { id: number; milliseconds: number; message: string | null };

const { useGlobalState } = createGlobalState<{ toastOptions: ToastProps }>({
    toastOptions: {
        id: 0,
        milliseconds: 0,
        message: "",
    },
});

export function Toast({ milliseconds, message, id }: ToastProps) {
    // each toast (a new id) shows until its time is up
    const [expiredId, setExpiredId] = useState<number | null>(null);
    useEffect(() => {
        if (milliseconds <= 0) return;
        const timer = setTimeout(() => setExpiredId(id), milliseconds);
        return () => clearTimeout(timer);
    }, [id, milliseconds]);
    const isVisible = milliseconds > 0 && expiredId !== id;

    return isVisible ? (
        <div
            role="status"
            className="bg-slate-200 p-4 rounded"
            style={{
                position: "fixed",
                left: "50%",
                transform: "translateX(-50%)",
                top: "3%",
            }}
        >
            {message}{" "}
        </div>
    ) : (
        <></>
    );
}

export function GlobalToast() {
    const [toastOptions] = useGlobalState("toastOptions");
    return (
        <Toast
            id={toastOptions.id}
            milliseconds={toastOptions.milliseconds}
            message={toastOptions.message}
        />
    );
}

export function useToast(): [(message: string, milliseconds: number) => void] {
    const [toastOptions, setToastOptions] = useGlobalState("toastOptions");
    return [
        function (message: string, milliseconds: number) {
            setToastOptions({
                id: new Date().getTime(),
                milliseconds,
                message,
            });
        },
    ];
}
