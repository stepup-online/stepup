import { Metadata } from 'next';
import { notFound } from 'next/navigation';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  if (slug.startsWith('stepup-vs-') && slug.includes('-for-')) {
    // Competitor vs StepUp for Industry
    const parts = slug.split('-');
    const vsIdx = parts.indexOf('vs');
    const forIdx = parts.indexOf('for');

    const competitor = parts.slice(vsIdx + 1, forIdx).join('-');
    const industry = parts.slice(forIdx + 1).join('-');

    const formattedComp = competitor.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const formattedInd = industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

    return {
      title: `StepUp vs ${formattedComp} for the ${formattedInd} Industry`,
      description: `Compare StepUp and ${formattedComp} to see which is the best choice for ${formattedInd} businesses. Read our comprehensive analysis.`,
      openGraph: {
        title: `StepUp vs ${formattedComp} for ${formattedInd}`,
        description: `Compare StepUp and ${formattedComp} to see which is the best choice for ${formattedInd} businesses.`,
        type: 'article',
      }
    };
  } else if (slug.startsWith('stepup-') && slug.includes('-for-') && slug.endsWith('s')) {
    // StepUp Feature for Role
    const parts = slug.split('-');
    const forIdx = parts.indexOf('for');

    const feature = parts.slice(1, forIdx).join('-');
    const roleRaw = parts.slice(forIdx + 1).join('-');
    const role = roleRaw.endsWith('s') ? roleRaw.slice(0, -1) : roleRaw;

    const formattedFeat = feature.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const formattedRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

    return {
      title: `StepUp ${formattedFeat} Solutions for ${formattedRole}s`,
      description: `Discover how StepUp's ${formattedFeat} capabilities can empower ${formattedRole}s to achieve more.`,
      openGraph: {
        title: `StepUp ${formattedFeat} for ${formattedRole}s`,
        description: `Discover how StepUp's ${formattedFeat} capabilities can empower ${formattedRole}s.`,
        type: 'article',
      }
    };
  }

  return { title: 'Solutions | StepUp' };
}

export default async function SolutionPage({ params }: PageProps) {
  const { slug } = await params;

  if (slug.startsWith('stepup-vs-') && slug.includes('-for-')) {
    return <CompetitorComparison slug={slug} />;
  } else if (slug.startsWith('stepup-') && slug.includes('-for-') && slug.endsWith('s')) {
    return <FeatureRoleSolution slug={slug} />;
  }

  notFound();
}

function CompetitorComparison({ slug }: { slug: string }) {
  const parts = slug.split('-');
  const vsIdx = parts.indexOf('vs');
  const forIdx = parts.indexOf('for');

  const competitor = parts.slice(vsIdx + 1, forIdx).join('-');
  const industry = parts.slice(forIdx + 1).join('-');

  const formattedComp = competitor.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedInd = industry.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return (
    <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white sm:text-5xl tracking-tight mb-4">
          StepUp vs. {formattedComp}
        </h1>
        <p className="text-xl text-gray-500 dark:text-gray-400 max-w-3xl mx-auto">
          The ultimate comparison for the {formattedInd} industry. See why forward-thinking companies are making the switch.
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl overflow-hidden mb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700">
          <div className="p-8 sm:p-12">
            <div className="flex items-center justify-center h-16 w-16 rounded-md bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 mb-6 mx-auto md:mx-0">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center md:text-left">Why StepUp Wins</h2>
            <ul className="space-y-4">
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span className="text-gray-600 dark:text-gray-300">Purpose-built workflows specifically for {formattedInd} companies</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span className="text-gray-600 dark:text-gray-300">Transparent pricing with no hidden implementation fees</span>
              </li>
              <li className="flex items-start">
                <span className="text-green-500 mr-2">✓</span>
                <span className="text-gray-600 dark:text-gray-300">Modern, intuitive interface that teams actually enjoy using</span>
              </li>
            </ul>
          </div>

          <div className="p-8 sm:p-12 bg-gray-50 dark:bg-gray-800/50">
            <div className="flex items-center justify-center h-16 w-16 rounded-md bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 mb-6 mx-auto md:mx-0">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center md:text-left">Where {formattedComp} Falls Short</h2>
            <ul className="space-y-4">
              <li className="flex items-start">
                <span className="text-red-500 mr-2">✗</span>
                <span className="text-gray-600 dark:text-gray-300">Generic features that require heavy customization for {formattedInd}</span>
              </li>
              <li className="flex items-start">
                <span className="text-red-500 mr-2">✗</span>
                <span className="text-gray-600 dark:text-gray-300">Clunky legacy architecture that slows down daily operations</span>
              </li>
              <li className="flex items-start">
                <span className="text-red-500 mr-2">✗</span>
                <span className="text-gray-600 dark:text-gray-300">Lengthy support response times and complex account management</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h2 className="text-2xl font-bold mb-6">Ready for a better solution for your {formattedInd} business?</h2>
        <a href="/contact" className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700">
          Talk to Sales
        </a>
      </div>
    </div>
  );
}

function FeatureRoleSolution({ slug }: { slug: string }) {
  const parts = slug.split('-');
  const forIdx = parts.indexOf('for');

  const feature = parts.slice(1, forIdx).join('-');
  const roleRaw = parts.slice(forIdx + 1).join('-');
  const role = roleRaw.endsWith('s') ? roleRaw.slice(0, -1) : roleRaw;

  const formattedFeat = feature.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedRole = role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="prose prose-lg dark:prose-invert max-w-none">
        <h1 className="text-center">StepUp {formattedFeat} for {formattedRole}s</h1>
        <p className="lead text-center">
          Empowering every {formattedRole.toLowerCase()} with state-of-the-art {formattedFeat.toLowerCase()} capabilities.
        </p>

        <img
          src={`https://images.unsplash.com/photo-1522071820081-009f0129c71c?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80`}
          alt={`${formattedRole} using ${formattedFeat}`}
          className="rounded-xl shadow-lg w-full object-cover h-64 mb-8"
        />

        <h2>The Challenge for {formattedRole}s</h2>
        <p>
          As a {formattedRole.toLowerCase()}, managing {formattedFeat.toLowerCase()} processes can often be disjointed and frustrating. Traditional tools require you to jump between different interfaces, losing context and wasting valuable time that could be spent on higher-leverage activities.
        </p>

        <h2>The StepUp Solution</h2>
        <p>
          We built our {formattedFeat.toLowerCase()} module with the specific needs of {formattedRole.toLowerCase()}s in mind. By centralizing your workflow, you can:
        </p>
        <ul>
          <li><strong>Gain instant visibility</strong> into all ongoing {formattedFeat.toLowerCase()} activities without asking for status updates.</li>
          <li><strong>Automate repetitive tasks</strong> that typically eat up your day.</li>
          <li><strong>Collaborate seamlessly</strong> with other stakeholders directly within the context of the work.</li>
        </ul>

        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-8 text-white mt-12 text-center">
          <h2 className="text-white mt-0 border-none">Experience the difference</h2>
          <p className="text-blue-100 mb-6">Join thousands of other {formattedRole.toLowerCase()}s who have upgraded their workflow.</p>
          <a href="/signup" className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-blue-700 bg-white hover:bg-blue-50 transition-colors">
            Get Started For Free
          </a>
        </div>
      </div>
    </div>
  );
}
