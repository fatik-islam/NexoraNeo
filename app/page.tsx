import { HomepageLiveRefresh } from "@/components/homepage-live-refresh";
import { Cta, Categories, Facilitators, Testimonials, UpcomingSessions } from "@/components/sections/home-sections";
import { Hero } from "@/components/sections/hero";
import { getPublicHomeData } from "@/lib/data";
import { getPublicSiteContent } from "@/lib/site-content";

export default async function HomePage() {
  const [data, siteContent] = await Promise.all([getPublicHomeData(), getPublicSiteContent()]);
  return (
    <>
      <Hero content={siteContent.hero} />
      <Categories templates={data.templates} content={siteContent.home} />
      <UpcomingSessions sessions={data.templates} instances={data.instances} />
      <Facilitators facilitators={data.facilitators} />
      <Testimonials reviews={data.reviews} />
      <Cta />
      <HomepageLiveRefresh />
    </>
  );
}
