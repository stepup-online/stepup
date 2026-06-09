export default function LensPage() {
    return (
        <article className="p-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">StepUp Lens</h1>
                <p className="text-gray-500 mt-2">Explore deeper insights and visual data representations.</p>
            </header>

            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Visualizations</h2>
                    <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Create View</button>
                </div>
                <div className="p-12 text-center text-gray-500">
                    <h3 className="text-md font-medium text-gray-900 mb-1">No data views created</h3>
                    <p className="text-sm">Start by connecting a data source to generate visualizations.</p>
                </div>
            </section>
        </article>
    );
}
