
import Link from "next/link";

const stories = [
  {
    category: "NATIONAL",
    title: "नेपालको राजनीतिक परिदृश्यमा नयाँ बहस र परिवर्तनका सम्भावना",
    time: "१२ मिनेट अघि",
    image: "photo-1529107386315-e1a2ed48a620",
    size: "large",
  },
  {
    category: "TECHNOLOGY",
    title: "कृत्रिम बुद्धिमत्ताले बदल्दैछ नेपालको डिजिटल भविष्य",
    time: "२५ मिनेट अघि",
    image: "photo-1677442136019-21780ecad995",
  },
  {
    category: "BUSINESS",
    title: "अर्थतन्त्र र लगानीका नयाँ सम्भावनाहरू",
    time: "३५ मिनेट अघि",
    image: "photo-1611974789855-9c2a0a7236a3",
  },
  {
    category: "WORLD",
    title: "विश्व बजारमा प्रविधि र आर्थिक परिवर्तनको प्रभाव",
    time: "५० मिनेट अघि",
    image: "photo-1526304640581-d334cdbbf45e",
  },
];

const trending = [
  "नेपालको डिजिटल रूपान्तरणमा नयाँ अवसर",
  "शेयर बजारमा लगानीकर्ताको चासो",
  "शिक्षा क्षेत्रमा प्रविधिको प्रयोग बढ्दै",
  "युवामाझ उद्यमशीलताको आकर्षण",
  "विश्व अर्थतन्त्रमा नयाँ चुनौती",
];

const categories = [
  "राजनीति",
  "अर्थतन्त्र",
  "समाज",
  "प्रविधि",
  "खेलकुद",
  "मनोरञ्जन",
  "विश्व",
];

