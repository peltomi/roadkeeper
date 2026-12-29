import { backend } from "./backend";

export type AuthState =
  | { status: "signed-out" }
  | { status: "no-access"; email: string }
  | { status: "admin"; email: string }
  | { status: "error"; message: string };

// Signed in and listed in public.admins? RLS lets a user read only their own row.
export async function getAuthState(): Promise<AuthState> {
  const { data, error } = await backend().auth.getSession();
  if (error) return { status: "error", message: "Cannot reach the server." };
  const user = data.session?.user;
  if (!user) return { status: "signed-out" };
  const email = user.email ?? "";
  const { data: row, error: adminError } = await backend()
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (adminError) return { status: "error", message: "Cannot check access." };
  return row ? { status: "admin", email } : { status: "no-access", email };
}
