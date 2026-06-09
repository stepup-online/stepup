export default function MCPServerPage() {
    return (
        <article className="p-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">StepUp MCP Server</h1>
                <p className="text-gray-500 mt-2">Manage Model Context Protocol server configuration.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold">Server Status</h2>
                    </div>
                    <div className="p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-3 h-3 rounded-full bg-gray-300"></div>
                            <span className="font-medium text-gray-700">Offline</span>
                        </div>
                        <button className="w-full bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Start Server</button>
                    </div>
                </section>

                <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold">Registered Tools</h2>
                    </div>
                    <div className="p-8 text-center text-gray-500">
                        <p className="text-sm">No tools registered yet. Configure the MCP server to begin.</p>
                    </div>
                </section>
            </div>
        </article>
    );
}
