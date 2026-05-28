import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string; error?: string; resent?: string }> }) {
  const params = await searchParams;
  return (
    <section className="nexora-section">
      <div className="container max-w-md">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Verify your email</CardTitle>
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code sent from noreply@nexoraneo.com.
            </p>
          </CardHeader>
          <CardContent>
            {params.error ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Verification failed. Check the code and try again.
              </div>
            ) : null}
            {params.resent ? (
              <div className="mb-4 rounded-md border border-secondary/30 bg-secondary/10 px-3 py-2 text-sm text-primary">
                A new verification code has been sent.
              </div>
            ) : null}
            <form action="/api/auth/verify-email" method="post" className="space-y-4">
              <div>
                <Label>Email</Label>
                <Input name="email" type="email" autoComplete="email" required defaultValue={params.email ?? ""} />
              </div>
              <div>
                <Label>Verification code</Label>
                <Input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
              </div>
              <Button className="w-full" type="submit">Verify and continue</Button>
            </form>
            <form action="/api/auth/resend-verification" method="post" className="mt-3">
              <div className="mb-3">
                <Label>Email for new code</Label>
                <Input name="email" type="email" autoComplete="email" required defaultValue={params.email ?? ""} />
              </div>
              <Button className="w-full" type="submit" variant="outline">Resend code</Button>
            </form>
            <p className="mt-4 text-sm text-muted-foreground">
              Already verified? <Link className="font-semibold text-primary" href="/login">Login</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
