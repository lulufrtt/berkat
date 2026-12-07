import { Navbar, Footer } from '../../components/layout/Navbar'

export function LandingPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main>
        {/* Hero */}
        <section className="container-page py-16 text-center md:py-24">
          <span className="animate-fade-in inline-block rounded-full bg-fresh-100 px-4 py-1.5 text-sm font-semibold text-fresh-700">
            Malaysia's surplus food marketplace
          </span>
          <h1 className="animate-fade-in-up mt-6 text-4xl font-extrabold leading-tight text-forest-950 md:text-6xl">
            Good food.{' '}
            <span className="text-forest-700">Better prices.</span>{' '}
            <span className="text-amber-warm">Less waste.</span>
          </h1>
          <p className="animate-fade-in-up mx-auto mt-6 max-w-2xl text-lg text-forest-700">
            BERKAT connects food businesses across Malaysia with people who love
            good food — selling quality surplus at discounted prices before it
            goes to waste.
          </p>
          <div className="animate-fade-in-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="/register"
              className="w-full rounded-xl bg-forest-700 px-8 py-3.5 font-semibold text-cream transition hover:bg-forest-800 sm:w-auto"
            >
              Save food near me
            </a>
            <a
              href="/register"
              className="w-full rounded-xl border border-forest-700 px-8 py-3.5 font-semibold text-forest-700 transition hover:bg-forest-50 sm:w-auto"
            >
              Sell your surplus
            </a>
          </div>
        </section>

        {/* Value props */}
        <section className="container-page grid gap-6 pb-16 md:grid-cols-3">
          {[
            {
              title: 'For vendors',
              body: 'Recover revenue from surplus food that would otherwise go unsold at closing time.',
              emoji: '🏪',
            },
            {
              title: 'For you',
              body: 'Discover affordable meals, bakeries and groceries from local businesses near you.',
              emoji: '🍽️',
            },
            {
              title: 'For Malaysia',
              body: 'Every reservation keeps good food out of the bin and supports the local community.',
              emoji: '🌍',
            },
          ].map((v) => (
            <div
              key={v.title}
              className="rounded-2xl bg-white p-6 shadow-card transition hover:shadow-card-hover"
            >
              <div className="text-3xl">{v.emoji}</div>
              <h3 className="mt-3 text-lg font-bold text-forest-950">{v.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-forest-700">{v.body}</p>
            </div>
          ))}
        </section>

        {/* How it works */}
        <section className="bg-forest-700 py-16 text-cream">
          <div className="container-page">
            <h2 className="text-center text-3xl font-extrabold">How BERKAT works</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-4">
              {[
                ['1', 'Browse', 'Find surplus food near you at up to 70% off.'],
                ['2', 'Reserve', 'Secure your box and get a pickup code.'],
                ['3', 'Collect', 'Pay by cash or DuitNow when you collect.'],
                ['4', 'Enjoy', 'Good food saved — waste avoided.'],
              ].map(([n, t, b]) => (
                <div key={n} className="rounded-2xl bg-forest-800 p-6">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-fresh-400 font-bold text-forest-950">
                    {n}
                  </div>
                  <h3 className="mt-3 font-bold">{t}</h3>
                  <p className="mt-1.5 text-sm text-cream/80">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
