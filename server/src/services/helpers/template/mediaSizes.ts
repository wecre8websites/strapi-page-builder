export type MediaSize = { url: string, width: number };
/** Original address -> the versions of that image, smallest first; the last one is the original. */
export type MediaSizes = Record<string, MediaSize[]>;
type MediaFile = { url: string, width?: number | null, formats?: Record<string, { url?: string, width?: number } | null> | null };

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object";

/** Every string in a template that could be a file's address. The plugin does not know the site's fields, so the media library decides which ones are. */
export const collectUrls = (node: unknown, urls = new Set<string>()): Set<string> => {
  if (typeof node === "string") {
    if (node.length < 2048 && /^(https?:\/)?\/\S+$/.test(node)) urls.add(node);
  } else if (isObject(node)) {
    for (const value of Object.values(node)) collectUrls(value, urls);
  }
  return urls;
};

export const sizesOf = (file: MediaFile): MediaSize[] | null => {
  if (!file.width) return null;
  const sizes = Object.values(file.formats || {})
    .filter((format): format is MediaSize => !!format?.url && !!format.width && format.url !== file.url)
    .map(({ url, width }) => ({ url, width }))
    .sort((a, b) => a.width - b.width);
  return [...sizes, { url: file.url, width: file.width }];
};

/** `sizes` is worked out on every read and never stored. */
export const withoutSizes = (json: unknown): unknown => {
  if (!isObject(json) || Array.isArray(json) || !("sizes" in json)) return json;
  const { sizes, ...template } = json;
  return template;
};

/** Adds `json.sizes` to each template. One lookup for all of them. */
export const addSizes = async <T extends { json?: unknown }>(templates: T[], findFiles: (urls: string[]) => Promise<MediaFile[]>): Promise<T[]> => {
  const urlsByTemplate = templates.map((template) => collectUrls(withoutSizes(template?.json)));
  const all = [...new Set(urlsByTemplate.flatMap((urls) => [...urls]))];
  if (!all.length) return templates;
  const found = new Map<string, MediaSize[]>();
  // SQLite accepts 999 values in one query
  for (let i = 0; i < all.length; i += 500) {
    for (const file of await findFiles(all.slice(i, i + 500))) {
      const sizes = sizesOf(file);
      if (sizes) found.set(file.url, sizes);
    }
  }
  return templates.map((template, index) => {
    const sizes: MediaSizes = {};
    for (const url of urlsByTemplate[index]) if (found.has(url)) sizes[url] = found.get(url);
    return Object.keys(sizes).length ? { ...template, json: { ...(template.json as object), sizes } } : template;
  });
};
