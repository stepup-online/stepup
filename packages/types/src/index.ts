export type AppStatus = "planned" | "foundation" | "in-progress" | "ready";

export type AppCategory = {
  id: string;
  name: string;
  description: string;
};

export type StepUpApp = {
  id: number;
  code: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categoryId: string;
  status: AppStatus;
  initialFocus: string[];
};

export type RegistrySummary = {
  totalApps: number;
  totalCategories: number;
};

export type BuildRegistryTarget = "site" | "portal" | "admin" | "workflow" | "schema";

export type BuildModuleDefinition = {
  id: string;
  moduleKey: string;
  name: string;
  description: string;
  dependencyKeys: string[];
  outputTargets: BuildRegistryTarget[];
  tags: string[];
};

export type BuildTemplateDefinition = {
  id: string;
  templateType: string;
  name: string;
  description: string;
  surfaces: BuildRegistryTarget[];
  sectionKeys: string[];
  tags: string[];
};

export type BuildSectionDefinition = {
  id: string;
  sectionKey: string;
  name: string;
  description: string;
  surfaces: BuildRegistryTarget[];
  tags: string[];
};

export type BuildStarterPack = {
  id: string;
  name: string;
  description: string;
  audience: string;
  recommendedMode: "INTERNAL_APP" | "WEBSITE" | "PORTAL" | "VERTICAL_OS";
  outputKeys: BuildRegistryTarget[];
  moduleKeys: string[];
  templateTypes: string[];
  sectionKeys: string[];
};

export type BuildRuntimeRegistry = {
  summary: {
    moduleCount: number;
    templateCount: number;
    sectionCount: number;
    starterPackCount: number;
  };
  modules: BuildModuleDefinition[];
  templates: BuildTemplateDefinition[];
  sections: BuildSectionDefinition[];
  starterPacks: BuildStarterPack[];
};
