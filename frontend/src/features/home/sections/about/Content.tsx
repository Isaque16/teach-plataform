import scratch from '~/assets/elements/scratch.svg'
import check from '~/assets/icons/check.svg'
import LinkArrow from '~/shared/components/LinkArrow.tsx'

export default function AboutContent() {
  return (
    <div className="w-full lg:w-2/5 flex flex-col justify-center items-start">
      <h2 id="about-heading" className="font-title text-2xl lg:text-6xl z-1">
        The perfect{' '}
        <span className="relative inline-block">
          <span className="absolute bottom-0 lg:-bottom-3 right-0 pointer-events-none -z-1">
            <img
              role="presentation"
              src={scratch}
              alt=""
              aria-hidden="true"
              width={270}
              height={80}
              className="w-37.5 lg:w-67.5"
              loading="lazy"
            />
          </span>{' '}
          platform
        </span>{' '}
        for global learning
      </h2>
      <p className="block lg:hidden mt-5 font-text text-lg">
        Connect with specialized teachers from anywhere. Schedule lessons according
        to your availability and learn at your own pace.
      </p>
      <ul className="my-10 flex flex-col gap-5 text-lg">
        <li className="flex items-baseline gap-3">
          <img
            role="presentation"
            src={check}
            alt=""
            aria-hidden="true"
            width={15}
            height={15}
          />{' '}
          Verified and qualified teachers from around the world
        </li>
        <li className="flex items-baseline gap-3">
          <img
            role="presentation"
            src={check}
            alt=""
            aria-hidden="true"
            width={15}
            height={15}
          />{' '}
          Schedule lessons according to your availability
        </li>
        <li className="flex items-baseline gap-3">
          <img
            role="presentation"
            src={check}
            alt=""
            aria-hidden="true"
            width={15}
            height={15}
          />{' '}
          Transparent and reliable rating system
        </li>
      </ul>
      <LinkArrow link="/teachers" text="Find a teacher now" />
    </div>
  )
}
