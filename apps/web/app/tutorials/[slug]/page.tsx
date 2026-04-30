import { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (!slug.includes('-tutorial-') || !slug.includes('-for-') || !slug.endsWith('s')) {
    return { title: 'Tutorials | StepUp' };
  }

  const parts = slug.split('-');
  const tutIdx = parts.indexOf('tutorial');
  const forIdx = parts.indexOf('for');

  const adj = parts.slice(0, tutIdx).join('-');
  const feature = parts.slice(tutIdx + 1, forIdx).join('-');
  // remove trailing 's'
  const roleRaw = parts.slice(forIdx + 1).join('-');
  const role = roleRaw.endsWith('s') ? roleRaw.slice(0, -1) : roleRaw;

  const formattedFeature = feature.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedAdj = adj.charAt(0).toUpperCase() + adj.slice(1);

  return {
    title: `${formattedAdj} Tutorial: ${formattedFeature} for ${formattedRole}s | StepUp`,
    description: `Learn how ${formattedRole}s can master the ${formattedFeature} feature with our ${adj.toLowerCase()} step-by-step tutorial.`,
    openGraph: {
      title: `${formattedAdj} Tutorial: ${formattedFeature} for ${formattedRole}s`,
      description: `Learn how ${formattedRole}s can master the ${formattedFeature} feature with our ${adj.toLowerCase()} step-by-step tutorial.`,
      type: 'article',
    }
  };
}

export default async function TutorialPage({ params }: PageProps) {
  const { slug } = await params;

  if (!slug.includes('-tutorial-') || !slug.includes('-for-') || !slug.endsWith('s')) {
    notFound();
  }

  const parts = slug.split('-');
  const tutIdx = parts.indexOf('tutorial');
  const forIdx = parts.indexOf('for');

  const adj = parts.slice(0, tutIdx).join('-');
  const feature = parts.slice(tutIdx + 1, forIdx).join('-');
  const roleRaw = parts.slice(forIdx + 1).join('-');
  const role = roleRaw.endsWith('s') ? roleRaw.slice(0, -1) : roleRaw;

  const formattedFeature = feature.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedAdj = adj.charAt(0).toUpperCase() + adj.slice(1);

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="bg-indigo-600 px-6 py-12 sm:px-10 sm:py-16 text-center text-white">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-500/50 text-indigo-100 mb-6">
            StepUp Product Tutorials
          </span>
          <h1 className="text-3xl font-extrabold sm:text-5xl tracking-tight mb-4">
            {formattedAdj} Tutorial: {formattedFeature}
          </h1>
          <p className="text-xl text-indigo-100 max-w-2xl mx-auto">
            A specialized walkthrough specifically designed for {formattedRole}s.
          </p>
        </div>

        <div className="px-6 py-10 sm:px-10">
          <div className="prose prose-lg dark:prose-invert max-w-none">
            <h2>Why {formattedRole}s should use the {formattedFeature} feature</h2>
            <p>
              As a {formattedRole.toLowerCase()}, your time is valuable and your workflows are specific. The {formattedFeature.toLowerCase()} functionality in StepUp was built with your exact needs in mind. This {adj.toLowerCase()} tutorial will show you exactly how to get the most out of it.
            </p>

            <div className="my-8 pl-6 border-l-4 border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 py-4 pr-4">
              <h3 className="text-indigo-800 dark:text-indigo-300 mt-0">Prerequisites</h3>
              <ul className="mb-0 text-indigo-900 dark:text-indigo-200">
                <li>An active StepUp account</li>
                <li>Appropriate permissions for the {formattedFeature.toLowerCase()} module</li>
                <li>Basic understanding of your organization's setup</li>
              </ul>
            </div>

            <h2>Step-by-Step Guide</h2>

            <div className="space-y-8 mt-8">
              <div className="relative">
                <div className="absolute top-0 left-0 bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">1</div>
                <div className="ml-12">
                  <h3 className="mt-0 pt-1">Accessing the {formattedFeature} module</h3>
                  <p>Navigate to your dashboard and locate the {formattedFeature.toLowerCase()} section in the left sidebar. Click to open the main interface.</p>
                </div>
              </div>

              <div className="relative">
                <div className="absolute top-0 left-0 bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">2</div>
                <div className="ml-12">
                  <h3 className="mt-0 pt-1">Configuring your {formattedRole} preferences</h3>
                  <p>Before diving in, click the settings gear icon. Set up your default views and notification preferences tailored to your daily tasks as a {formattedRole.toLowerCase()}.</p>
                </div>
              </div>

              <div className="relative">
                <div className="absolute top-0 left-0 bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">3</div>
                <div className="ml-12">
                  <h3 className="mt-0 pt-1">Executing your first task</h3>
                  <p>Click the "New" button and follow the wizard. The interface is contextual and will adapt to the {formattedRole.toLowerCase()} profile you're operating under.</p>
                </div>
              </div>
            </div>

            <hr className="my-10" />

            <h2>Next Steps</h2>
            <p>
              Now that you've completed this {adj.toLowerCase()} tutorial on {formattedFeature.toLowerCase()}, you're ready to integrate it into your daily workflow. If you get stuck, our support team is always ready to help {formattedRole.toLowerCase()}s succeed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
