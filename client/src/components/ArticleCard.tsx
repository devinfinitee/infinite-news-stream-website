import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Article } from "@shared/schema";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface ArticleCardProps {
  article: Article;
  className?: string;
}

export default function ArticleCard({ article, className = "" }: ArticleCardProps) {
  const imageUrl = article.imageUrl || "/api/placeholder/800/450";
  const cardRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [navigating, setNavigating] = useState(false);
  const [, setLocation] = useLocation();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    // Reveal animation when the card enters viewport
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          ease: "power2.out",
          scrollTrigger: {
            trigger: cardRef.current,
            start: "top 85%",
            toggleActions: "play none none none",
            once: true,
          },
        }
      );
    }
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = ((y / rect.height) - 0.5) * -4; // tilt up/down
    const ry = ((x / rect.width) - 0.5) * 4;   // tilt left/right
    gsap.to(el, { rotateX: rx, rotateY: ry, transformPerspective: 600, transformOrigin: "center", duration: 0.2 });
    if (imgRef.current) gsap.to(imgRef.current, { scale: 1.06, duration: 0.2 });
  };

  const handleLeave = () => {
    const el = cardRef.current;
    gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.3, ease: "power2.out" });
    if (imgRef.current) gsap.to(imgRef.current, { scale: 1, duration: 0.3, ease: "power2.out" });
  };

  return (
    <Card
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`overflow-hidden hover-elevate will-change-transform ${className}`}
    >
      <Link
        href={`/article/${article.slug}`}
        data-testid={`link-article-${article.id}`}
        onClick={(e) => {
          e.preventDefault();
          if (overlayRef.current && cardRef.current) {
            setNavigating(true);
            gsap.to(overlayRef.current, { opacity: 1, duration: 0.2, ease: "power2.out" });
            gsap.to(cardRef.current, { scale: 0.98, duration: 0.2, ease: "power2.out" });
          }
          // Small delay so the animation is visible before route change
          setTimeout(() => setLocation(`/article/${article.slug}`), 220);
        }}
        className="relative block"
        aria-busy={navigating}
      >
        {/* Click overlay */}
        <div
          ref={overlayRef}
          className="pointer-events-none absolute inset-0 bg-black/30 backdrop-blur-[1px] opacity-0"
        />
        {/* Article Image */}
        <div className="aspect-video w-full overflow-hidden">
          <img
            ref={imgRef}
            src={imageUrl}
            alt={article.title}
            className="w-full h-full object-cover"
            loading="lazy"
            data-testid={`img-article-${article.id}`}
          />
        </div>
        
        {/* Article Content */}
        <div className="p-4 sm:px-6 sm:py-5">
          <h3 className="text-lg font-semibold text-card-foreground mb-3 line-clamp-2 leading-tight">
            {article.title}
          </h3>
          
          <Button 
            variant="outline" 
            size="sm"
            className="text-sm"
            data-testid={`button-read-more-${article.id}`}
          >
            READ MORE
          </Button>
        </div>
      </Link>
    </Card>
  );
}