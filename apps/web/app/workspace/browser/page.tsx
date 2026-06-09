export default function BrowserPage() {
    return (
        <article className="p-8 h-[calc(100vh-4rem)] flex flex-col">
            <header className="mb-4">
                <h1 className="text-3xl font-bold">StepUp Browser</h1>
                <p className="text-gray-500 mt-2">Secure workspace browser with tenant profiles.</p>
            </header>

            <section className="bg-white rounded-xl border border-gray-200 flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-gray-200 flex items-center gap-2 bg-gray-50">
                    <div className="flex gap-1 px-2">
                        <div className="w-3 h-3 rounded-full bg-red-400"></div>
                        <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                        <div className="w-3 h-3 rounded-full bg-green-400"></div>
                    </div>
                    <div className="flex-1 bg-white rounded border border-gray-300 px-3 py-1 text-sm text-gray-500">
                        Search or enter web address
                    </div>
                </div>
                <div className="flex-1 flex items-center justify-center bg-gray-50">
                    <div className="text-center">
                        <h2 className="text-xl font-semibold text-gray-700 mb-2">Workspace Browser Profile</h2>
                        <p className="text-gray-500 text-sm">Your secure internal browsing session is ready.</p>
                    </div>
                </div>
            </section>
        </article>
    );
}
