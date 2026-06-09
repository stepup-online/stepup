export default function PocketPage() {
    return (
        <article className="p-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">StepUp Pocket</h1>
                <p className="text-gray-500 mt-2">Access your saved items, notes, and quick references.</p>
            </header>

            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h2 className="text-lg font-semibold">Saved Items</h2>
                    <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">New Item</button>
                </div>
                <div className="p-12 text-center text-gray-500">
                    <h3 className="text-md font-medium text-gray-900 mb-1">Your pocket is empty</h3>
                    <p className="text-sm">Save articles, notes, and links here for quick access later.</p>
                </div>
            </section>
        </article>
    );
}
