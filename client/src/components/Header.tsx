import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Search, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Category } from "@shared/news-schema";

const categories: Category[] = ["Business", "Sports", "Tech", "Entertainment"];

export default function Header() {
  const [location] = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Hide on scroll down, reveal on scroll up
    if (headerRef.current) {
      let lastY = window.scrollY;
      const show = () => gsap.to(headerRef.current, { y: 0, duration: 0.25, ease: "power2.out" });
      const hide = () => gsap.to(headerRef.current, { y: -80, duration: 0.25, ease: "power2.out" });

      ScrollTrigger.create({
        start: 0,
        end: () => document.body.scrollHeight,
        onUpdate: () => {
          const y = window.scrollY;
          if (y < 10 || y < lastY) {
            show();
          } else {
            hide();
          }
          lastY = y;
        },
      });
    }

    // Subtle entrance for nav items on first paint
    if (navRef.current) {
      gsap.fromTo(
        navRef.current.children,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, stagger: 0.06, ease: "power2.out" }
      );
    }
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      // Navigate to search results page
      window.location.href = `/search?q=${encodeURIComponent(searchQuery.trim())}`;
    }
  };

  return (
    <header ref={headerRef} className="bg-background border-b border-border sticky top-0 z-50 will-change-transform">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex-shrink-0" data-testid="link-home">
            <h1 className="text-xl font-bold text-foreground">INFINITE NEWS</h1>
          </Link>

          {/* Desktop Navigation */}
          <nav ref={navRef} className="hidden md:flex items-center space-x-8">
            <Link
              href="/"
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location === `/`
                  ? "text-primary"
                  : "text-muted-foreground"
              }`}
              data-testid="link-nav-home"
            >
              Home
            </Link>
            {categories.map((category) => (
              <Link
                key={category}
                href={`/category/${category.toLowerCase()}`}
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === `/category/${category.toLowerCase()}`
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
                data-testid={`link-category-${category.toLowerCase()}`}
              >
                {category}
              </Link>
            ))}
          </nav>

          {/* Search Bar */}
          <div className="hidden md:flex items-center">
            <form onSubmit={handleSearch} className="flex items-center flex-nowrap" data-testid="form-search-desktop">
              <Input
                type="search"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 rounded-r-none"
                data-testid="input-search"
              />
              <Button
                type="submit"
                variant="default"
                size="icon"
                className="rounded-l-none"
                data-testid="button-search"
              >
                <Search className="h-4 w-4" />
              </Button>
            </form>
          </div>

          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            data-testid="button-mobile-menu"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden py-4 space-y-4">
            <form onSubmit={handleSearch} className="flex items-center flex-nowrap" data-testid="form-search-mobile">
              <Input
                type="search"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-r-none"
                data-testid="input-search-mobile"
              />
              <Button
                type="submit"
                variant="default"
                size="icon"
                className="rounded-l-none"
                data-testid="button-search-mobile"
              >
                <Search className="h-4 w-4" />
              </Button>
            </form>
            <nav className="space-y-2">
              <Link
                href="/"
                className={`block py-2 text-sm font-medium transition-colors hover:text-primary ${
                  location === `/` ? "text-primary" : "text-muted-foreground"
                }`}
                onClick={() => setIsMenuOpen(false)}
                data-testid="link-category-mobile-home"
              >
                Home
              </Link>
              {categories.map((category) => (
                <Link
                  key={category}
                  href={`/category/${category.toLowerCase()}`}
                  className={`block py-2 text-sm font-medium transition-colors hover:text-primary ${
                    location === `/category/${category.toLowerCase()}`
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                  data-testid={`link-category-mobile-${category.toLowerCase()}`}
                >
                  {category}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}