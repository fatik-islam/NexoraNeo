import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getCertificateVerification } from "@/lib/data";
import { formatDateTime } from "@/lib/utils";

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cert = await getCertificateVerification(code);
  return (
    <section className="nexora-section">
      <div className="container max-w-3xl">
        <Card className="bg-white">
          <CardHeader>
            <StatusBadge
              status={cert?.status === "issued" ? "valid_certificate" : cert ? "revoked" : "not_found"}
              label={cert?.status === "issued" ? "Valid certificate" : cert ? "Revoked" : "Not found"}
            />
            <CardTitle>Certificate verification</CardTitle>
          </CardHeader>
          <CardContent>
            {!cert ? (
              <p className="text-muted-foreground">No certificate was found for this verification code.</p>
            ) : (
              <dl className="grid gap-4 text-sm md:grid-cols-2">
                <div><dt className="text-muted-foreground">Participant</dt><dd className="font-semibold">{cert.participant_name}</dd></div>
                <div><dt className="text-muted-foreground">Certificate</dt><dd className="font-semibold">{cert.certificate_number}</dd></div>
                <div><dt className="text-muted-foreground">Session</dt><dd className="font-semibold">{cert.session_title}</dd></div>
                <div><dt className="text-muted-foreground">PD hours</dt><dd className="font-semibold">{cert.pd_hours}</dd></div>
                <div><dt className="text-muted-foreground">Completed</dt><dd className="font-semibold">{formatDateTime(cert.completion_date)}</dd></div>
                <div><dt className="text-muted-foreground">Facilitator</dt><dd className="font-semibold">{cert.facilitator_name ?? "NexoraNeo"}</dd></div>
              </dl>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
