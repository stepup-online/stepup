import { randomUUID } from "crypto";
import { prisma } from "../../lib/prisma";

const db = prisma as any;

const defaultPacks = [
  {
    slug: "clinic",
    name: "Clinic",
    description: "Public website, patient portal, and clinic backoffice with appointments and billing.",
    modules: [
      { moduleKey: "appointments", moduleName: "Appointments", outputTargets: ["website", "portal", "admin"], sortOrder: 100 },
      { moduleKey: "patients", moduleName: "Patients", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "billing", moduleName: "Billing", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Clinic public site", sortOrder: 100 },
      { templateType: "portal", name: "Patient portal", sortOrder: 200 },
      { templateType: "admin", name: "Clinic backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "gym",
    name: "Gym",
    description: "Membership website, member portal, and gym operations backoffice.",
    modules: [
      { moduleKey: "memberships", moduleName: "Memberships", outputTargets: ["website", "portal", "admin"], sortOrder: 100 },
      { moduleKey: "attendance", moduleName: "Attendance", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "payments", moduleName: "Payments", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Gym public site", sortOrder: 100 },
      { templateType: "portal", name: "Member portal", sortOrder: 200 },
      { templateType: "admin", name: "Gym backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "school",
    name: "School",
    description: "Admissions website, student and parent portals, and school operations backoffice.",
    modules: [
      { moduleKey: "students", moduleName: "Students", outputTargets: ["portal", "admin"], sortOrder: 100 },
      { moduleKey: "attendance", moduleName: "Attendance", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "fees", moduleName: "Fees", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "School public site", sortOrder: 100 },
      { templateType: "portal", name: "Parent and student portal", sortOrder: 200 },
      { templateType: "admin", name: "School backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "restaurant",
    name: "Restaurant",
    description: "Public discovery, dine-in operations, kitchen routing, and cashier closure flows.",
    modules: [
      { moduleKey: "tables", moduleName: "Tables", outputTargets: ["admin"], sortOrder: 100 },
      { moduleKey: "menu", moduleName: "Menu", outputTargets: ["website", "portal", "admin"], sortOrder: 200 },
      { moduleKey: "orders", moduleName: "Orders", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Restaurant public site", sortOrder: 100 },
      { templateType: "portal", name: "Guest ordering portal", sortOrder: 200 },
      { templateType: "admin", name: "Restaurant backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "real-estate",
    name: "Real Estate",
    description: "Property listing, buyer pipeline, and site-visit operations backoffice.",
    modules: [
      { moduleKey: "listings", moduleName: "Listings", outputTargets: ["website", "portal", "admin"], sortOrder: 100 },
      { moduleKey: "leads", moduleName: "Leads", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "visits", moduleName: "Visits", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Property discovery site", sortOrder: 100 },
      { templateType: "portal", name: "Buyer portal", sortOrder: 200 },
      { templateType: "admin", name: "Broker backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "ca-firm",
    name: "CA Firm",
    description: "Client compliance, filing deadlines, and accounting-firm operating workspace.",
    modules: [
      { moduleKey: "clients", moduleName: "Clients", outputTargets: ["portal", "admin"], sortOrder: 100 },
      { moduleKey: "compliance", moduleName: "Compliance", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "deadlines", moduleName: "Deadlines", outputTargets: ["admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Firm public site", sortOrder: 100 },
      { templateType: "portal", name: "Client portal", sortOrder: 200 },
      { templateType: "admin", name: "Compliance backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "salon",
    name: "Salon",
    description: "Service menu, booking, and client operating workspace for salon and spa teams.",
    modules: [
      { moduleKey: "services", moduleName: "Services", outputTargets: ["website", "portal", "admin"], sortOrder: 100 },
      { moduleKey: "clients", moduleName: "Clients", outputTargets: ["portal", "admin"], sortOrder: 200 },
      { moduleKey: "appointments", moduleName: "Appointments", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Salon public site", sortOrder: 100 },
      { templateType: "portal", name: "Client booking portal", sortOrder: 200 },
      { templateType: "admin", name: "Salon backoffice", sortOrder: 300 }
    ]
  },
  {
    slug: "construction",
    name: "Construction",
    description: "Project, BOQ, and field-progress operating workspace for construction teams.",
    modules: [
      { moduleKey: "projects", moduleName: "Projects", outputTargets: ["portal", "admin"], sortOrder: 100 },
      { moduleKey: "boq", moduleName: "BOQ", outputTargets: ["admin"], sortOrder: 200 },
      { moduleKey: "site_updates", moduleName: "Site Updates", outputTargets: ["portal", "admin"], sortOrder: 300 }
    ],
    templates: [
      { templateType: "website", name: "Construction company site", sortOrder: 100 },
      { templateType: "portal", name: "Project stakeholder portal", sortOrder: 200 },
      { templateType: "admin", name: "Site operations backoffice", sortOrder: 300 }
    ]
  }
];

async function ensureSeeded() {
  const count = await db.verticalPack.count();
  if (count > 0) return;

  const packsData = [];
  const modulesData = [];
  const templatesData = [];

  for (const pack of defaultPacks) {
    const packId = randomUUID();
    packsData.push({
      id: packId,
      slug: pack.slug,
      name: pack.name,
      description: pack.description,
    });
    for (const mod of pack.modules) {
      modulesData.push({
        id: randomUUID(),
        packId,
        ...mod
      });
    }
    for (const tpl of pack.templates) {
      templatesData.push({
        id: randomUUID(),
        packId,
        ...tpl
      });
    }
  }

  await db.$transaction([
    db.verticalPack.createMany({ data: packsData }),
    db.verticalPackModule.createMany({ data: modulesData }),
    db.verticalPackTemplate.createMany({ data: templatesData }),
  ]);
}

export const verticalPacksService = {
  async listPacks() {
    await ensureSeeded();
    return db.verticalPack.findMany({
      include: {
        modules: { orderBy: { sortOrder: "asc" } },
        templates: { orderBy: { sortOrder: "asc" } }
      },
      orderBy: { name: "asc" }
    });
  },
  async getPack(slug: string) {
    await ensureSeeded();
    const pack = await db.verticalPack.findFirst({
      where: { slug },
      include: {
        modules: { orderBy: { sortOrder: "asc" } },
        templates: { orderBy: { sortOrder: "asc" } }
      }
    });
    if (!pack) {
      throw new Error("Vertical pack not found.");
    }
    return pack;
  }
};
