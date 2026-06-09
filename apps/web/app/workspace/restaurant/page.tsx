"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";

export default function RestaurantPage() {
    return (
        <SiteFrame>
            <article className="p-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold">Restaurant Management</h1>
                    <p className="text-gray-500 mt-2">Manage tables, menus, orders, and kitchen flow.</p>
                </header>

                <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                        <h2 className="text-lg font-semibold">Active Orders</h2>
                        <button className="bg-black text-white px-4 py-2 rounded-md text-sm font-medium">New Order</button>
                    </div>
                    <div className="p-12 text-center text-gray-500">
                        <h3 className="text-md font-medium text-gray-900 mb-1">No active orders</h3>
                        <p className="text-sm">Tables are currently empty.</p>
                    </div>
                </section>
            </article>
        </SiteFrame>
    );
}
