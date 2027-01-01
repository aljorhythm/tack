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

    // always on the page, empty between toasts: a screen reader says what changes in a status it
    // already knows, and can miss one that arrives with its message
    return (
        <div
            role="status"
            className={
                isVisible
                    ? // at the bottom, clear of the navbar's url field; full width less a gutter on phone
                      "fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md rounded-md border-l-4 border-orange-500 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 shadow-lg sm:bottom-6"
                    : "sr-only"
            }
        >
            {isVisible ? message : null}
        </div>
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
