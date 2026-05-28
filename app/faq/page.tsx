import { getPublicSiteContent } from "@/lib/site-content";

export default async function FaqPage() {
  const content = (await getPublicSiteContent()).faq;

  return (
    <section className="nexora-section">
      <div className="container max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">{content.eyebrow}</p>
        <h1 className="mt-3 text-4xl font-semibold text-primary md:text-6xl">{content.headline}</h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">{content.body}</p>
        <div className="mt-10 space-y-4">
          {content.items.map((item) => (
            <div key={item.question} className="rounded-lg border bg-white p-6">
              <h2 className="font-semibold">{item.question}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
