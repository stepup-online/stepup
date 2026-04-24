import { Metadata } from "next";
import { roles } from "../../../lib/pseo-engine";

export const dynamicParams = true;

export async function generateStaticParams() {
  return roles.map((r) => ({
    slug: r.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const role = roles.find((r) => r.slug === slug) || { name: slug };

  return {
    title: `StepUp for ${role.name}s | Role Solutions`,
    description: `How StepUp helps a ${role.name} excel and streamline their day-to-day operations.`,
  };
}

export default async function RolePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const role = roles.find((r) => r.slug === slug) || { name: slug };

  return (
    <div className="container mx-auto py-16 px-4">
      <h1 className="text-4xl font-bold mb-8">StepUp for {role.name}s</h1>
      <div className="prose lg:prose-xl">
        <h2>Empowering the {role.name}</h2>
        <p>
          As a {role.name}, your time is valuable. StepUp is built to eliminate busywork, providing you with high-level overviews and granular control where you need it most.
        </p>
        <p>
          From strategic planning to operational execution, our integrated suite ensures you have the data and tools required to make informed decisions and lead your team effectively.
        </p>
      </div>
    </div>
  );
}
