import * as z from "zod";

export enum Command {
    focus_nav_add,
}

// What a "tack_command" event carries.
export const COMMAND_DETAIL = z.object({ command: z.enum(Command) });
