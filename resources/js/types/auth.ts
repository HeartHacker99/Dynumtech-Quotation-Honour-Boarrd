export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    organisation_name: string | null;
    logo_path: string | null;
    profile_photo_path: string | null;
    profile_photo_url?: string | null;
    is_super_admin: boolean;
    is_active: boolean;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User | null;
};

export type TwoFactorConfigContent = {
    title: string;
    description: string;
    buttonText: string;
};
