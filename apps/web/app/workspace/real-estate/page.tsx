"use client";

import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";

export default function RealEstatePage() {
    return (
        <SiteFrame>
            <article className="p-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold">Real Estate CRM</h1>
                    <p className="text-gray-500 mt-2">Manage properties, listings, and leads.</p>
                </header>

                <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                        <h2 className="text-lg font-semibold">Active Listings</h2>
                        <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">Add Listing</button>
                    </div>
                    <div className="p-12 text-center text-gray-500">
                        <h3 className="text-md font-medium text-gray-900 mb-1">No properties listed</h3>
                        <p className="text-sm">Add a new property to begin tracking leads.</p>
                    </div>
                </section>
            </article>
        </SiteFrame>
    );
}
