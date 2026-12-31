import { cloudConfigured } from "./cloud-config";

/**
 * Where the journal is saved, as a fact the copy can branch on.
 *
 * Kept separate from `auth.ts` so the marketing page can say the right thing
 * without pulling Supabase — and a network-capable auth client — into its bundle.
 */
export const cloudBacked = cloudConfigured;
