import { appRegistry } from "@stepup/app-registry";

export const industries = [
  "healthcare", "finance", "education", "retail", "manufacturing", "real-estate", "technology", "logistics", "construction", "hospitality",
  "legal", "agriculture", "automotive", "aviation", "energy", "entertainment", "fashion", "food-beverage", "gaming", "government",
  "insurance", "media", "non-profit", "pharmaceuticals", "telecommunications", "tourism", "transportation", "utilities", "wellness", "e-commerce",
  "fitness", "consulting", "marketing-agency", "saas", "cybersecurity", "fintech", "edtech", "healthtech", "proptech", "cleantech",
  "biotech", "aerospace", "defense", "maritime", "mining", "packaging", "printing", "publishing", "sports", "textiles",
  "veterinary", "wholesale", "accounting", "architecture", "design", "engineering", "event-management", "hr-recruiting", "public-relations", "translation",
  "art-galleries", "bakeries", "beauty-salons", "bookstores", "breweries", "car-dealerships", "catering", "childcare", "cleaning-services", "coffee-shops",
  "coworking-spaces", "dental-clinics", "dry-cleaning", "electrical-contractors", "event-venues", "florists", "furniture-stores", "gyms", "hair-salons", "hardware-stores",
  "home-builders", "hvac", "interior-design", "landscaping", "laundromats", "law-firms", "locksmiths", "massage-therapy", "mechanics", "moving-companies",
  "music-schools", "optometrists", "painting-contractors", "pest-control", "pet-grooming", "photography", "plumbing", "property-management", "real-estate-agents", "restaurants",
  "roofing", "security-services", "spas", "tailors", "tattoo-parlors", "taxi-services", "tutoring", "web-design", "yoga-studios", "app-development",
  "digital-marketing", "e-learning", "online-retail", "nursing", "home-healthcare", "chiropractors", "physical-therapy", "mental-health", "pharmacies", "medical-devices",
  "commercial-real-estate", "residential-real-estate", "property-investment", "mortgage-brokers", "title-companies", "appraisal-services", "home-inspection", "interior-decorating", "staging-services", "property-maintenance"
];

export const roles = [
  "ceo", "cfo", "cto", "hr-manager", "sales-director", "marketing-lead", "operations-manager", "project-manager", "support-lead", "it-admin",
  "coo", "cmo", "cio", "product-manager", "designer", "developer", "accountant", "legal-counsel", "data-analyst", "customer-success-manager",
  "vp-sales", "vp-marketing", "vp-engineering", "founder", "owner", "partner", "associate", "consultant", "freelancer", "contractor",
  "scrum-master", "agile-coach", "business-analyst", "quality-assurance", "devops-engineer", "sysadmin", "network-engineer", "security-analyst", "content-creator", "copywriter",
  "seo-specialist", "social-media-manager", "community-manager", "event-coordinator", "office-manager", "executive-assistant", "recruiter", "training-manager", "compliance-officer", "facilities-manager",
  "account-executive", "account-manager", "administrative-assistant", "art-director", "brand-manager", "buyer", "cashier", "chef", "chief-data-officer", "chief-diversity-officer",
  "chief-human-resources-officer", "chief-innovation-officer", "chief-operating-officer", "chief-revenue-officer", "chief-security-officer", "chief-strategy-officer", "clerk", "communications-manager", "compliance-manager", "content-manager",
  "content-strategist", "copy-editor", "creative-director", "customer-service-representative", "data-entry-clerk", "data-scientist", "database-administrator", "delivery-driver", "dental-assistant", "dental-hygienist",
  "digital-marketing-manager", "dispatcher", "driver", "editor", "electrical-engineer", "electrician", "engineer", "environmental-engineer", "event-planner", "executive-director",
  "financial-analyst", "financial-advisor", "graphic-designer", "human-resources-generalist", "instructional-designer", "insurance-agent", "investment-banker", "journalist", "librarian", "loan-officer",
  "machine-learning-engineer", "management-consultant", "market-research-analyst", "mechanical-engineer", "medical-assistant", "nurse", "paralegal", "pharmacist", "photographer", "physical-therapist"
];

