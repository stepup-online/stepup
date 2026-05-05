import { notFound } from "next/navigation";
import type { Metadata } from "next";

function isValidSlug(slug: string) {
  if (!slug.startsWith("tutorial-")) return false;
  const idStr = slug.substring(9);
  const id = parseInt(idStr, 10);
  return !isNaN(id) && id.toString() === idStr && id >= 1 && id <= 100000;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    return {};
  }
  return {
    title: `Tutorial ${slug.substring(9)} - StepUp`,
    description: `Complete tutorial ${slug.substring(9)} for StepUp Business OS. Step by step instructions.`,
  };
}

export default async function TutorialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    notFound();
  }

  const id = slug.substring(9);

  return (
    <main style={{ padding: "40px", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <h1>Tutorial {id}</h1>
      <p>Welcome to tutorial {id}. This step-by-step guide will walk you through advanced features of the StepUp Business OS.</p>
    </main>
  );
}
