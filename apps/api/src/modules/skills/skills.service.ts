import { z } from "zod";
import { ollamaChat, ollamaIsAvailable } from "../../lib/ollama";
import crypto from "node:crypto";

type SkillDefinition = {
  name: string;
  description: string;
  category: string;
  inputSchema: z.AnyZodObject;
  execute: (input: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

type ExecutionRecord = {
  id: string;
  skillName: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  status: "success" | "error";
  createdAt: string;
};

const executionHistory: ExecutionRecord[] = [];

function generateId() {
  // Use cryptographically secure random values instead of Math.random
  return `exec_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

async function generateWithSkillFallback(prompt: string): Promise<string> {
  const available = await ollamaIsAvailable();
  if (available) {
    return ollamaChat(prompt);
  }
  return `[FALLBACK] ${prompt}`;
}

const seoAnalyzeSchema = z.object({
  url: z.string().url(),
  keywords: z.array(z.string().min(1)).optional(),
});

const designReviewSchema = z.object({
  componentHtml: z.string().min(1),
});

const bugFinderSchema = z.object({
  codeSnippet: z.string().min(1),
  language: z.string().min(1).optional(),
});

const testGeneratorSchema = z.object({
  codeSnippet: z.string().min(1),
  language: z.string().min(1).optional(),
});

const pentestScanSchema = z.object({
  endpoint: z.string().min(1),
  method: z.string().min(1).optional(),
});

const skillsRegistry: Record<string, SkillDefinition> = {
  "seo-analyze": {
    name: "seo-analyze",
    description: "Analyze a webpage for SEO issues and recommendations.",
    category: "marketing",
    inputSchema: seoAnalyzeSchema,
    async execute(input) {
      const { url, keywords } = input as { url: string; keywords?: string[] };
      const prompt = `Analyze SEO for URL: ${url}. Keywords: ${keywords?.join(", ") ?? "none"}. Provide recommendations for title, meta description, headings, and content structure.`;
      const result = await generateWithSkillFallback(prompt);
      return {
        url,
        recommendations: result,
        score: null,
      };
    },
  },
  "design-review": {
    name: "design-review",
    description:
      "Review a UI component for accessibility and design best practices.",
    category: "design",
    inputSchema: designReviewSchema,
    async execute(input) {
      const { componentHtml } = input as { componentHtml: string };
      const prompt = `Review the following HTML component for accessibility (ARIA labels, color contrast, keyboard navigation) and design consistency. Provide specific improvements.\n\n${componentHtml}`;
      const result = await generateWithSkillFallback(prompt);
      return {
        componentPreview: componentHtml.slice(0, 200),
        feedback: result,
        severity: "info",
      };
    },
  },
  "bug-finder": {
    name: "bug-finder",
    description: "Find potential bugs and issues in a code snippet.",
    category: "development",
    inputSchema: bugFinderSchema,
    async execute(input) {
      const { codeSnippet, language } = input as {
        codeSnippet: string;
        language?: string;
      };
      const prompt = `Find potential bugs, null-pointer risks, type errors, and logic issues in the following ${language ?? "code"} snippet. List each issue with a brief explanation.\n\n${codeSnippet}`;
      const result = await generateWithSkillFallback(prompt);
      return {
        language: language ?? "unknown",
        issues: result,
        count: 0,
      };
    },
  },
  "test-generator": {
    name: "test-generator",
    description: "Generate test cases for a given code snippet.",
    category: "development",
    inputSchema: testGeneratorSchema,
    async execute(input) {
      const { codeSnippet, language } = input as {
        codeSnippet: string;
        language?: string;
      };
      const prompt = `Generate unit tests and edge-case tests for the following ${language ?? "code"} snippet. Include test descriptions and expected assertions.\n\n${codeSnippet}`;
      const result = await generateWithSkillFallback(prompt);
      return {
        language: language ?? "unknown",
        tests: result,
        coverageEstimate: "medium",
      };
    },
  },
  "pentest-scan": {
    name: "pentest-scan",
    description:
      "Perform a lightweight security posture review on an endpoint.",
    category: "security",
    inputSchema: pentestScanSchema,
    async execute(input) {
      const { endpoint, method } = input as {
        endpoint: string;
        method?: string;
      };
      const prompt = `Perform a lightweight security review for endpoint ${endpoint} (${method ?? "GET"}). Check for common vulnerabilities (injection, auth, rate limiting, CORS, input validation) and provide recommendations.`;
      const result = await generateWithSkillFallback(prompt);
      return {
        endpoint,
        method: method ?? "GET",
        findings: result,
        riskLevel: "low",
      };
    },
  },
};

export const skillsService = {
  listSkills(query: { category?: string }) {
    const all = Object.values(skillsRegistry).map((skill) => ({
      name: skill.name,
      description: skill.description,
      category: skill.category,
      inputSchema: skill.inputSchema.shape,
    }));

    if (query.category) {
      return all.filter((skill) => skill.category === query.category);
    }
    return all;
  },

  async executeSkill(input: {
    name: string;
    payload: Record<string, unknown>;
  }) {
    const skill = skillsRegistry[input.name];
    if (!skill) {
      throw new Error(`Skill "${input.name}" not found.`);
    }

    const parsed = skill.inputSchema.safeParse(input.payload);
    if (!parsed.success) {
      throw new Error(`Invalid payload for skill "${input.name}".`);
    }

    const record: ExecutionRecord = {
      id: generateId(),
      skillName: input.name,
      input: input.payload,
      output: {},
      status: "success",
      createdAt: new Date().toISOString(),
    };

    try {
      const output = await skill.execute(parsed.data);
      record.output = output;
      record.status = "success";
      executionHistory.push(record);
      return {
        id: record.id,
        skillName: input.name,
        output,
        status: "success" as const,
      };
    } catch (error) {
      record.status = "error";
      record.output = {
        error: error instanceof Error ? error.message : String(error),
      };
      executionHistory.push(record);
      return {
        id: record.id,
        skillName: input.name,
        output: record.output,
        status: "error" as const,
      };
    }
  },

  getHistory(skillName: string) {
    return executionHistory
      .filter((record) => record.skillName === skillName)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  },

  getHistoryById(id: string) {
    return executionHistory.find((record) => record.id === id) ?? null;
  },
};
