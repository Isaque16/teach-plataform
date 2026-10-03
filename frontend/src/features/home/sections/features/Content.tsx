import scratchSvg from '~/assets/elements/scratch.svg'
import LinkArrow from '~/shared/components/LinkArrow.tsx'

export default function FeaturesContent() {
  return (
    <div className="w-full lg:w-2/5 flex flex-col justify-center">
      <h2 id="features-heading" className="font-title text-2xl md:text-6xl z-1">
        Amazing{' '}
        <span className="relative inline-block">
          <span className="absolute bottom-0 lg:-bottom-2 right-0 pointer-events-none -z-1">
            <img
              role="presentation"
              src={scratchSvg}
              alt=""
              aria-hidden="true"
              className="w-25 lg:w-75"
              width={100}
              height={100}
              loading="lazy"
            />
          </span>{' '}
          features
        </span>
      </h2>
      <p className="my-10 font-text text-lg lg:text-xl leading-[180%]">
        Access a complete catalog of teachers, compare subscription plans, schedule
        lessons, evaluate educators and receive feedback on your performance.
        Everything integrated on a single platform.
      </p>
      <LinkArrow link="/teachers" text="See all features in action" />
    </div>
  )
}
