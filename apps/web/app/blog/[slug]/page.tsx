import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parsePseoSlug } from '../../../lib/pseo-engine';
import { Navbar } from '../../../components/navbar';
import { Footer } from '../../../components/footer';

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { isValid, feature, role, industry } = parsePseoSlug(slug);

  if (!isValid) {
    return {
      title: 'Blog | StepUp',
    };
  }

  const title = `Best ${feature?.replace(/-/g, ' ')} Software for ${role?.replace(/-/g, ' ')} in ${industry?.replace(/-/g, ' ')} | StepUp`;
  const description = `Discover why StepUp provides the ultimate ${feature?.replace(/-/g, ' ')} solution tailored specifically for ${role?.replace(/-/g, ' ')} professionals working in the ${industry?.replace(/-/g, ' ')} industry. Start your free trial today.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const { isValid, feature, role, industry } = parsePseoSlug(slug);

  if (!isValid) {
    // If not a PSEO slug, maybe it's a regular blog post that we should handle or fallback
    return notFound();
  }

  const formattedFeature = feature?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedRole = role?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  const formattedIndustry = industry?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans selection:bg-indigo-500/30">
      <Navbar />

      <main className="max-w-4xl mx-auto px-6 py-24">
        <div className="mb-12">
          <div className="inline-block px-3 py-1 mb-6 text-sm font-medium text-indigo-400 bg-indigo-500/10 rounded-full border border-indigo-500/20">
            {formattedIndustry} Industry Guide
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
            The Ultimate <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">{formattedFeature}</span> Solution for Every {formattedRole}
          </h1>
          <p className="text-xl text-neutral-400 leading-relaxed">
            In the fast-paced {formattedIndustry} sector, having the right tools can make or break your operations. Learn how StepUp's specialized features help {formattedRole}s streamline their workflow.
          </p>
        </div>

        <div className="prose prose-invert prose-lg max-w-none">
          <h2>Why {formattedRole}s in {formattedIndustry} Need Better {formattedFeature}</h2>
          <p>
            The demands on a {formattedRole} within the {formattedIndustry} industry are unique and constantly evolving. Standard, one-size-fits-all software simply doesn't cut it anymore. When dealing with {formattedFeature}, you need precision, reliability, and integrations that actually work.
          </p>

          <h3>Key Challenges</h3>
          <ul>
            <li><strong>Data Silos:</strong> Information gets trapped in different systems.</li>
            <li><strong>Compliance:</strong> Regulatory requirements in {formattedIndustry} are strict.</li>
            <li><strong>Efficiency:</strong> Manual entry wastes valuable hours every week.</li>
          </ul>

          <h2>How StepUp Solves These Issues</h2>
          <p>
            StepUp was built from the ground up with modularity in mind. Our {formattedFeature} module isn't just an add-on; it's a core component designed to interact seamlessly with your entire tech stack.
          </p>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8 my-8">
            <h4 className="text-xl font-bold text-white mb-4">Ready to upgrade your workflow?</h4>
            <p className="text-neutral-400 mb-6">
              Join thousands of other {formattedIndustry} professionals using StepUp.
            </p>
            <a href="/signup" className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-white text-black font-semibold hover:bg-neutral-200 transition-colors">
              Start Free Trial
            </a>
          </div>

          <h2>Conclusion</h2>
          <p>
            As a {formattedRole}, your time is best spent on strategic initiatives, not wrestling with outdated software. By adopting a modern {formattedFeature} solution, you position your {formattedIndustry} business for sustainable growth.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
