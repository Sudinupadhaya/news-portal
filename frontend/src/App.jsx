
import {
  Search, Menu, Globe2, Zap, TrendingUp,
  Clock, ArrowUpRight, Sparkles, ChevronRight
} from "lucide-react";

const stories = [
  {
    category: "TECHNOLOGY",
    title: "Artificial Intelligence is reshaping the future of global industries",
    time: "12 min ago",
    image: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=900"
  },
  {
    category: "BUSINESS",
    title: "Global markets react to new economic developments",
    time: "25 min ago",
    image: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=900"
  },
  {
    category: "WORLD",
    title: "The changing landscape of international relations",
    time: "38 min ago",
    image: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?w=900"
  }
];

function App() {
  return (
    <div className="min-h-screen bg-[#080b14] text-white">
      <div className="bg-violet-600 px-4 py-2 text-center text-sm">
        <Zap className="mr-2 inline h-4 w-4" />
        Breaking: Your world, updated by intelligent journalism.
      </div>

      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <h1 className="text-3xl font-black tracking-tight">
            NEWS<span className="text-violet-400">FORGE.</span>
          </h1>

          <nav className="hidden items-center gap-7 text-sm text-gray-300 md:flex">
            {["Home", "Nepal", "World", "Business", "Technology", "Sports"].map(item => (
              <a key={item} href="#" className="hover:text-violet-400">
                {item}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <Search className="h-5 w-5 cursor-pointer" />
            <button className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold hover:bg-violet-500">
              Subscribe
            </button>
            <Menu className="h-6 w-6 md:hidden" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-10 flex items-center gap-3 text-sm text-gray-400">
          <Globe2 className="h-4 w-4 text-violet-400" />
          SATURDAY, DECEMBER 12, 2026
          <span className="text-violet-400">/</span>
          GLOBAL NEWS INTELLIGENCE
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <div className="mb-5 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              <span className="text-sm font-bold tracking-widest text-red-400">
                EDITOR'S PICK
              </span>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              <img
                src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1400"
                className="h-[420px] w-full object-cover opacity-60"
                alt="Global technology"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080b14] via-transparent to-transparent" />
              <div className="absolute bottom-0 p-8">
                <span className="rounded bg-violet-600 px-3 py-1 text-xs font-bold">
                  GLOBAL TECHNOLOGY
                </span>
                <h2 className="mt-5 max-w-3xl text-3xl font-black leading-tight md:text-5xl">
                  The Next Generation of Technology Is Changing Our World
                </h2>
                <p className="mt-4 max-w-xl text-gray-300">
                  Explore the latest developments shaping technology,
                  business and the future of humanity.
                </p>
                <button className="mt-6 flex items-center gap-2 font-semibold text-violet-300">
                  Read Full Story <ArrowUpRight size={18} />
                </button>
              </div>
            </div>
          </section>

          <aside>
            <div className="mb-5 flex items-center gap-2">
              <Sparkles className="text-violet-400" />
              <h2 className="text-xl font-bold">AI News Brief</h2>
            </div>

            <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/70 to-[#101525] p-6">
              <span className="text-xs font-bold tracking-widest text-violet-300">
                INTELLIGENT SUMMARY
              </span>
              <h3 className="mt-4 text-xl font-bold">
                Today's Global Perspective
              </h3>
              <p className="mt-4 leading-7 text-gray-300">
                Stay informed with AI-generated summaries of important
                developments across technology, business, politics and
                international affairs.
              </p>
              <div className="mt-6 border-t border-white/10 pt-4 text-sm text-gray-400">
                <Sparkles className="mr-2 inline h-4 w-4 text-violet-400" />
                AI-powered news intelligence
              </div>
            </div>

            <div className="mt-8">
              <h2 className="mb-5 flex items-center gap-2 text-xl font-bold">
                <TrendingUp className="text-violet-400" />
                Trending Now
              </h2>
              {[
                "Artificial Intelligence",
                "Nepal Economy",
                "Global Markets",
                "Climate Change"
              ].map((item, i) => (
                <div key={item} className="flex items-center gap-4 border-b border-white/10 py-4">
                  <span className="text-2xl font-black text-violet-400">
                    0{i + 1}
                  </span>
                  <span className="flex-1 font-medium">{item}</span>
                  <ChevronRight className="h-4 w-4 text-gray-500" />
                </div>
              ))}
            </div>
          </aside>
        </div>

        <section className="mt-16">
          <div className="mb-7 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-violet-400">
                FRESH UPDATES
              </p>
              <h2 className="mt-2 text-3xl font-black">Latest Stories</h2>
            </div>
            <button className="flex items-center gap-2 text-sm text-violet-300">
              View All <ArrowUpRight size={16} />
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {stories.map(story => (
              <article key={story.title} className="overflow-hidden rounded-xl border border-white/10 bg-[#111827] transition hover:-translate-y-1 hover:border-violet-500/50">
                <img
                  src={story.image}
                  alt={story.category}
                  className="h-52 w-full object-cover"
                />
                <div className="p-5">
                  <p className="text-xs font-bold tracking-widest text-violet-400">
                    {story.category}
                  </p>
                  <h3 className="mt-3 text-lg font-bold leading-7">
                    {story.title}
                  </h3>
                  <p className="mt-5 text-sm text-gray-500">
                    <Clock className="mr-2 inline h-4 w-4" />
                    {story.time}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-20 border-t border-white/10 px-6 py-10 text-center">
        <h2 className="text-2xl font-black">
          NEWS<span className="text-violet-400">FORGE.</span>
        </h2>
        <p className="mt-3 text-sm text-gray-500">
          Intelligent Journalism. A World Informed.
        </p>
        <p className="mt-6 text-xs text-gray-600">
          © 2026 NewsForge. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default App;
