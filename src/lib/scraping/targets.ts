// ─── Types ────────────────────────────────────────────────────────────────────

export interface RetailerTarget {
  id: string;
  name: string;
  baseUrl: string;
  searchUrl?: string;
  productUrlPattern?: string;
}

export interface MarketScrapingConfig {
  retailers: RetailerTarget[];
  productIdentifier: "ean" | "upc";
  priceSelector: string;
}

// ─── Market configs ───────────────────────────────────────────────────────────

const FR_TARGETS: MarketScrapingConfig = {
  retailers: [
    {
      id: "carrefour",
      name: "Carrefour",
      baseUrl: "https://www.carrefour.fr",
      searchUrl: "/search?q={query}",
      productUrlPattern: "/p/{ean}",
    },
    {
      id: "leclerc",
      name: "E.Leclerc",
      baseUrl: "https://www.e.leclerc",
      searchUrl: "/recherche?q={query}",
    },
    {
      id: "monoprix",
      name: "Monoprix",
      baseUrl: "https://www.monoprix.fr",
      searchUrl: "/recherche?q={query}",
    },
    {
      id: "auchan",
      name: "Auchan",
      baseUrl: "https://www.auchan.fr",
      searchUrl: "/recherche?q={query}",
    },
    {
      id: "intermarche",
      name: "Intermarché",
      baseUrl: "https://www.intermarche.com",
    },
    {
      id: "casino",
      name: "Casino",
      baseUrl: "https://www.casino.fr",
    },
    {
      id: "fnac",
      name: "Fnac",
      baseUrl: "https://www.fnac.com",
      searchUrl:
        "/SearchResult/ResultList.aspx?SCat=0&Search={query}",
    },
    {
      id: "cdiscount",
      name: "Cdiscount",
      baseUrl: "https://www.cdiscount.com",
      searchUrl: "/search/10/{query}.html",
    },
    {
      id: "boulanger",
      name: "Boulanger",
      baseUrl: "https://www.boulanger.com",
    },
    {
      id: "darty",
      name: "Darty",
      baseUrl: "https://www.darty.com",
    },
  ],
  productIdentifier: "ean", // EAN-13 in France
  priceSelector: 'data-price, .price, [itemprop="price"]',
};

const US_TARGETS: MarketScrapingConfig = {
  retailers: [
    {
      id: "walmart",
      name: "Walmart",
      baseUrl: "https://www.walmart.com",
      searchUrl: "/search?q={query}",
    },
    {
      id: "target",
      name: "Target",
      baseUrl: "https://www.target.com",
      searchUrl: "/s?searchTerm={query}",
    },
    {
      id: "amazon",
      name: "Amazon",
      baseUrl: "https://www.amazon.com",
      searchUrl: "/s?k={query}",
    },
    {
      id: "costco",
      name: "Costco",
      baseUrl: "https://www.costco.com",
      searchUrl: "/CatalogSearch?keyword={query}",
    },
    {
      id: "kroger",
      name: "Kroger",
      baseUrl: "https://www.kroger.com",
      searchUrl: "/search?query={query}",
    },
    {
      id: "homedepot",
      name: "Home Depot",
      baseUrl: "https://www.homedepot.com",
      searchUrl: "/s/{query}",
    },
    {
      id: "bestbuy",
      name: "Best Buy",
      baseUrl: "https://www.bestbuy.com",
      searchUrl: "/site/searchpage.jsp?st={query}",
    },
    {
      id: "macys",
      name: "Macy's",
      baseUrl: "https://www.macys.com",
      searchUrl: "/shop/search?keyword={query}",
    },
    {
      id: "cvs",
      name: "CVS",
      baseUrl: "https://www.cvs.com",
      searchUrl: "/search?searchTerm={query}",
    },
    {
      id: "walgreens",
      name: "Walgreens",
      baseUrl: "https://www.walgreens.com",
      searchUrl: "/search/results.jsp?Ntt={query}",
    },
  ],
  productIdentifier: "upc", // UPC-A in US (12 digits vs EAN 13)
  priceSelector:
    '[itemprop="price"], .price-characteristic, [data-automation="product-price"]',
};

const MARKET_CONFIGS: Record<string, MarketScrapingConfig> = {
  fr: FR_TARGETS,
  "en-US": US_TARGETS,
};

// ─── Accessor ─────────────────────────────────────────────────────────────────

export function getScrapingTargets(locale: string): MarketScrapingConfig {
  return MARKET_CONFIGS[locale] ?? FR_TARGETS;
}

export function getRetailerById(
  locale: string,
  retailerId: string
): RetailerTarget | undefined {
  const config = getScrapingTargets(locale);
  return config.retailers.find((r) => r.id === retailerId);
}

export function buildSearchUrl(
  retailer: RetailerTarget,
  query: string
): string | null {
  if (!retailer.searchUrl) return null;
  return (
    retailer.baseUrl +
    retailer.searchUrl.replace("{query}", encodeURIComponent(query))
  );
}
