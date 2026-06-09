export default function ContractsPage() {
    return (
        <article className="p-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">StepUp Contracts</h1>
                <p className="text-gray-500 mt-2">Manage legal agreements, signatures, and templates.</p>
            </header>

            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Document Repository</h2>
                    <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Draft Contract</button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-3 font-medium text-gray-500">Title</th>
                                <th className="px-6 py-3 font-medium text-gray-500">Status</th>
                                <th className="px-6 py-3 font-medium text-gray-500">Last Modified</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td colSpan={3} className="px-6 py-12 text-center text-gray-500">
                                    No contracts found in this workspace.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </article>
    );
}
