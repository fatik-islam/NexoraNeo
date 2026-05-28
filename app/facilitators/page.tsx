import { getActiveFacilitators } from "@/lib/data";
import { ProfileAvatar } from "@/components/ui/profile-avatar";

export default async function FacilitatorsPage() {
  const facilitators = await getActiveFacilitators();
  return (
    <section className="nexora-section">
      <div className="container">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Facilitators</p>
        <h1 className="mt-3 text-4xl font-semibold text-primary md:text-6xl">Practitioners with real implementation experience</h1>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {facilitators.map((f) => (
            <article key={f.id} className="rounded-lg border bg-white p-6">
              <ProfileAvatar name={f.name} src={f.avatar_url} size="lg" className="mb-5" />
              <h2 className="text-xl font-semibold">{f.name}</h2>
              <p className="mt-1 text-secondary">{f.title}</p>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">{f.bio}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
