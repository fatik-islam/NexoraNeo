import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const params = await searchParams;
  const errorMessage = params.error === "oauth_failed"
    ? "Google sign in could not be started. Please try again."
    : params.error === "oauth_expired"
      ? "Google sign in expired before it could be completed. Try again."
    : params.error === "oauth_exchange"
      ? "Google sign in returned, but the authorization code could not be exchanged. Try again."
    : params.error === "oauth_profile"
      ? "Google sign in succeeded, but your NexoraNeo profile could not be prepared. Try again."
    : params.error === "oauth_provider"
      ? "Only Google sign in is enabled right now."
    : params.error?.startsWith("oauth")
      ? "Google sign in could not be completed. Try again. If this email already has a NexoraNeo account, it will now be linked automatically."
    : params.error === "email-link"
      ? "That email verification link is invalid or has expired."
    : params.error
      ? "Login failed. Check your credentials or verify your email first."
      : null;

  return (
    <section className="nexora-section">
      <div className="container max-w-md">
        <Card className="bg-white">
          <CardHeader><CardTitle>Login to NexoraNeo</CardTitle></CardHeader>
          <CardContent>
            {errorMessage ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {errorMessage}
              </div>
            ) : null}
            {params.notice === "password-reset" ? (
              <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Password updated. You can now log in.
              </div>
            ) : null}
            {params.notice === "email-updated" ? (
              <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Email verified. You can now log in with your new email address.
              </div>
            ) : null}
            <form action="/api/auth/oauth" method="post">
              <input type="hidden" name="provider" value="google" />
              <input type="hidden" name="intent" value="login" />
              <Button className="w-full justify-center" type="submit" variant="outline">
                <GoogleLogo />
                Continue with Google
              </Button>
            </form>
            <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
            </div>
            <form action="/api/auth/login" method="post" className="space-y-4">
              <div><Label>Email</Label><Input name="email" type="email" autoComplete="email" required /></div>
              <div><Label>Password</Label><PasswordInput name="password" autoComplete="current-password" required minLength={6} /></div>
              <Button className="w-full" type="submit">Login</Button>
            </form>
            <p className="mt-3 text-sm"><Link className="font-semibold text-primary" href="/forgot-password">Forgot Password?</Link></p>
            <p className="mt-4 text-sm text-muted-foreground">New to NexoraNeo? <Link className="font-semibold text-primary" href="/signup">Create an Account</Link></p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.7 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.4 0-.6-.1-1.1-.2-1.9z" />
      <path fill="#4285F4" d="M21.1 12.1c0-.6-.1-1.1-.2-1.9H12v3.9h5.4c-.2 1.1-.9 2-1.9 2.6l3 2.3c1.8-1.6 2.6-4 2.6-6.9z" />
      <path fill="#FBBC05" d="M6.1 14.3c-.2-.6-.4-1.4-.4-2.3s.1-1.6.4-2.3l-3.1-2.4C2.7 8.2 2.5 10.1 2.5 12s.2 3.8.6 5.4z" />
      <path fill="#34A853" d="M12 21.5c2.6 0 4.8-.9 6.4-2.5l-3-2.3c-.8.6-2 1.1-3.4 1.1-3.2 0-5.9-2.7-5.9-6 0-.8.2-1.6.4-2.3l-3.1-2.4C2.7 8.2 2.5 10.1 2.5 12c0 5.3 4.3 9.5 9.5 9.5z" />
    </svg>
  );
}
