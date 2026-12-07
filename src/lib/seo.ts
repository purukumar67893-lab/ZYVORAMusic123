export const SITE_URL = 'https://sonora-8547.ai.studio';

export interface RouteSeoOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: string;
  ogDescription?: string;
  robots?: string;
  schema?: Record<string, unknown> | null;
}

function setMetaAttr(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyClientSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogDescription,
  robots = 'index, follow',
  schema,
}: RouteSeoOptions) {
  if (typeof document === 'undefined') return;

  document.title = title;
  setMetaAttr('meta[name="description"]', 'name', 'description', description);
  setMetaAttr('meta[name="robots"]', 'name', 'robots', robots);
  setMetaAttr('meta[property="og:type"]', 'property', 'og:type', ogType);
  setMetaAttr('meta[property="og:site_name"]', 'property', 'og:site_name', 'Sonora');
  setMetaAttr('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaAttr(
    'meta[property="og:description"]',
    'property',
    'og:description',
    ogDescription || description
  );
  setMetaAttr('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaAttr(
    'meta[name="twitter:description"]',
    'name',
    'twitter:description',
    ogDescription || description
  );

  if (canonicalPath) {
    const normalized = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_URL}${normalized}`;
    let canonicalEl = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);
    setMetaAttr('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  }

  const existingSchema = document.getElementById('sonora-route-jsonld');
  if (schema) {
    const scriptEl =
      existingSchema instanceof HTMLScriptElement
        ? existingSchema
        : (() => {
            const s = document.createElement('script');
            s.type = 'application/ld+json';
            s.id = 'sonora-route-jsonld';
            document.head.appendChild(s);
            return s;
          })();
    scriptEl.textContent = JSON.stringify(schema);
  } else if (existingSchema) {
    existingSchema.remove();
  }
}
