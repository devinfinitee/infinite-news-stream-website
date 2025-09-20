import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertArticleSchema, updateArticleSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Article routes

  const NEWS_API_KEY = process.env.NEWSAPI_KEY;
  const NEWSDATA_API_KEY = process.env.NEWSDATA_API_KEY;
  const useNewsApi = Boolean(NEWS_API_KEY);

  type NewsApiArticle = {
    source: { id: string | null; name: string };
    author: string | null;
    title: string;
    description: string | null;
    url: string;
    urlToImage: string | null;
    publishedAt: string;
    content: string | null;
  };

  type NewsdataArticle = {
    title: string;
    description?: string | null;
    content?: string | null;
    link: string; // source URL
    pubDate?: string | null;
    image_url?: string | null;
    creator?: string[] | null;
    source_id?: string | null;
    category?: string[] | null;
  };

  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80);

  // Cache latest fetched articles to resolve /api/articles/:slug
  const slugCache = new Map<string, any>();

  async function fetchJson(url: string): Promise<any> {
    const res = await fetch(url, {
      headers: { "X-Api-Key": NEWS_API_KEY as string },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }
  function uniqBy<T>(arr: T[], key: (x: T) => string): T[] {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of arr) {
      const k = key(item);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    return out;
  }

  async function fetchBusinessFromNewsApi(categoryLabel: string) {
    if (!useNewsApi) return [] as any[];
    const url = new URL("https://newsapi.org/v2/top-headlines");
    url.searchParams.set("country", "us");
    url.searchParams.set("category", "business");
    url.searchParams.set("pageSize", "50");
    const data = await fetchJson(url.toString());
    return (data.articles || [])
      .map((a: NewsApiArticle) => mapNewsToArticle(a, categoryLabel))
      .filter((art: any) => Boolean(art.imageUrl));
  }

  async function fetchJsonNewsdata(url: string): Promise<any> {
    const res = await fetch(url);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${res.status}: ${text}`);
    }
    return res.json();
  }

  function clean(text: string | null | undefined): string {
    if (!text) return "";
    let t = text;
    // Remove NewsAPI trailing markers like "[+123 chars]"
    t = t.replace(/\s*\[\+\d+\s*chars\]\s*$/gi, "");
    // Remove standalone ISO 8601 timestamps (often leaked into content)
    t = t.replace(/(^|\n)\s*\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\s*(?=\n|$)/g, "\n");
    // Remove image credit lines like "(Image credit: ... )" or "Image credit: ..."
    t = t.replace(/(^|\n)\s*\(?\s*image\s*credit[^\n]*\)?\s*(?=\n|$)/gi, "\n");
    // Collapse multiple blank lines
    t = t.replace(/\n{3,}/g, "\n\n");
    return t.trim();
  }

  function mapNewsToArticle(a: NewsApiArticle, categoryOverride?: string) {
    const now = new Date();
    const published = a.publishedAt ? new Date(a.publishedAt) : now;
    const title = a.title || "Untitled";
    const slug = slugify(title);
    const id = Buffer.from(a.url).toString("base64").slice(0, 12);
    const category = categoryOverride || "General";
    const contentClean = clean(a.content);
    const descriptionClean = clean(a.description);
    // Prefer combined description + content when both exist and are distinct
    const combined = [descriptionClean, contentClean]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i) // de-duplicate if equal
      .join("\n\n");
    const content = combined || descriptionClean || "";
    const excerpt = descriptionClean || content.slice(0, 160);
    // Use original thumbnail only; items without images will be filtered out upstream
    const imageUrl = a.urlToImage || "";

    const article = {
      id,
      title,
      content,
      excerpt,
      category,
      author: a.author || a.source?.name || "Unknown",
      publishedAt: published,
      imageUrl,
      sourceUrl: a.url,
      slug,
      createdAt: now,
      updatedAt: now,
    };
    slugCache.set(slug, article);
    return article;
  }

  // GET /api/articles - Get all articles
  app.get("/api/articles", async (req, res) => {
    try {
      if (useNewsApi) {
        const url = new URL("https://newsapi.org/v2/top-headlines");
        url.searchParams.set("country", "us");
        url.searchParams.set("pageSize", "30");
        const data = await fetchJson(url.toString());
        const articles = (data.articles || [])
          .map((a: NewsApiArticle) => mapNewsToArticle(a))
          .filter((art: any) => Boolean(art.imageUrl));
        res.json(articles);
      } else {
        const articles = await storage.getAllArticles();
        res.json(articles);
      }
    } catch (error) {
      console.error("Error fetching articles:", error);
      res.status(500).json({ error: "Failed to fetch articles" });
    }
  });

  // GET /api/articles/search?q=query - Search articles
  app.get("/api/articles/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: "Query parameter 'q' is required" });
      }
      if (useNewsApi) {
        const url = new URL("https://newsapi.org/v2/everything");
        url.searchParams.set("q", query);
        url.searchParams.set("language", "en");
        url.searchParams.set("sortBy", "publishedAt");
        url.searchParams.set("pageSize", "20");
        const data = await fetchJson(url.toString());
        const articles = (data.articles || [])
          .map((a: NewsApiArticle) => mapNewsToArticle(a))
          .filter((art: any) => Boolean(art.imageUrl));
        res.json(articles);
      } else {
        const articles = await storage.searchArticles(query);
        res.json(articles);
      }
    } catch (error) {
      console.error("Error searching articles:", error);
      res.status(500).json({ error: "Failed to search articles" });
    }
  });

  // GET /api/articles/category/:category - Get articles by category
  app.get("/api/articles/category/:category", async (req, res) => {
    try {
      const { category } = req.params;
      if (!category) {
        return res.status(400).json({ error: "Category parameter is required" });
      }
      if (category.toLowerCase() === "business" && (NEWSDATA_API_KEY || useNewsApi)) {
        // Fetch BUSINESS from both sources in parallel, merge, and de-duplicate
        const promises: Promise<any[]>[] = [];
        if (NEWSDATA_API_KEY) {
          const ndUrl = new URL("https://newsdata.io/api/1/latest");
          ndUrl.searchParams.set("apikey", NEWSDATA_API_KEY);
          ndUrl.searchParams.set("q", "business");
          ndUrl.searchParams.set("language", "en");
          // Using latest endpoint; omit country and pagination to widen coverage globally in English
          promises.push(
            fetchJsonNewsdata(ndUrl.toString()).then((data) => {
              const results: NewsdataArticle[] = Array.isArray(data?.results) ? data.results : [];
              return results
                .map((a) => mapNewsdataToArticle(a, category))
                .filter((art: any) => Boolean(art.imageUrl));
            })
          );
        }
        // NewsAPI business category
        promises.push(fetchBusinessFromNewsApi(category));

        const lists = await Promise.all(promises);
        let merged = lists.flat();
        // Deduplicate by sourceUrl if present, otherwise by title
        merged = uniqBy(merged, (a: any) => (a.sourceUrl ? String(a.sourceUrl) : String(a.title)));
        if (merged.length === 0 && useNewsApi) {
          // Fallback: try NewsAPI everything for business-related terms
          const ev = new URL("https://newsapi.org/v2/everything");
          ev.searchParams.set("q", "business");
          ev.searchParams.set("language", "en");
          ev.searchParams.set("sortBy", "publishedAt");
          ev.searchParams.set("pageSize", "50");
          const dataEv = await fetchJson(ev.toString());
          merged = (dataEv.articles || [])
            .map((a: NewsApiArticle) => mapNewsToArticle(a, category))
            .filter((art: any) => Boolean(art.imageUrl));
        }
        return res.json(merged);
      } else if (useNewsApi) {
        // Map app categories to NewsAPI categories
        const cat = category.toLowerCase();
        let newsCategory: string | undefined;
        let query: string | undefined;
        if (cat === "sports") newsCategory = "sports";
        else if (cat === "tech" || cat === "technology") newsCategory = "technology";
        else if (cat === "entertainment") newsCategory = "entertainment";
        else if (cat === "business") newsCategory = "business";
        else {
          newsCategory = "general";
        }

        const url = new URL("https://newsapi.org/v2/top-headlines");
        url.searchParams.set("country", "us");
        if (newsCategory) url.searchParams.set("category", newsCategory);
        if (query) url.searchParams.set("q", query);
        url.searchParams.set("pageSize", "20");
        const data = await fetchJson(url.toString());
        const articles = (data.articles || [])
          .map((a: NewsApiArticle) => mapNewsToArticle(a, category))
          .filter((art: any) => Boolean(art.imageUrl));
        res.json(articles);
      } else {
        const articles = await storage.getArticlesByCategory(category);
        res.json(articles);
      }
    } catch (error) {
      console.error("Error fetching articles by category:", error);
      res.status(500).json({ error: "Failed to fetch articles by category" });
    }
  });

  // GET /api/articles/:slug - Get single article by slug
  app.get("/api/articles/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      if (!slug) {
        return res.status(400).json({ error: "Slug parameter is required" });
      }
      if (useNewsApi) {
        const cached = slugCache.get(slug);
        if (!cached) {
          return res.status(404).json({ error: "Article not found" });
        }
        res.json(cached);
      } else {
        const article = await storage.getArticleBySlug(slug);
        if (!article) {
          return res.status(404).json({ error: "Article not found" });
        }
        res.json(article);
      }
    } catch (error) {
      console.error("Error fetching article:", error);
      res.status(500).json({ error: "Failed to fetch article" });
    }
  });

  // POST /api/articles - Create new article
  app.post("/api/articles", async (req, res) => {
    try {
      const validatedData = insertArticleSchema.parse(req.body);
      const article = await storage.createArticle(validatedData);
      res.status(201).json(article);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error creating article:", error);
      res.status(500).json({ error: "Failed to create article" });
    }
  });

  // PUT /api/articles/:id - Update article
  app.put("/api/articles/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) {
        return res.status(400).json({ error: "Article ID is required" });
      }
      
      const validatedData = updateArticleSchema.parse(req.body);
      const article = await storage.updateArticle(id, validatedData);
      
      if (!article) {
        return res.status(404).json({ error: "Article not found" });
      }
      
      res.json(article);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error updating article:", error);
      res.status(500).json({ error: "Failed to update article" });
    }
  });

  // DELETE /api/articles/:id - Delete article
  app.delete("/api/articles/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) {
        return res.status(400).json({ error: "Article ID is required" });
      }
      
      const deleted = await storage.deleteArticle(id);
      if (!deleted) {
        return res.status(404).json({ error: "Article not found" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting article:", error);
      res.status(500).json({ error: "Failed to delete article" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
