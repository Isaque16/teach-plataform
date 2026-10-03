import Hero from '../features/home/sections/hero'
import About from '../features/home/sections/about'
import TestimonialsSlide from '../features/home/sections/testimonials-slide'
import Explore from '../features/home/sections/explore'
import Statics from '../features/home/sections/statics'
import TestimonialsCards from '../features/home/sections/testimonials-cards'
import Features from '../features/home/sections/features'
import JoinCta from '../features/home/sections/join-cta'
import RequestCta from '../features/home/sections/request-cta'

export default function HomePage() {
  return (
    <>
      <Hero />
      <main>
        <About />
        <TestimonialsSlide />
        <Explore />
        <Statics />
        <TestimonialsCards />
        <Features />
        <JoinCta />
        <RequestCta />
      </main>
    </>
  )
}
