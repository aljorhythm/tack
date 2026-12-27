import { hash, verify } from "@node-rs/bcrypt";

// Passwords are kept as bcrypt hashes. The native bcrypt works on its own threads: one written in
// JavaScript (bcryptjs, until 2026-12-27) stops the server answering anyone else meanwhile, over a
// second for a burst of logins.
const COST = 10;

export async function hashPassword(password: string): Promise<string> {
    return await hash(password, { cost: COST });
}

export async function isPasswordOf(stored: string, password: string): Promise<boolean> {
    return await verify(password, stored);
}
