import { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepUp Tutorials | Learn how to use StepUp",
  description: "Explore our collection of tutorials to master StepUp and grow your business.",
};

export default function TutorialsPage() {
  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">StepUp Tutorials</h1>
      <p className="mb-4">Welcome to the StepUp tutorials. We're building a massive collection of guides and tutorials to help you master our platform.</p>
    </div>
  );
}
