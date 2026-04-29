import { Metadata } from 'next';
import { getSeoData } from '@/lib/pseo-engine';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const seo = getSeoData(`/tutorials/${slug}`);
  return {
    title: seo.title,
    description: seo.description,
  };
}

export default async function TutorialDynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const seo = getSeoData(`/tutorials/${slug}`);

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold mb-8">{seo.title}</h1>
      <div className="prose lg:prose-xl">
        <p>{seo.description}</p>
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 my-8">
          <p className="font-semibold">Tutorial Goal:</p>
          <p>{seo.content}</p>
        </div>
        <h2>Step-by-Step Guide</h2>
        <ol>
          <li>Sign up for a StepUp account.</li>
          <li>Configure your initial settings.</li>
          <li>Invite your team members.</li>
          <li>Start managing your workflows efficiently.</li>
        </ol>
      </div>
    </div>
  );
}
