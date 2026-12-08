import { useState } from 'react'

const nav = [
  { label: 'Services', href: '#services' },
  { label: 'About', href: '#about' },
]

const services = [
  { number: '01', icon: 'brand', title: 'Brand identity', text: 'Find your voice and give it a visual identity people will remember.' },
  { number: '02', icon: 'web', title: 'Web design', text: 'Make a great first impression with a site that feels as good as it looks.' },
  { number: '03', icon: 'code', title: 'Development', text: 'Bring your ideas to life with fast, accessible websites built to last.' },
] as const

function Icon({ name, className = 'size-5' }: { name: 'arrow' | 'diagonal' | 'brand' | 'web' | 'code'; className?: string }) {
  const paths = {
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    diagonal: 'M6 18 18 6M7 6h11v11',
    brand: 'm12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z',
    web: 'M3 5h18v14H3zM3 9h18m-14 0V5',
    code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  }
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" className="size-9 rounded-[9px] bg-electric" fill="none">
      <path d="M10 25V11l16 14V11M17 25v-5m2-4v-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const inner = [-54, 434, 55, 384, 300, 357, 303, 305, 309, 262, 163, 275, 162, 205, 161, 149, 254, 130, 348, 122, 411, 116, 473, 92, 488, 30]
const outer = [-5, 565, 165, 508, 419, 430, 410, 315, 405, 242, 228, 228, 224, 199, 219, 173, 299, 182, 372, 174, 479, 161, 562, 121, 579, 1]

function curve(t: number) {
  const points = inner.map((value, i) => (value + (outer[i] - value) * t).toFixed(1))
  return `M${points.slice(0, 2).join(' ')} ${Array.from({ length: 4 }, (_, i) => `C${points.slice(2 + i * 6, 8 + i * 6).join(' ')}`).join(' ')}`
}

function HeroArt() {
  const silhouette = `${curve(0)} L579 1 C562 121 479 161 372 174 C299 182 219 173 224 199 C228 228 405 242 410 315 C419 430 165 508 -5 565 Z`
  return (
    <figure aria-label="Abstract blue ribbon illustration, Forward by Design" className="relative isolate aspect-[1.13] overflow-hidden rounded-[20px] bg-[#081646] text-white">
      <svg aria-hidden="true" viewBox="0 0 550 486" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="night" x2="1" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#081237" /><stop offset=".56" stopColor="#0b1a51" /><stop offset="1" stopColor="#12318c" />
          </linearGradient>
          <pattern id="grid" width="33" height="33" patternUnits="userSpaceOnUse" x="11" y="11">
            <path d="M33 0H0V33" stroke="#a8c4ff" strokeOpacity=".18" fill="none" />
          </pattern>
          <linearGradient id="ribbon" x1="66" y1="440" x2="420" y2="56" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1737dc" /><stop offset=".21" stopColor="#3766ff" /><stop offset=".35" stopColor="#92baff" />
            <stop offset=".49" stopColor="#2145eb" /><stop offset=".60" stopColor="#1835bb" /><stop offset=".73" stopColor="#6494ff" />
            <stop offset=".85" stopColor="#2d55ec" /><stop offset="1" stopColor="#9fc4ff" />
          </linearGradient>
          <linearGradient id="threads" x1="50" y1="440" x2="415" y2="52" gradientUnits="userSpaceOnUse">
            <stop stopColor="#658cff" /><stop offset=".33" stopColor="#d5e6ff" /><stop offset=".51" stopColor="#335cff" />
            <stop offset=".72" stopColor="#c8deff" /><stop offset=".85" stopColor="#6388ff" /><stop offset="1" stopColor="#e2eeff" />
          </linearGradient>
        </defs>
        <path d="M0 0h550v486H0z" fill="url(#night)" />
        <path d="M0 0h550v486H0z" fill="url(#grid)" />
        <circle cx="341" cy="243" r="179" fill="none" stroke="#abc6ff" strokeOpacity=".26" strokeDasharray="3 6" />
        <circle cx="341" cy="243" r="146" fill="none" stroke="#abc6ff" strokeOpacity=".17" />
        <path d={silhouette} fill="url(#ribbon)" />
        {Array.from({ length: 33 }, (_, i) => <path key={i} d={curve(i / 32)} stroke="url(#threads)" strokeWidth={i % 8 === 0 ? 1.05 : 0.54} opacity={i % 8 === 0 ? 0.83 : 0.53} fill="none" />)}
        <path d="M104 253v18m-9-9h18m365-35v16m-8-8h16M452 378v20m-10-10h20" stroke="#bfd4ff" strokeOpacity=".8" />
        <path d="M73 299h7m-3.5-3.5v7m422 25h8m-4-4v8" stroke="#8baaff" />
      </svg>
      <div className="absolute top-5 left-5 flex items-center gap-2 font-mono text-xs tracking-[.13em] sm:top-7 sm:left-7"><span className="size-2 rounded-full bg-[#9cbdff]" /> NORTHLINE / 01</div>
      <figcaption className="absolute inset-x-5 bottom-5 flex items-center justify-between gap-3 rounded-xl border border-white/25 bg-[#09153d] px-4 py-3 sm:inset-x-6 sm:bottom-6 sm:px-5">
        <span className="text-sm font-semibold">Forward by design.</span>
        <span className="font-mono text-xs tracking-[.12em] text-[#c2d4ff]">STUDIO SERIES</span>
      </figcaption>
    </figure>
  )
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="shell flex min-h-[76px] flex-wrap items-center justify-between gap-3">
          <a href="#" className="inline-flex min-h-11 items-center gap-2.5 text-[21px] font-bold tracking-[-.05em]" aria-label="Northline Studio home"><Mark /> northline<span className="-ml-2.5 text-electric">.</span></a>
          <button type="button" className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold sm:hidden" aria-expanded={menuOpen} aria-controls="primary-nav" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? 'Close' : 'Menu'}</button>
          <nav id="primary-nav" aria-label="Primary navigation" className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 pb-4 sm:flex sm:w-auto sm:flex-row sm:items-center sm:gap-8 sm:pb-0`}>
            {nav.map(({ label, href }) => <a key={href} href={href} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-electric">{label}</a>)}
            <a href="#contact" onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-line px-4 text-sm font-semibold hover:border-electric hover:text-electric">Let’s talk <Icon name="diagonal" className="size-4" /></a>
          </nav>
        </div>
      </header>

      <main>
        <section className="shell grid items-center gap-10 py-12 lg:grid-cols-[1fr_1.03fr] lg:gap-15 lg:py-[70px]" aria-labelledby="hero-title">
          <div>
            <p className="eyebrow inline-flex items-center gap-2 rounded-full bg-[#eef3ff] px-3.5 py-2"><span className="size-1.5 rounded-full bg-electric" /> INDEPENDENT DIGITAL STUDIO</p>
            <h1 id="hero-title" className="mt-5 text-[clamp(2.75rem,6vw,5.15rem)] leading-[.99] font-bold tracking-[-.075em]">Good design.<br /><span className="text-electric">Better digital.</span></h1>
            <p className="mt-6 max-w-[420px] text-base leading-[1.65] text-muted sm:text-lg">We build distinctive brands and thoughtful websites for people with something good to put into the world.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#services" className="action bg-electric text-white hover:bg-[#163dc9]">Explore our services <Icon name="arrow" /></a>
              <a href="#about" className="action border border-line hover:border-electric hover:text-electric">About Northline</a>
            </div>
          </div>
          <HeroArt />
        </section>

        <section id="services" className="scroll-mt-6 border-y border-line bg-[#f3f6fc] py-13 sm:py-16" aria-labelledby="services-title">
          <div className="shell">
            <p className="eyebrow flex items-center gap-2.5"><span className="h-px w-6 bg-electric" /> WHAT WE DO</p>
            <div className="mt-3 grid items-end gap-3 md:grid-cols-[1.5fr_1fr] md:gap-8">
              <h2 id="services-title" className="section-title">From idea to online.</h2>
              <p className="max-w-sm text-base leading-relaxed text-muted md:justify-self-end">A small studio for the whole journey, from finding your voice to getting your site live.</p>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {services.map(({ number, icon, title, text }) => (
                <article key={number} className="rounded-2xl border border-line bg-white p-6">
                  <div className="flex items-start justify-between">
                    <span className="grid size-11 place-items-center rounded-[10px] bg-[#edf2ff] text-electric"><Icon name={icon} /></span>
                    <span className="font-mono text-xs text-muted">/ {number}</span>
                  </div>
                  <h3 className="mt-5 text-[22px] font-bold tracking-[-.04em]">{title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-muted">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="shell grid scroll-mt-6 gap-5 py-14 md:grid-cols-2 md:items-center md:gap-12 md:py-20" aria-labelledby="about-title">
          <div>
            <p className="eyebrow flex items-center gap-2.5"><span className="h-px w-6 bg-electric" /> ABOUT NORTHLINE</p>
            <h2 id="about-title" className="section-title mt-3">Small by design.</h2>
          </div>
          <p className="max-w-xl text-lg leading-relaxed text-muted">Northline is an independent studio that brings brand, design, and development together. Working with one small team means the people who help shape the idea are the same people who build it.</p>
        </section>

        <section id="contact" className="scroll-mt-6 bg-[#0b1740] py-14 text-white sm:py-17" aria-labelledby="contact-title">
          <div className="shell flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow !text-[#bed1ff]">HAVE A PROJECT IN MIND?</p>
              <h2 id="contact-title" className="section-title mt-3">Let’s talk.</h2>
            </div>
            <a href="mailto:hello@northline.example" className="action bg-white text-ink hover:bg-[#e6eeff]">Email the studio <Icon name="diagonal" className="size-4" /></a>
          </div>
        </section>
      </main>

      <footer className="shell flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-muted">
        <span>© {new Date().getFullYear()} Northline Studio · Sample website</span>
        <a href="#" className="inline-flex min-h-11 items-center gap-2 font-semibold hover:text-electric">Back to top <Icon name="diagonal" className="size-4" /></a>
      </footer>
    </>
  )
}
