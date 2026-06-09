export default function ConnectPage() {
    return (
        <article className="p-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">StepUp Connect</h1>
                <p className="text-gray-500 mt-2">Manage your integrations and external API connections.</p>
            </header>

            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Active Connections</h2>
                    <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Add Connection</button>
                </div>
                <div className="p-12 text-center text-gray-500">
                    <div className="mb-4 inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100">
                        {/* Empty state icon placeholder */}
                    </div>
                    <h3 className="text-md font-medium text-gray-900 mb-1">No connections yet</h3>
                    <p className="text-sm">Connect your workspace to external services and APIs.</p>
                </div>
            </section>
        </article>
    );
}
