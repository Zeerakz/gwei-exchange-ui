/**
 * Links in the status bar. Real Gwei URLs are an open item (APP-MAP-09-10, "Footer links ... are placeholders"):
 * set them with NEXT_PUBLIC_LINK_X, NEXT_PUBLIC_LINK_TELEGRAM, NEXT_PUBLIC_LINK_DISCORD and NEXT_PUBLIC_LINK_DOCS.
 * No link has a default: the status bar hides each icon until its variable is set, so live mode never points at a generic site.
 */
export const SOCIAL_LINKS = {
  x: process.env.NEXT_PUBLIC_LINK_X || "",
  telegram: process.env.NEXT_PUBLIC_LINK_TELEGRAM || "",
  discord: process.env.NEXT_PUBLIC_LINK_DISCORD || "",
  docs: process.env.NEXT_PUBLIC_LINK_DOCS || "",
} as const

/**
 * The legal pages under the login form. Set them with NEXT_PUBLIC_LINK_TERMS and NEXT_PUBLIC_LINK_PRIVACY.
 * No default, as above: the pages do not exist yet, and the login line shows only the links that are set.
 */
export const LEGAL_LINKS = {
  terms: process.env.NEXT_PUBLIC_LINK_TERMS || "",
  privacy: process.env.NEXT_PUBLIC_LINK_PRIVACY || "",
} as const
