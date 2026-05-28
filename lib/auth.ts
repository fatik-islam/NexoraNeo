import { cache } from "react";
import { redirect } from "next/navigation";
import { createAdminClient, createServerClient, getAccessToken } from "@/lib/insforge";
import type { Profile, Role } from "@/lib/types";

type InsForgeUser = {
  id: string;
  email: string;
  profile?: { name?: string; avatar_url?: string };
};

type ProfileDesiredFields = {
  email: string;
  full_name: string;
  avatar_url: string | null;
};

type ProfileClient = ReturnType<typeof createAdminClient> | ReturnType<typeof createServerClient>;

const profileSyncRetryDelaysMs = [0, 150, 500, 1200];

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function desiredProfileFields(user: InsForgeUser, fullName?: string) {
  const email = normalizeEmail(user.email);
  return {
    email,
    full_name: fullName || user.profile?.name || email,
    avatar_url: user.profile?.avatar_url ?? null
  };
}

function buildProfilePatch(existing: Profile, desired: ProfileDesiredFields) {
  const patch: Record<string, string | null> = {};
  if (existing.email !== desired.email) patch.email = desired.email;
  if (existing.full_name !== desired.full_name && desired.full_name) patch.full_name = desired.full_name;
  if (desired.avatar_url && existing.avatar_url !== desired.avatar_url) patch.avatar_url = desired.avatar_url;
  return patch;
}

function isRetryableProfileSyncError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error ?? "").toLowerCase();
  return [
    "foreign key",
    "violates",
    "constraint",
    "fetch failed",
    "timed out",
    "timeout",
    "network"
  ].some((fragment) => message.includes(fragment));
}

async function updateProfileRecord(client: ProfileClient, existing: Profile, desired: ProfileDesiredFields) {
  const patch = buildProfilePatch(existing, desired);
  if (!Object.keys(patch).length) return existing;

  const { data, error } = await client.database
    .from("profiles")
    .update(patch)
    .eq("id", existing.id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Profile;
}

async function insertProfileRecord(client: ProfileClient, userId: string, desired: ProfileDesiredFields) {
  const { data, error } = await client.database
    .from("profiles")
    .insert([
      {
        auth_user_id: userId,
        full_name: desired.full_name,
        email: desired.email,
        role: "user",
        avatar_url: desired.avatar_url
      }
    ])
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Profile;
}

async function ensureProfileOnce(user: InsForgeUser, fullName?: string, accessToken?: string | null) {
  const desired = desiredProfileFields(user, fullName);
  const token = accessToken ?? await getAccessTokenCached();
  const userClient = token ? createServerClient(token) : null;

  if (userClient) {
    const { data: selfProfile } = await userClient.database
      .from("profiles")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (selfProfile) {
      return updateProfileRecord(userClient, selfProfile as Profile, desired);
    }
  }

  let adminError: unknown;
  try {
    const admin = createAdminClient();

    const { data: existing } = await admin.database
      .from("profiles")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (existing) {
      return updateProfileRecord(admin, existing as Profile, desired);
    }

    const { data: existingByEmail } = await admin.database
      .from("profiles")
      .select("*")
      .eq("email", desired.email)
      .maybeSingle();

    if (existingByEmail) {
      const patch: Record<string, string | null> = { auth_user_id: user.id };
      if (existingByEmail.full_name !== desired.full_name && desired.full_name) patch.full_name = desired.full_name;
      if (desired.avatar_url && existingByEmail.avatar_url !== desired.avatar_url) patch.avatar_url = desired.avatar_url;

      const { data, error } = await admin.database
        .from("profiles")
        .update(patch)
        .eq("id", existingByEmail.id)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data as Profile;
    }

    return insertProfileRecord(admin, user.id, desired);
  } catch (error) {
    adminError = error;
  }

  if (!userClient) {
    throw adminError instanceof Error ? adminError : new Error("Profile sync failed");
  }

  const { data: selfProfileAfterAdminFailure } = await userClient.database
    .from("profiles")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (selfProfileAfterAdminFailure) {
    return updateProfileRecord(userClient, selfProfileAfterAdminFailure as Profile, desired);
  }

  try {
    return await insertProfileRecord(userClient, user.id, desired);
  } catch {
    throw adminError instanceof Error ? adminError : new Error("Profile sync failed");
  }
}

const getAccessTokenCached = cache(async () => getAccessToken());

export const getCurrentUser = cache(async function getCurrentUser() {
  const token = await getAccessTokenCached();
  if (!token) return null;
  const client = createServerClient(token);
  const { data, error } = await client.auth.getCurrentUser();
  if (error || !data?.user) return null;
  return data.user as InsForgeUser;
});

export const getCurrentProfile = cache(async function getCurrentProfile() {
  const user = await getCurrentUser();
  if (!user) return null;
  const token = await getAccessTokenCached();
  if (!token) return null;
  const client = createServerClient(token);
  const { data } = await client.database
    .from("profiles")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  return data as Profile | null;
});

export async function ensureProfile(user: InsForgeUser, fullName?: string, accessToken?: string | null) {
  let lastError: unknown;

  for (const delayMs of profileSyncRetryDelaysMs) {
    if (delayMs) {
      await sleep(delayMs);
    }

    try {
      return await ensureProfileOnce(user, fullName, accessToken);
    } catch (error) {
      lastError = error;
      if (!isRetryableProfileSyncError(error)) {
        throw error;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Profile sync failed");
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await ensureProfile(user);
  return user;
}

export async function requireProfile(allowed?: Role[]) {
  const user = await requireUser();
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (allowed && !allowed.includes(profile.role)) redirect("/dashboard?error=unauthorized");
  return { user, profile };
}

export function hasRole(profile: Profile | null, allowed: Role[]) {
  return !!profile && allowed.includes(profile.role);
}
