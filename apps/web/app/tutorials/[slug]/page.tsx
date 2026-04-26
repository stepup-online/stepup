import { notFound } from 'next/navigation';
import { parseTutorialSlug } from '../../../lib/pseo-engine';
import { Metadata } from 'next';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tutorialData = parseTutorialSlug(slug);

  if (!tutorialData) {
    return {
      title: 'Not Found',
      description: 'The requested tutorial could not be found.'
    };
  }

  const title = `How to Setup ${tutorialData.feature} | StepUp vs ${tutorialData.competitor}`;
  const description = `Step-by-step tutorial on how to configure and use ${tutorialData.feature} with StepUp. See why it's the perfect alternative to ${tutorialData.competitor}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      url: `https://stepup-online.net/tutorials/${slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    }
  };
}

export default async function TutorialPage({ params }: Props) {
  const { slug } = await params;
  const tutorialData = parseTutorialSlug(slug);

  if (!tutorialData) {
    notFound();
  }

  return (
    <article className="max-w-4xl mx-auto px-4 py-12 md:py-20 font-sans text-gray-900">
      <header className="mb-12 border-b border-gray-200 pb-10">
        <div className="flex items-center gap-2 text-sm text-indigo-600 font-semibold uppercase tracking-wider mb-4">
          <span>Tutorial</span>
          <span>&bull;</span>
          <span>{tutorialData.feature}</span>
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-6 tracking-tight">
          How to Setup {tutorialData.feature}
        </h1>
        <p className="text-xl text-gray-600 leading-relaxed">
          Master {tutorialData.feature} in StepUp with our comprehensive guide. See how we streamline workflows compared to legacy tools like {tutorialData.competitor}.
        </p>
      </header>

      <div className="prose prose-lg prose-indigo max-w-none">
        <div className="bg-indigo-50 rounded-xl p-6 mb-10 border border-indigo-100">
          <h3 className="text-indigo-900 font-bold m-0 mb-2">What you will learn</h3>
          <ul className="text-indigo-800 m-0 space-y-1">
            <li>Configuring the core module</li>
            <li>Inviting team members</li>
            <li>Setting up automation rules</li>
            <li>Migrating data from {tutorialData.competitor}</li>
          </ul>
        </div>

        <h2 className="text-3xl font-bold mt-12 mb-6">Step 1: Accessing the Module</h2>
        <p className="mb-6 leading-relaxed">
          Log in to your StepUp dashboard and navigate to the <strong>{tutorialData.feature}</strong> section on the left sidebar. If it's not visible, ensure your workspace admin has granted you the necessary permissions. Unlike {tutorialData.competitor}, StepUp unifies all apps into one seamless interface.
        </p>

        <h2 className="text-3xl font-bold mt-12 mb-6">Step 2: Initial Configuration</h2>
        <p className="mb-6 leading-relaxed">
          Click on the "Settings" gear icon in the top right. Here, you can define your custom fields, tags, and organizational structures. StepUp's flexible schema allows for deeper customization right out of the box.
        </p>

        <h2 className="text-3xl font-bold mt-12 mb-6">Step 3: Migrating from {tutorialData.competitor}</h2>
        <p className="mb-6 leading-relaxed">
          We know moving platforms can be daunting. StepUp offers a native CSV import tool. Export your existing data from {tutorialData.competitor}, map your columns in our intuitive wizard, and watch as your {tutorialData.feature} populates instantly without data loss.
        </p>

        <h2 className="text-3xl font-bold mt-12 mb-6">Step 4: Empowering Your Team</h2>
        <p className="mb-6 leading-relaxed">
          With your data in place, use our robust permissions engine to grant access. Because StepUp integrates {tutorialData.feature} with our internal chat and HR modules, your team can start collaborating contextually immediately.
        </p>

        <hr className="my-12 border-gray-200" />

        <div className="text-center">
          <h3 className="text-2xl font-bold mb-4">Start Building Today</h3>
          <p className="text-gray-600 mb-8">
            Stop switching context between apps. Consolidate your work with StepUp.
          </p>
          <a href="/signup" className="inline-flex items-center justify-center bg-black text-white font-semibold px-8 py-4 rounded-lg hover:bg-gray-800 transition-colors">
            Get Started Free
          </a>
        </div>
      </div>
    </article>
  );
}
