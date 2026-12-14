import { Component } from "react";

type Props = {
    children: React.ReactNode;
    /** The page's path: another page draws again. */
    retry: string;
};
type State = { failed: false } | { failed: true; error: unknown };

/**
 * Catches an error thrown while drawing the page and says what failed in its place, so the navbar
 * and the footer stay instead of the whole app going blank.
 */
export class PageErrorBoundary extends Component<Props, State> {
    override state: State = { failed: false };

    static getDerivedStateFromError(error: unknown): State {
        return { failed: true, error };
    }

    override componentDidUpdate(previous: Props) {
        if (this.state.failed && previous.retry !== this.props.retry)
            this.setState({ failed: false });
    }

    override render() {
        if (!this.state.failed) return this.props.children;
        const { error } = this.state;
        return (
            <p role="alert" className="px-4 text-sm text-red-700">
                Couldn&apos;t show this page:{" "}
                {error instanceof Error ? error.message : String(error)}
            </p>
        );
    }
}
