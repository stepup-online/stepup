export function Navbar() {
  return (
    <nav className="border-b border-neutral-800 bg-neutral-950/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="/" className="font-bold text-xl tracking-tight text-white flex items-center gap-2">
          <div className="w-6 h-6 bg-indigo-500 rounded-md"></div>
          StepUp
        </a>
        <div className="hidden md:flex items-center gap-8 text-sm text-neutral-400">
          <a href="/pricing" className="hover:text-white transition-colors">Pricing</a>
          <a href="/blog" className="hover:text-white transition-colors">Blog</a>
          <a href="/tutorials" className="hover:text-white transition-colors">Tutorials</a>
          <a href="/login" className="hover:text-white transition-colors">Login</a>
          <a href="/signup" className="bg-white text-black px-4 py-2 rounded-full font-medium hover:bg-neutral-200 transition-colors">Get Started</a>
        </div>
      </div>
    </nav>
  );
}
