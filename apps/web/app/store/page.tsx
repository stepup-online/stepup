import React from "react";
import { ShoppingBagIcon } from "@heroicons/react/24/outline";

export const metadata = {
  title: "Store | StepUp"
};

export default function StorePublicPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBagIcon className="w-8 h-8 text-blue-600 dark:text-blue-500" />
            <span className="text-xl font-bold text-gray-900 dark:text-white">StepUp Store</span>
          </div>
          <nav className="flex items-center gap-6">
            <a href="#" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white">Catalog</a>
            <a href="#" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white">Categories</a>
            <button className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
              Cart (0)
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-16">
          <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">Our Products</h1>
          <p className="mt-4 text-xl text-gray-500 dark:text-gray-400">Discover our collection of premium items.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="group flex flex-col bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-shadow">
              <div className="aspect-h-1 aspect-w-1 w-full overflow-hidden bg-gray-200 dark:bg-gray-700 xl:aspect-h-8 xl:aspect-w-7">
                <div className="w-full h-64 bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-600">
                  Image placeholder
                </div>
              </div>
              <div className="p-6 flex flex-col flex-grow">
                <h3 className="text-sm text-gray-700 dark:text-gray-300">
                  <a href="#">
                    <span aria-hidden="true" className="absolute inset-0" />
                    Product Item {i}
                  </a>
                </h3>
                <p className="mt-1 text-lg font-medium text-gray-900 dark:text-white">${(19.99 * i).toFixed(2)}</p>
                <button className="mt-4 w-full bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                  Add to Cart
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