export const competitors = [
  "zoho", "salesforce", "hubspot", "monday", "asana", "clickup", "notion", "zendesk", "freshworks", "quickbooks",
  "jira", "trello", "slack", "microsoft-teams", "google-workspace", "airtable", "smartsheet", "basecamp", "wrike", "mailchimp",
  "activecampaign", "intercom", "drift", "gorgias", "front", "helpscout", "kustomer", "copper", "pipedrive", "keap",
  "xero", "sage", "wave", "freshbooks", "bamboo-hr", "gusto", "rippling", "workday", "paylocity", "zenefits",
  "canva", "figma", "adobe-creative-cloud", "miro", "lucidchart", "docusign", "pandadoc", "hello-sign", "dropbox", "box",
  "google-drive", "onedrive", "sharepoint", "confluence", "quip", "evernote", "roam-research", "obsidian", "coda", "todoist",
  "ticktick", "any-do", "things", "omniofocus", "toggle", "harvest", "clockify", "hubstaff", "time-doctor", "rescue-time",
  "zoom", "google-meet", "webex", "gotomeeting", "bluejeans", "skype", "ringcentral", "dialpad", "twilio", "vonage",
  "stripe", "paypal", "square", "adyen", "braintree", "authorize-net", "shopify", "woocommerce", "magento", "bigcommerce",
  "wix", "squarespace", "weebly", "wordpress", "ghost", "webflow", "framer", "bubble", "glide", "adalo",
  "zapier", "make", "tray-io", "workato", "mulesoft", "boomi", "celigo", "jitterbit", "snaplogic", "segment"
];

export const useCases = [
  "onboarding", "automation", "reporting", "collaboration", "compliance", "billing", "scheduling", "inventory", "crm", "helpdesk",
  "project-management", "time-tracking", "expense-management", "payroll", "performance-reviews", "applicant-tracking", "lead-generation", "email-marketing", "social-media-management", "customer-feedback",
  "knowledge-base", "live-chat", "ticketing", "document-management", "e-signatures", "workflow-management", "task-management", "resource-allocation", "budgeting", "forecasting",
  "inventory-tracking", "order-fulfillment", "shipping", "procurement", "vendor-management", "contract-management", "asset-management", "facility-management", "event-planning", "marketing-automation",
  "sales-enablement", "customer-retention", "churn-prevention", "upselling", "cross-selling", "product-roadmapping", "bug-tracking", "feature-requests", "release-notes", "api-integration",
  "data-analysis", "data-visualization", "business-intelligence", "dashboard-creation", "kpi-tracking", "goal-setting", "okr-management", "strategic-planning", "risk-management", "quality-control",
  "supply-chain-management", "logistics-planning", "route-optimization", "fleet-management", "warehouse-management", "manufacturing-execution", "production-planning", "maintenance-scheduling", "equipment-tracking", "calibration-management",
  "audit-management", "incident-reporting", "safety-training", "certification-tracking", "learning-management", "course-creation", "student-enrollment", "grading", "alumni-management", "donor-management",
  "fundraising", "grant-management", "volunteer-management", "membership-management", "subscription-management", "loyalty-programs", "referral-programs", "affiliate-marketing", "influencer-marketing", "partner-management",
  "channel-sales", "direct-sales", "inside-sales", "outside-sales", "b2b-sales", "b2c-sales", "retail-sales", "wholesale-sales", "ecommerce-sales", "field-sales"
];

export function generatePseoSlugs() {
  const slugs = [];

  for (const app of appRegistry) {
    // Tutorials
    for (const industry of industries) {
      slugs.push(`how-to-use-${app.slug}-for-${industry}`);
      slugs.push(`${app.slug}-best-practices-in-${industry}`);
      slugs.push(`why-${industry}-needs-${app.slug}`);
      slugs.push(`${app.slug}-for-${industry}-startups`);
    }
    for (const role of roles) {
      slugs.push(`${app.slug}-guide-for-${role}`);
      slugs.push(`how-${role}-can-save-time-with-${app.slug}`);
      slugs.push(`essential-${app.slug}-tips-for-${role}`);
    }
    for (const useCase of useCases) {
      slugs.push(`${useCase}-with-${app.slug}`);
      slugs.push(`automating-${useCase}-using-${app.slug}`);
      slugs.push(`how-to-improve-${useCase}-with-${app.slug}`);
    }

    // Alternatives
    for (const competitor of competitors) {
      slugs.push(`${app.slug}-vs-${competitor}`);
      slugs.push(`best-${competitor}-alternative-for-small-business`);
      slugs.push(`switching-from-${competitor}-to-${app.slug}`);
    }

    // Integrations
    for (const competitor of competitors) {
      slugs.push(`${app.slug}-and-${competitor}-integration`);
      slugs.push(`how-to-connect-${competitor}-with-${app.slug}`);
    }
  }

  return slugs;
}
