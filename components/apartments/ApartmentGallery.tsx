// components/apartments/ApartmentGallery.tsx
'use client'

import { useState, useCallback, useRef } from 'react'
import { useTranslations } from 'next-intl'
import Image from 'next/image'
import Lightbox from 'yet-another-react-lightbox'
import 'yet-another-react-lightbox/styles.css'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import Slideshow from 'yet-another-react-lightbox/plugins/slideshow'
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails'
import 'yet-another-react-lightbox/plugins/thumbnails.css'
import { Images } from 'lucide-react'

interface Props {
  images: string[]
  name: string
}

// From tablet width up: a mosaic of one large photo (2 x 2) and up to four smaller ones
// in a 4-column grid; with fewer photos the smaller tiles grow to fill the space.
// On phones the same photos are a swipeable strip, so the first photo is loaded only once.
function mosaicClass(index: number, count: number): string {
  if (index >= 5) return 'md:hidden'
  if (index === 0) {
    if (count === 1) return 'md:col-span-4 md:row-span-2'
    if (count === 2) return 'md:col-span-3 md:row-span-2'
    return 'md:col-span-2 md:row-span-2'
  }
  if (count === 2) return 'md:col-span-1 md:row-span-2'
  if (count === 3) return 'md:col-span-2 md:row-span-1'
  if (count === 4 && index === 1) return 'md:col-span-2 md:row-span-1'
  return 'md:col-span-1 md:row-span-1'
}

export function ApartmentGallery({ images, name }: Props) {
  const t = useTranslations('gallery')
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [current, setCurrent] = useState(0)
  const strip = useRef<HTMLDivElement>(null)

  const openAt = useCallback((i: number) => {
    setIndex(i)
    setOpen(true)
  }, [])

  // Which photo is in view in the phone strip, for the "3 / 9" counter.
  const onStripScroll = useCallback(() => {
    const el = strip.current
    // scrollLeft is negative on right-to-left pages
    if (el && el.clientWidth > 0) setCurrent(Math.round(Math.abs(el.scrollLeft) / el.clientWidth))
  }, [])

  if (!images || images.length === 0) {
    return (
      <div className="w-full h-64 bg-champagne flex items-center justify-center mt-20 md:mt-24">
        <span className="text-taupe text-sm font-sans">{t('none')}</span>
      </div>
    )
  }

  // Full-screen photos go through Next.js image optimisation (about 1920 px wide)
  // instead of the 2-4 MB camera originals.
  const slides = images.map((src) => ({
    src: src.startsWith('/') ? `/_next/image?url=${encodeURIComponent(src)}&w=1920&q=80` : src,
  }))

  const total = images.length
  const shown = Math.min(total, 5)

  return (
    <>
      <div className="relative mt-20 md:mt-28 md:mx-auto md:w-full md:max-w-[var(--max-width-content)] md:px-8 lg:px-12">
        <div
          ref={strip}
          onScroll={onStripScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none md:grid md:grid-cols-4 md:grid-rows-2 md:gap-2 md:h-[460px] lg:h-[560px] md:overflow-hidden"
          aria-label={t('photos', { name })}
        >
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              onClick={() => openAt(i)}
              className={`relative shrink-0 w-full aspect-[4/3] snap-center overflow-hidden group md:w-auto md:aspect-auto ${mosaicClass(i, shown)}`}
              aria-label={t('open', { n: i + 1, total })}
            >
              <Image
                src={img}
                alt={i === 0 ? t('mainAlt', { name }) : t('photoAlt', { name, n: i + 1 })}
                fill
                priority={i === 0}
                className="object-cover transition-transform duration-700 ease-out md:group-hover:scale-105"
                sizes={i === 0 ? '(max-width: 767px) 100vw, 640px' : '(max-width: 767px) 100vw, 320px'}
              />
              <span className="absolute inset-0 bg-black/0 md:group-hover:bg-black/10 transition-colors duration-300" />
            </button>
          ))}
        </div>

        {/* Phones: position in the strip */}
        <span className="md:hidden absolute bottom-3 end-3 bg-charcoal/80 text-white text-xs font-sans px-2.5 py-1" aria-hidden="true">
          {current + 1} / {total}
        </span>

        {/* Tablets and desktops: open the full gallery */}
        <button
          type="button"
          onClick={() => openAt(0)}
          className="hidden md:flex absolute bottom-4 end-12 lg:end-16 items-center gap-2 bg-ivory/90 backdrop-blur-sm px-4 py-2.5 text-charcoal text-xs font-sans tracking-widest uppercase shadow-luxury hover:bg-ivory transition-colors duration-300"
        >
          <Images size={14} strokeWidth={1.5} aria-hidden="true" />
          {total > 1 ? t('showAll', { count: total }) : t('viewPhoto')}
        </button>
      </div>

      {/* Lightbox */}
      <Lightbox
        open={open}
        close={() => setOpen(false)}
        index={index}
        slides={slides}
        plugins={[Zoom, Slideshow, Thumbnails]}
        styles={{
          container: { backgroundColor: 'rgba(0,0,0,0.95)' },
        }}
        carousel={{ finite: false }}
        zoom={{ maxZoomPixelRatio: 3 }}
        thumbnails={{ position: 'bottom', width: 80, height: 60, border: 1, borderRadius: 0, padding: 2, gap: 4 }}
      />
    </>
  )
}
