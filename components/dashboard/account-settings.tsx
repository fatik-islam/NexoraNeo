import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import type { Profile } from "@/lib/types";

const savedMessages: Record<string, string> = {
  profile: "Profile updated.",
  "profile-email-requested": "Email change requested. Check your new inbox for the verification link from noreply@nexoraneo.com.",
  "profile-email-resent": "Verification link sent again from noreply@nexoraneo.com.",
  "profile-email-cancelled": "Pending email change cancelled.",
  "profile-email-verified": "Your email address has been updated.",
  password: "Password changed."
};

const errorMessages: Record<string, string> = {
  profile: "Profile update failed. Check the name and email.",
  "profile-email": "Email change could not be started. Check the new address and try again.",
  "profile-email-resend": "Verification link could not be sent again.",
  "profile-email-cancel": "There is no pending email change to cancel.",
  "profile-email-link": "That verification link is invalid or expired.",
  password: "Password change failed. Check your current password and confirmation.",
  delete: "Account deletion failed. Check your password.",
  "delete-admin": "The admin account cannot be deleted from the dashboard."
};

export function AccountSettings({
  profile,
  redirectTo,
  saved,
  error,
  pendingEmailChange
}: {
  profile: Profile;
  redirectTo: string;
  saved?: string;
  error?: string;
  pendingEmailChange?: {
    new_email: string;
    expires_at: string;
  } | null;
}) {
  const canDelete = profile.role !== "admin";

  return (
    <div className="space-y-5">
      {saved && savedMessages[saved] ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{savedMessages[saved]}</div>
      ) : null}
      {error && errorMessages[error] ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorMessages[error]}</div>
      ) : null}

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Account details</CardTitle>
          <p className="text-sm text-muted-foreground">Role: <Badge>{profile.role}</Badge></p>
        </CardHeader>
        <CardContent>
          <form action="/api/account/profile" method="post" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <div><Label>Full name</Label><Input name="fullName" autoComplete="name" required defaultValue={profile.full_name} /></div>
            <div>
              <Label>Email</Label>
              <Input name="email" type="email" autoComplete="email" required defaultValue={profile.email} />
              <p className="mt-2 text-xs text-muted-foreground">
                Your sign-in email stays on <strong>{profile.email}</strong> until the new address is verified from the link sent by <strong>noreply@nexoraneo.com</strong>.
              </p>
            </div>
            <div className="md:col-span-2"><Button type="submit">Save account details</Button></div>
          </form>
        </CardContent>
      </Card>

      {pendingEmailChange ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Pending email change</CardTitle>
            <p className="text-sm text-muted-foreground">
              We are waiting for verification on <strong>{pendingEmailChange.new_email}</strong>.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              The verification link from <strong>noreply@nexoraneo.com</strong> expires on {new Date(pendingEmailChange.expires_at).toLocaleString("en-AU")}.
            </p>
            <div className="flex flex-wrap gap-3">
              <form action="/api/account/email-change/resend" method="post">
                <input type="hidden" name="redirectTo" value={redirectTo} />
                <Button type="submit" variant="outline">Send verification link again</Button>
              </form>
              <form action="/api/account/email-change/cancel" method="post">
                <input type="hidden" name="redirectTo" value={redirectTo} />
                <Button type="submit" variant="ghost">Cancel pending change</Button>
              </form>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="bg-white">
        <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
        <CardContent>
          <form action="/api/account/password" method="post" className="grid gap-4 md:grid-cols-3">
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <div><Label>Current password</Label><PasswordInput name="currentPassword" autoComplete="current-password" required /></div>
            <div><Label>New password</Label><PasswordInput name="newPassword" autoComplete="new-password" required minLength={6} /></div>
            <div><Label>Confirm password</Label><PasswordInput name="confirmPassword" autoComplete="new-password" required minLength={6} /></div>
            <div className="md:col-span-3"><Button type="submit">Update password</Button></div>
          </form>
        </CardContent>
      </Card>

      {canDelete ? (
        <Card className="border-destructive/25 bg-white">
          <CardHeader>
            <CardTitle>Delete account</CardTitle>
            <p className="text-sm text-muted-foreground">This permanently removes your account and related dashboard records.</p>
          </CardHeader>
          <CardContent>
            <form action="/api/account/delete" method="post" className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <div><Label>Enter password to confirm</Label><PasswordInput name="password" autoComplete="current-password" required /></div>
              <Button type="submit" variant="destructive">Delete account</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
