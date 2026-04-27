import { Metadata } from 'next';
import { notFound } from 'next/navigation';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Best ${slug.replace(/-/g, ' ')} Alternatives & Competitors`,
    description: `Compare ${slug.replace(/-/g, ' ')} with the best alternatives. Find out why StepUp is the best choice for your business.`,
  };
}

export default async function AlternativesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="container mx-auto py-24 px-4 sm:px-6 lg:px-8 max-w-4xl">
      <h1 className="text-4xl font-bold mb-8 capitalize">The Best {slug.replace(/-/g, ' ')}</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p>
          Looking for a better way to manage your business than {slug.split('-')[0]}? StepUp offers a comprehensive, all-in-one platform tailored to your needs.
        </p>
        <h2>Why switch to StepUp?</h2>
        <ul>
          <li><strong>All-in-one solution:</strong> Replace dozens of fragmented tools with one unified system.</li>
          <li><strong>Cost-effective:</strong> Save money by consolidating your software stack.</li>
          <li><strong>Easy to use:</strong> Intuitive interface designed for modern teams.</li>
          <li><strong>Secure & reliable:</strong> Enterprise-grade security and uptime.</li>
        </ul>
        <p>
          Ready to make the switch? <a href="/signup" className="text-indigo-600 dark:text-indigo-400 font-semibold">Start your free trial today</a>.
        </p>
      </div>
    </div>
  );
}
