const subjects = [
  "gst-registration",
  "gst-return-filing",
  "hsn-codes",
  "gst-invoice",
  "e-way-bill",
  "input-tax-credit",
  "gst-audit",
  "gst-refund",
  "gst-cancellation",
  "gst-compliance",
  "gst-calculator",
  "gst-rates",
  "reverse-charge",
  "composition-scheme",
  "export-under-gst",
  "import-under-gst",
  "gst-lut",
  "gst-notice",
  "gst-appeal",
  "gst-penalties"
];

const actions = [
  "guide",
  "tutorial",
  "basics",
  "process",
  "rules",
  "format",
  "documents",
  "checklist",
  "tips",
  "mistakes",
  "calculator",
  "software",
  "tools",
  "benefits",
  "challenges",
  "examples",
  "case-studies",
  "updates",
  "news",
  "faq",
  "overview",
  "introduction",
  "deep-dive",
  "masterclass",
  "webinar",
  "course",
  "training",
  "certification",
  "best-practices",
  "templates",
  "forms",
  "deadlines",
  "penalties",
  "interest",
  "notices",
  "appeals",
  "refunds",
  "audits",
  "reconciliation",
  "matching",
  "mismatch",
  "amendment",
  "rectification",
  "revision",
  "cancellation",
  "revocation",
  "suspension",
  "activation",
  "migration",
  "transition"
];

const targets = [
  "for-small-business",
  "for-startups",
  "for-freelancers",
  "for-e-commerce",
  "for-service-providers",
  "for-manufacturers",
  "for-traders",
  "for-retailers",
  "for-wholesalers",
  "for-exporters",
  "for-importers",
  "for-contractors",
  "for-builders",
  "for-restaurants",
  "for-hotels",
  "for-transporters",
  "for-logistics",
  "for-agencies",
  "for-consultants",
  "for-professionals",
  "for-doctors",
  "for-lawyers",
  "for-architects",
  "for-engineers",
  "for-software-developers",
  "for-designers",
  "for-writers",
  "for-artists",
  "for-musicians",
  "for-influencers",
  "for-bloggers",
  "for-youtubers",
  "for-podcasters",
  "for-photographers",
  "for-videographers",
  "for-event-planners",
  "for-caterers",
  "for-decorators",
  "for-florists",
  "for-bakers",
  "for-chefs",
  "for-farmers",
  "for-agriculturists",
  "for-ngo",
  "for-trusts",
  "for-societies",
  "for-clubs",
  "for-associations",
  "for-unions",
  "for-cooperatives",
  "for-partnerships",
  "for-llp",
  "for-pvt-ltd",
  "for-public-ltd",
  "for-opc",
  "for-proprietorship",
  "for-huf",
  "for-nri",
  "for-fpi",
  "for-fii",
  "for-startup-india",
  "for-msme",
  "for-sme",
  "for-women-entrepreneurs",
  "for-student-entrepreneurs",
  "for-home-business",
  "for-online-business",
  "for-offline-business",
  "for-b2b",
  "for-b2c",
  "for-d2c",
  "for-saas",
  "for-marketplace",
  "for-aggregator",
  "for-platform",
  "for-network",
  "for-community",
  "for-guild",
  "for-consortium",
  "for-syndicate",
  "for-cartel",
  "for-monopoly",
  "for-oligopoly",
  "for-duopoly",
  "for-monopsony",
  "for-oligopsony",
  "for-perfect-competition",
  "for-monopolistic-competition",
  "for-free-market",
  "for-command-economy",
  "for-mixed-economy",
  "for-traditional-economy",
  "for-capitalism",
  "for-socialism",
  "for-communism",
  "for-fascism",
  "for-anarchism",
  "for-feudalism",
  "for-mercantilism",
  "for-imperialism"
];

export const TOTAL_POSTS = subjects.length * actions.length * targets.length;

export type SeoPost = {
  slug: string;
  title: string;
  subject: string;
  action: string;
  target: string;
};

export function getSeoPostByIndex(index: number): SeoPost {
  const targetIndex = index % targets.length;
  const actionIndex = Math.floor(index / targets.length) % actions.length;
  const subjectIndex = Math.floor(index / (targets.length * actions.length));

  const subject = subjects[subjectIndex];
  const action = actions[actionIndex];
  const target = targets[targetIndex];

  const slug = `${subject}-${action}-${target}`;
  const title = `${subject.replace(/-/g, " ")} ${action.replace(/-/g, " ")} ${target.replace(/-/g, " ")}`.replace(/\b\w/g, (l) => l.toUpperCase());

  return { slug, title, subject, action, target };
}

export function getSeoPostBySlug(slug: string): SeoPost | null {
  const parts = slug.split("-for-");
  if (parts.length !== 2) return null;

  const target = `for-${parts[1]}`;
  const subjectAction = parts[0];

  for (const subject of subjects) {
    if (subjectAction.startsWith(subject + "-")) {
      const action = subjectAction.slice(subject.length + 1);
      if (actions.includes(action) && targets.includes(target)) {
        return {
          slug,
          title: `${subject.replace(/-/g, " ")} ${action.replace(/-/g, " ")} ${target.replace(/-/g, " ")}`.replace(/\b\w/g, (l) => l.toUpperCase()),
          subject,
          action,
          target
        };
      }
    }
  }

  return null;
}
