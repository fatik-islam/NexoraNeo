type TermsSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  lead?: string;
};

const sections: TermsSection[] = [
  {
    title: "Introduction",
    paragraphs: [
      "Welcome to NexoraNeo. By accessing or using our website, services, training programs, workshops, professional development sessions, research support services, or related content, you agree to comply with and be bound by these Terms and Conditions.",
      "If you do not agree with these Terms and Conditions, please do not use our website or services."
    ],
    bullets: [
      "Services include PD sessions, webinars, workshops, training programs, consultations, research guidance, report writing support, proposal development support, academic resources, and related activities.",
      "User refers to any person accessing or using the website.",
      "Organization refers to the company or institution operating the website."
    ]
  },
  {
    title: "Registration",
    bullets: [
      "Registration for PD sessions is subject to availability.",
      "Confirmation will be provided through email or the website portal."
    ]
  },
  {
    title: "Fees and Payments",
    bullets: [
      "Fees for paid sessions must be completed before access is granted.",
      "Prices are listed in the applicable currency and may change without prior notice.",
      "Additional taxes or transaction charges may apply."
    ]
  },
  {
    title: "Cancellation and Refund Policy",
    bullets: [
      "All fees paid for PD sessions, workshops, webinars, training programs, or research-related services are non-refundable.",
      "No refund may be issued for missed sessions or partial attendance.",
      "The organization reserves the right to cancel or reschedule sessions."
    ]
  },
  {
    title: "Certification",
    bullets: [
      "Certificates may be issued upon successful participation or completion.",
      "Issuance of certificates is subject to attendance and 40-minute session completion requirements."
    ]
  },
  {
    title: "Research and Academic Support Services",
    paragraphs: [
      "Research-related services are intended for guidance, mentoring, and educational support purposes only. NexoraNeo is not responsible for academic penalties arising from misuse of services."
    ],
    bullets: [
      "Research mentoring",
      "Proposal guidance",
      "Academic editing",
      "Data analysis support",
      "Literature review guidance",
      "Report writing support",
      "Training on research methodologies"
    ]
  },
  {
    title: "Intellectual Property",
    bullets: [
      "All website content, training materials, presentations, videos, templates, logos, graphics, and research resources are the intellectual property of the organization unless otherwise stated.",
      "Users may not reproduce, distribute, modify, or commercially use materials without written permission."
    ]
  },
  {
    title: "User Conduct",
    bullets: [
      "Use abusive, offensive, or discriminatory language.",
      "Disrupt sessions or interfere with website functionality.",
      "Upload harmful software or malicious content.",
      "Share confidential training materials without authorization."
    ],
    lead: "Users agree not to:"
  },
  {
    title: "Privacy and Data Protection",
    bullets: [
      "Personal information collected through registrations or inquiries will be handled according to the Privacy Policy.",
      "The organization may collect names, contact details, payment details, attendance records, and feedback for operational purposes.",
      "Data will not be shared with unauthorized third parties except where required by law."
    ]
  },
  {
    title: "Recording and Media Consent",
    bullets: [
      "Online sessions may be recorded, and photographs, screenshots, or videos may be taken during sessions for quality, training, educational, promotional, or documentation purposes.",
      "By participating, users consent to possible recording unless otherwise specified.",
      "Participants may not record sessions without prior written permission."
    ]
  },
  {
    title: "Limitation of Liability",
    bullets: [
      "The organization does not guarantee specific career, academic, or research outcomes.",
      "The organization shall not be liable for indirect, incidental, or consequential damages arising from the use of services.",
      "Users participate in training and research activities at their own discretion."
    ]
  },
  {
    title: "Third-Party Links and Resources",
    paragraphs: [
      "The website may include links to third-party websites or tools. The organization is not responsible for the content, policies, or practices of such external sites."
    ]
  },
  {
    title: "Modification of Services",
    lead: "The organization reserves the right to:",
    bullets: [
      "Modify training schedules.",
      "Change speakers or facilitators.",
      "Revise pricing or service offerings.",
      "Update these Terms and Conditions at any time."
    ]
  },
  {
    title: "Termination",
    lead: "The organization may suspend or terminate access to services for:",
    bullets: [
      "Violation of policies.",
      "Misconduct during sessions.",
      "Unauthorized sharing of materials.",
      "Non-payment of fees."
    ]
  },
  {
    title: "Governing Law",
    paragraphs: [
      "These Terms and Conditions are governed by the laws of Victoria, Australia. Any disputes will be subject to the jurisdiction of the appropriate courts in Victoria, Australia."
    ]
  },
  {
    title: "Disclaimer",
    paragraphs: [
      "The information and training provided through the website are for educational and professional development purposes only. Users should independently verify information before making academic, professional, or business decisions."
    ]
  }
];

export default function TermsPage() {
  return (
    <div className="bg-background">
      <section className="border-b bg-white">
        <div className="container py-16 md:py-20">
          <div className="max-w-4xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Terms & Conditions</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight text-primary md:text-6xl">
              Terms governing the use of NexoraNeo services
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground md:text-lg">
              These terms apply to the website, professional development sessions, research support
              services, consultations, webinars, workshops, and related activities provided by NexoraNeo.
            </p>
          </div>
        </div>
      </section>

      <section className="nexora-section">
        <div className="container max-w-5xl space-y-5">
          {sections.map((section) => (
            <article key={section.title} className="rounded-[24px] border border-border/70 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-2xl font-semibold text-primary">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-sm leading-7 text-muted-foreground md:text-base">
                  {paragraph}
                </p>
              ))}
              {section.lead ? (
                <p className="mt-4 text-sm font-medium leading-7 text-primary md:text-base">{section.lead}</p>
              ) : null}
              {section.bullets?.length ? (
                <ul className="mt-4 grid gap-3 text-sm leading-7 text-muted-foreground md:text-base">
                  {section.bullets.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-[0.78rem] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
