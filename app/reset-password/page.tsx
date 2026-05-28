import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ email?: string; sent?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <section className="nexora-section">
      <div className="container max-w-md">
        <Card className="bg-white">
          <CardHeader><CardTitle>Enter your reset code</CardTitle></CardHeader>
          <CardContent>
            {params.sent ? (
              <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Check your email from noreply@nexoraneo.com for the 6-digit reset code.
              </div>
            ) : null}
            {params.error ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Password reset failed. Check the code and make sure both passwords match.
              </div>
            ) : null}
            <form action="/api/auth/reset-password" method="post" className="space-y-4">
              <div><Label>Email</Label><Input name="email" type="email" autoComplete="email" required defaultValue={params.email ?? ""} /></div>
              <div><Label>Reset code</Label><Input name="code" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required /></div>
              <div><Label>New password</Label><PasswordInput name="newPassword" autoComplete="new-password" required minLength={6} /></div>
              <div><Label>Confirm new password</Label><PasswordInput name="confirmPassword" autoComplete="new-password" required minLength={6} /></div>
              <Button className="w-full" type="submit">Update password</Button>
            </form>
            <p className="mt-4 text-sm text-muted-foreground">Need a new code? <Link className="font-semibold text-primary" href="/forgot-password">Send another reset code</Link></p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
