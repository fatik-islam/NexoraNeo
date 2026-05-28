import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <section className="nexora-section">
      <div className="container max-w-md">
        <Card className="bg-white">
          <CardHeader><CardTitle>Reset your password</CardTitle></CardHeader>
          <CardContent>
            {params.error ? (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Enter a valid account email.
              </div>
            ) : null}
            <form action="/api/auth/forgot-password" method="post" className="space-y-4">
              <div><Label>Email</Label><Input name="email" type="email" autoComplete="email" required /></div>
              <Button className="w-full" type="submit">Send reset code</Button>
            </form>
            <p className="mt-4 text-sm text-muted-foreground">Remembered it? <Link className="font-semibold text-primary" href="/login">Login</Link></p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
