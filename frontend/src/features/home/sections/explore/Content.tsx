import planeIcon from '~/assets/icons/plane.svg'
import LinkArrow from '~/shared/components/LinkArrow.tsx'

export default function ExploreContent() {
  return (
    <div className="w-full lg:w-1/2 flex flex-col justify-center">
      <h2 id="explore-heading" className="font-title text-2xl md:text-6xl">
        Find{' '}
        <span className="relative inline-block">
          teachers
          <span className="absolute -top-5 right-4 md:-top-15 pointer-events-none">
            <img
              role="presentation"
              src={planeIcon}
              alt=""
              aria-hidden="true"
              width={64}
              height={64}
              className="w-[24px] h-[24px] md:w-[64px] md:h-[64px]"
            />
          </span>
        </span>{' '}
        from all over the world
      </h2>
      <p className="font-text text-lg md:text-xl my-10 leading-[160%]">
        Browse specialized teachers in various subjects. Compare experiences,
        read reviews from other students and choose the perfect educator for
        your needs.
      </p>
      <LinkArrow
        link="/teachers"
        text="Start exploring teachers"
      />
    </div>
  )
}
