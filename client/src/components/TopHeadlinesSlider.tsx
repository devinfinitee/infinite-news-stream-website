import { useEffect, useRef, useState } from "react";
import useEmblaCarousel, { EmblaOptionsType } from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useQuery } from "@tanstack/react-query";
import type { Article } from "@shared/schema";
import { Link } from "wouter";
import { gsap } from "gsap";

const OPTIONS: EmblaOptionsType = { loop: true, align: "start", duration: 20 };

export default function TopHeadlinesSlider() {
  const { data: articles = [] } = useQuery<Article[]>({ queryKey: ["/api/articles"] });
  const [emblaRef] = useEmblaCarousel(OPTIONS, [Autoplay({ delay: 4000, stopOnInteraction: false })]);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // simple fade-in when ready
    if (overlayRef.current && !ready && articles.length > 0) {
      setReady(true);
      gsap.fromTo(
        overlayRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }
      );
    }
  }, [articles, ready]);

  if (articles.length === 0) return null;

  return (
    <section className="relative h-[360px] md:h-[480px] overflow-hidden rounded-lg mx-4 sm:mx-6 lg:mx-8 mt-6">
      <div className="embla h-full" ref={emblaRef}>
        <div className="embla__container flex h-full">
          {articles.slice(0, 8).map((a) => (
            <div key={a.id} className="embla__slide flex-[0_0_100%] h-full relative">
              <Link href={`/article/${a.slug}`} className="block h-full">
                <img
                  src={a.imageUrl || "/api/placeholder/1200/600"}
                  alt={a.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/5" />
                <div ref={overlayRef} className="absolute bottom-6 left-6 right-6">
                  <h2 className="text-white text-2xl md:text-3xl font-bold drop-shadow-md line-clamp-2">
                    {a.title}
                  </h2>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
