export type UserType = {
    id: string;
    email: string;
    username: string;
};

export type SignUpResponse = {
    errors: { [key: string]: string };
    id?: string;
};
