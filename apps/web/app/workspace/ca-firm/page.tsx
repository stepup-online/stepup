"use client";

import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export default function CAFirmPage() {
    return (
        <SiteFrame>
            <article className="p-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold">CA & Accounting Firm</h1>
                    <p className="text-gray-500 mt-2">Manage client compliance, filings, and tasks.</p>
                </header>

                <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                        <h2 className="text-lg font-semibold">Upcoming Deadlines</h2>
                        <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Add Task</button>
                    </div>
                    <div className="p-12 text-center text-gray-500">
                        <h3 className="text-md font-medium text-gray-900 mb-1">No upcoming deadlines</h3>
                        <p className="text-sm">All compliance tasks are currently up to date.</p>
                    </div>
                </section>
            </article>
        </SiteFrame>
    );
}
