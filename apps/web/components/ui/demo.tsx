'use client';

import Link from "next/link";
import { Shield, Sparkles, Workflow } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SplineScene } from "@/components/ui/splite";
import { Spotlight } from "@/components/ui/spotlight";

const robotSignals = [
  {
    icon: Shield,
    label: "StepUp Shield",
    copy: "Light-theme trust layer for finance, collaboration, and AI work."
  },
  {
    icon: Workflow,
    label: "77+ app motion",
    copy: "One operating system across billing, support, HR, projects, and growth."
  },
  {
    icon: Sparkles,
    label: "Robot-first identity",
    copy: "A brighter command surface that matches the new StepUp emblem."
  }
];

export function SplineSceneBasic() {
  return (
    <Card className="relative w-full overflow-hidden border-[rgba(132,169,192,0.32)] bg-[linear-gradient(135deg,rgba(247,249,251,0.98),rgba(217,232,241,0.88))]">
      <Spotlight className="-top-32 left-0 md:left-44 md:-top-12" fill="#84A9C0" />

      <div className="grid min-h-[560px] gap-0 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="relative z-10 flex flex-col justify-center gap-8 p-8 md:p-12">
          <div className="inline-flex w-fit items-center rounded-full border border-[rgba(26,61,84,0.12)] bg-[rgba(247,249,251,0.78)] px-4 py-2 text-[11px] uppercase tracking-[0.28em] text-[var(--text-soft)] shadow-[0_18px_42px_rgba(16,43,61,0.08)]">
            StepUp Online
          </div>

          <div className="space-y-5">
            <h2 className="max-w-[10ch] text-5xl font-semibold leading-[0.9] text-[var(--ink-950)] md:text-7xl">
              The robot now leads the landing page.
            </h2>
            <p className="max-w-2xl text-base leading-8 text-[var(--text-soft)] md:text-lg">
              StepUp now opens with a lighter, sharper identity: metallic surfaces, pale circuitry,
              navy typography, and a 3D robot command presence that mirrors your new logo system.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              className="inline-flex items-center justify-center rounded-full bg-[var(--ink-900)] px-6 py-3 text-sm font-medium text-[var(--text-invert)] shadow-[0_18px_42px_rgba(16,43,61,0.18)] transition-transform duration-150 hover:-translate-y-[1px]"
              href="/signup"
            >
              Create workspace
            </Link>
            <Link
              className="inline-flex items-center justify-center rounded-full border border-[rgba(26,61,84,0.14)] bg-[rgba(247,249,251,0.8)] px-6 py-3 text-sm font-medium text-[var(--text)] transition-transform duration-150 hover:-translate-y-[1px]"
              href="/workspace"
            >
              Explore apps
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {robotSignals.map(({ icon: Icon, label, copy }) => (
              <div
                key={label}
                className="rounded-[22px] border border-[rgba(26,61,84,0.12)] bg-[rgba(247,249,251,0.74)] p-4 shadow-[0_18px_42px_rgba(16,43,61,0.07)] backdrop-blur"
              >
                <Icon className="mb-3 h-5 w-5 text-[var(--accent)]" />
                <strong className="block text-base text-[var(--ink-950)]">{label}</strong>
                <p className="mt-2 text-sm leading-6 text-[var(--text-soft)]">{copy}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative min-h-[360px] overflow-hidden border-t border-[rgba(26,61,84,0.08)] lg:min-h-[560px] lg:border-l lg:border-t-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_18%,rgba(247,249,251,0.92),transparent_28%),radial-gradient(circle_at_76%_28%,rgba(132,169,192,0.28),transparent_26%),linear-gradient(180deg,rgba(247,249,251,0.78),rgba(217,232,241,0.96))]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(26,61,84,0.08)_1px,transparent_1px),linear-gradient(180deg,rgba(26,61,84,0.08)_1px,transparent_1px)] bg-[size:54px_54px] opacity-35" />
          <div className="absolute inset-4 rounded-[28px] border border-[rgba(191,196,200,0.68)] bg-[rgba(247,249,251,0.42)] shadow-[inset_0_0_0_1px_rgba(247,249,251,0.75)] backdrop-blur-sm" />
          <SplineScene
            scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
            className="relative z-10 h-full w-full"
          />
          <div className="pointer-events-none absolute bottom-5 left-5 right-5 z-20 rounded-[22px] border border-[rgba(26,61,84,0.12)] bg-[rgba(247,249,251,0.82)] px-5 py-4 shadow-[0_20px_52px_rgba(16,43,61,0.12)] backdrop-blur">
            <div className="text-[11px] uppercase tracking-[0.28em] text-[var(--text-soft)]">Robot command note</div>
            <div className="mt-2 text-lg text-[var(--ink-950)]">
              Light-theme StepUp guide for automation, collaboration, support, and billing.
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
