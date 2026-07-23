import { useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import './Loader.css'

const TITLE = 'COSMOS'
const STAR_COUNT = 130

const STAR_MIN_OPACITY = 0.3
const STAR_MAX_OPACITY = 1

function createStars() {
  return Array.from({ length: STAR_COUNT }, (_, id) => ({
    id,
    left: Math.random() * 100,
    top: Math.random() * 100,
    size: 1 + Math.random() * 2,
    duration: 2 + Math.random() * 2,
    delay: Math.random() * 3,
  }))
}

export function Loader({ onFinish }) {
  const [stars] = useState(createStars)
  const loaderRef = useRef(null)
  const contentRef = useRef(null)
  const letterRefs = useRef([])
  const starRefs = useRef([])
  const fillRef = useRef(null)
  const counterRef = useRef(null)

  useLayoutEffect(() => {
    document.body.style.overflow = 'hidden'

    const ctx = gsap.context(() => {
      starRefs.current.forEach((el, index) => {
        if (!el) return
        const star = stars[index]
        gsap.to(el, {
          opacity: STAR_MAX_OPACITY,
          duration: star.duration,
          delay: star.delay,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      })

      const progress = { value: 0 }
      const tl = gsap.timeline()

      tl.fromTo(
        letterRefs.current,
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' }
      ).to(progress, {
        value: 100,
        duration: 2,
        ease: 'power1.inOut',
        onUpdate: () => {
          const rounded = Math.round(progress.value)
          if (fillRef.current) fillRef.current.style.width = `${progress.value}%`
          if (counterRef.current) counterRef.current.textContent = String(rounded)
        },
        onComplete: () => {
          gsap.to(loaderRef.current, { opacity: 0, duration: 0.8, ease: 'power2.inOut' })
          gsap.to(contentRef.current, {
            scale: 1.1,
            duration: 0.8,
            ease: 'power2.inOut',
            onComplete: () => onFinish?.(),
          })
        },
      })
    }, loaderRef)

    return () => {
      document.body.style.overflow = ''
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="loader" ref={loaderRef}>
      <div className="loader-stars">
        {stars.map((star, index) => (
          <span
            key={star.id}
            ref={(el) => (starRefs.current[index] = el)}
            className="loader-star"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              opacity: STAR_MIN_OPACITY,
              boxShadow: `0 0 ${star.size * 2}px rgba(255, 255, 255, 0.8)`,
            }}
          />
        ))}
      </div>

      <div className="loader-content" ref={contentRef}>
        <h1 className="loader-title">
          {TITLE.split('').map((letter, index) => (
            <span
              key={`${letter}-${index}`}
              ref={(el) => (letterRefs.current[index] = el)}
              className="loader-letter"
            >
              {letter}
            </span>
          ))}
        </h1>

        <div className="loader-progress">
          <div className="loader-progress-track">
            <div className="loader-progress-fill" ref={fillRef} />
          </div>
          <span className="loader-counter" ref={counterRef}>
            0
          </span>
        </div>
      </div>
    </div>
  )
}