function NewsImage({
  id,
  alt,
  className = "",
}: {
  id: string;
  alt: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={`h-full w-full bg-cover bg-center ${className}`}
      style={{
        backgroundImage: `url("https://images.unsplash.com/${id}?auto=format&fit=crop&w=1100&q=85")`,
      }}
    />
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#191919]">

      {/* TOP BAR */}
      <div className="bg-[#191919] text-white">
        <div className="mx-auto flex max-w-[1400px] justify-between px-5 py-2 text-[11px] tracking-wide">
          <span>शनिबार | काठमाडौं, नेपाल</span>
          <span className="hidden sm:block text-gray-400">
            समाचार • विश्लेषण • विचार
          </span>
          <span>EN | NE</span>
        </div>
      </div>

      {/* MASTHEAD */}
      <header className="mx-auto max-w-[1400px] px-5">
        <div className="flex flex-col items-center justify-between gap-5 border-b border-black/10 py-8 md:flex-row">
          <div className="hidden text-xs text-gray-500 md:block">
            निष्पक्ष पत्रकारिता
            <br />
            विश्वसनीय जानकारी
          </div>

          <Link href="/" className="text-center">
            <div className="text-5xl font-black tracking-[-3px] sm:text-6xl">
              NE<span className="text-[#c52832]">WS</span>
              <span className="text-[#c52832]">.</span>
            </div>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-[5px] text-gray-500">
              Nepal Digital Media
            </p>
          </Link>

          <div className="hidden items-center gap-3 md:flex">
            <button
              aria-label="Search"
              className="rounded-full border border-black/15 px-4 py-2 text-sm hover:bg-black hover:text-white"
            >
              Search ⌕
            </button>
            <button className="bg-[#c52832] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#a91e28]">
              E-Paper ↗
            </button>
          </div>
        </div>

        {/* NAVIGATION */}
        <nav className="flex items-center justify-between gap-5 overflow-x-auto border-b border-black/10 py-4">
          <Link
            href="/"
            className="shrink-0 text-sm font-black text-[#c52832]"
          >
            गृहपृष्ठ
          </Link>
          {categories.map((category) => (
            <a
              key={category}
              href="#latest"
              className="shrink-0 text-sm font-semibold text-[#424242] transition hover:text-[#c52832]"
            >
              {category}
            </a>
          ))}
          <a
            href="#latest"
            className="shrink-0 text-sm font-semibold"
          >
            सबै समाचार →
          </a>
        </nav>
      </header>

      {/* BREAKING NEWS */}
      <section className="mx-auto max-w-[1400px] px-5 pt-5">
        <div className="flex items-stretch border border-[#c52832]/20 bg-white">
          <div className="flex shrink-0 items-center bg-[#c52832] px-4 py-3 text-[10px] font-black tracking-widest text-white sm:px-6">
            <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-white" />
            BREAKING
          </div>
          <div className="flex items-center overflow-hidden px-4 text-xs font-medium sm:text-sm">
            नेपालको डिजिटल समाचार संसारमा स्वागत छ।
          </div>
        </div>
      </section>

      {/* HERO SECTION */}
      <section className="mx-auto max-w-[1400px] px-5 pb-12 pt-10">
        <div className="mb-7 flex items-end justify-between border-b-2 border-black pb-3">
          <div>
            <p className="mb-1 text-[10px] font-black uppercase tracking-[4px] text-[#c52832]">
              The Latest Perspective
            </p>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              आजका मुख्य समाचार
            </h1>
          </div>
          <span className="hidden text-xs font-medium text-gray-500 sm:block">
            TOP STORIES / 01
          </span>
        </div>

        <div className="grid gap-7 lg:grid-cols-12">

          {/* FEATURED STORY */}
          <article className="group lg:col-span-7">
            <div className="relative h-[300px] overflow-hidden bg-gray-200 sm:h-[430px]">
              <NewsImage
                id="photo-1529107386315-e1a2ed48a620"
                alt="National political news"
                className="transition duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
              <span className="absolute left-5 top-5 bg-[#c52832] px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">
                Special Report
              </span>
              <div className="absolute bottom-0 p-6 text-white sm:p-9">
                <p className="mb-3 text-xs font-bold uppercase tracking-widest text-red-300">
                  राष्ट्रिय समाचार
                </p>
                <h2 className="max-w-2xl text-2xl font-black leading-tight sm:text-4xl">
                  नेपालको भविष्य, विकास र परिवर्तनका नयाँ सम्भावनाहरू
                </h2>
                <p className="mt-4 text-xs text-gray-300">
                  विशेष रिपोर्ट · ५ मिनेट पढ्ने समय
                </p>
              </div>
            </div>
          </article>

          {/* SECONDARY STORIES */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <article className="group grid grid-cols-5 gap-4 border-b border-black/10 pb-6">
              <div className="col-span-2 h-32 overflow-hidden sm:h-40">
                <NewsImage
                  id="photo-1677442136019-21780ecad995"
                  alt="Artificial intelligence"
                  className="transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="col-span-3 flex flex-col justify-center">
                <p className="text-[10px] font-black tracking-widest text-[#c52832]">
                  TECHNOLOGY
                </p>
                <h3 className="mt-2 text-base font-black leading-snug sm:text-xl">
                  कृत्रिम बुद्धिमत्ताले बदल्दैछ नेपालको डिजिटल भविष्य
                </h3>
                <p className="mt-3 text-[10px] text-gray-500">
                  २५ मिनेट अघि
                </p>
              </div>
            </article>

            <article className="group grid grid-cols-5 gap-4 border-b border-black/10 pb-6">
              <div className="col-span-2 h-32 overflow-hidden sm:h-40">
                <NewsImage
                  id="photo-1611974789855-9c2a0a7236a3"
                  alt="Financial market"
                  className="transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="col-span-3 flex flex-col justify-center">
                <p className="text-[10px] font-black tracking-widest text-[#c52832]">
                  BUSINESS
                </p>
                <h3 className="mt-2 text-base font-black leading-snug sm:text-xl">
                  अर्थतन्त्र र लगानीका नयाँ सम्भावनाहरू
                </h3>
                <p className="mt-3 text-[10px] text-gray-500">
                  ३५ मिनेट अघि
                </p>
              </div>
            </article>

            <article className="group grid grid-cols-5 gap-4">
              <div className="col-span-2 h-32 overflow-hidden sm:h-40">
                <NewsImage
                  id="photo-1526304640581-d334cdbbf45e"
                  alt="World economy"
                  className="transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="col-span-3 flex flex-col justify-center">
                <p className="text-[10px] font-black tracking-widest text-[#c52832]">
                  WORLD
                </p>
                <h3 className="mt-2 text-base font-black leading-snug sm:text-xl">
                  विश्व बजारमा प्रविधि र आर्थिक परिवर्तनको प्रभाव
                </h3>
                <p className="mt-3 text-[10px] text-gray-500">
                  ५० मिनेट अघि
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* LATEST NEWS */}
      <section id="latest" className="border-t border-black/10 bg-white">
        <div className="mx-auto max-w-[1400px] px-5 py-14">
          <div className="mb-9 flex items-end justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[4px] text-[#c52832]">
                Stay Informed
              </p>
              <h2 className="mt-2 text-3xl font-black">
                ताजा समाचार
              </h2>
            </div>
            <a
              href="#latest"
              className="text-xs font-bold text-[#c52832]"
            >
              सबै समाचार हेर्नुहोस् →
            </a>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {stories.map((story) => (
              <article key={story.category} className="group">
                <div className="mb-4 h-48 overflow-hidden bg-gray-100">
                  <NewsImage
                    id={story.image}
                    alt={story.title}
                    className="transition duration-700 group-hover:scale-105"
                  />
                </div>
                <p className="text-[10px] font-black uppercase tracking-[2px] text-[#c52832]">
                  {story.category}
                </p>
                <h3 className="mt-3 text-lg font-black leading-snug transition group-hover:text-[#c52832]">
                  {story.title}
                </h3>
                <p className="mt-3 text-[10px] text-gray-500">
                  {story.time}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* TRENDING AND EDITORIAL */}
      <section className="border-t border-black/10 bg-[#f3f1ed]">
        <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-14 lg:grid-cols-3">

          <div className="lg:col-span-2">
            <p className="text-[10px] font-black uppercase tracking-[4px] text-[#c52832]">
              Popular Stories
            </p>
            <h2 className="mb-8 mt-2 text-3xl font-black">
              पाठकको रोजाइ
            </h2>

            <div className="border-t border-black/20">
              {trending.map((item, index) => (
                <article
                  key={item}
                  className="flex items-center gap-6 border-b border-black/10 py-5"
                >
                  <span className="text-4xl font-black text-[#c52832]/25">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-base font-bold sm:text-lg">
                    {item}
                  </h3>
                  <span className="ml-auto text-gray-400">↗</span>
                </article>
              ))}
            </div>
          </div>

          <aside className="bg-[#191919] p-7 text-white sm:p-9">
            <p className="text-[10px] font-black uppercase tracking-[4px] text-red-400">
              Editorial Desk
            </p>
            <h2 className="mt-5 text-3xl font-black leading-tight">
              समाचारभन्दा अगाडि।
              <span className="block text-[#e34a53]">
                सत्यको पक्षमा।
              </span>
            </h2>
            <p className="mt-5 text-sm leading-7 text-gray-400">
              महत्वपूर्ण घटना, गहिरो विश्लेषण र विश्वसनीय
              जानकारीका लागि हामीसँग जोडिनुहोस्।
            </p>
            <div className="my-8 h-px bg-white/15" />
            <p className="text-xs font-bold uppercase tracking-widest">
              Newsletter
            </p>
            <input
              type="email"
              placeholder="तपाईंको इमेल ठेगाना"
              className="mt-4 w-full border border-white/20 bg-white/10 px-4 py-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-red-400"
            />
            <button className="mt-3 w-full bg-[#c52832] py-4 text-xs font-black uppercase tracking-widest hover:bg-red-700">
              Subscribe →
            </button>
          </aside>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#111111] text-white">
        <div className="mx-auto max-w-[1400px] px-5 py-12">
          <div className="flex flex-col justify-between gap-8 border-b border-white/10 pb-10 md:flex-row">
            <div>
              <h2 className="text-5xl font-black tracking-[-3px]">
                NE<span className="text-[#c52832]">WS.</span>
              </h2>
              <p className="mt-3 text-xs text-gray-500">
                Nepal Digital Media
              </p>
              <p className="mt-2 text-sm text-gray-400">
                सत्य • तथ्य • विश्वसनीयता
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-5 text-xs text-gray-400">
              <a href="#latest">हाम्रो बारेमा</a>
              <a href="#latest">सम्पर्क</a>
              <a href="#latest">गोपनीयता नीति</a>
              <a href="#latest">विज्ञापन</a>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-3 pt-7 text-[10px] text-gray-500 sm:flex-row">
            <p>© 2026 Nepal Digital Media. All rights reserved.</p>
            <p>Independent Digital Journalism.</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
