import { appRegistry, appCategories } from "@stepup/app-registry";

type AppStatus = "ready" | "foundation" | "in-progress" | "planned";

type LaneConfig = {
  key: string;
  label: string;
  description: string;
  categories: string[];
  slugs?: string[];
  excludeSlugs?: string[];
};

const lanes: LaneConfig[] = [
  {
    key: "dev1",
    label: "Developer 1",
    description: "Platform, finance, operations",
    categories: ["analytics", "finance", "operations"],
    slugs: ["automate", "flow", "build", "checkout", "billing"]
  },
  {
    key: "dev2",
    label: "Developer 2",
    description: "Communication, collaboration, HR, marketing, admin",
    categories: ["communication", "projects", "hr", "marketing", "marketing-extras", "admin"],
    slugs: ["writer", "sheet", "show", "sign", "notebook", "todo", "voice", "music", "studio", "timesheets"]
  },
  {
    key: "dev3",
    label: "Developer 3",
    description: "Support, commerce, security, build, verticals, unique",
    categories: ["support", "website-commerce", "security", "developer-platform", "legal", "verticals", "social", "unique", "finance-extras"],
    excludeSlugs: ["build", "flow", "checkout", "billing"]
  }
];

function statusWeight(status: AppStatus) {
  switch (status) {
    case "ready":
      return 1;
    case "foundation":
      return 0.7;
    case "in-progress":
      return 0.4;
    case "planned":
    default:
      return 0;
  }
}

export function getTeamProgress() {
  return lanes.map((lane) => {
    const apps = appRegistry.filter(
      (app) =>
        (lane.categories.includes(app.categoryId) || lane.slugs?.includes(app.slug)) &&
        !lane.excludeSlugs?.includes(app.slug)
    );

    const weightedProgress = apps.reduce((sum, app) => sum + statusWeight(app.status), 0);
    const percent = apps.length ? Math.round((weightedProgress / apps.length) * 100) : 0;

    return {
      ...lane,
      apps,
      percent,
      counts: {
        total: apps.length,
        ready: apps.filter((app) => app.status === "ready").length,
        foundation: apps.filter((app) => app.status === "foundation").length,
        inProgress: apps.filter((app) => app.status === "in-progress").length,
        planned: apps.filter((app) => app.status === "planned").length
      },
      topCategories: Array.from(
        new Set(
          apps
            .map((app) => appCategories.find((category) => category.id === app.categoryId)?.name)
            .filter(Boolean)
        )
      )
    };
  });
}
