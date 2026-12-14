/**
 * The notebook's configuration. To use another notebook or AppView, change these
 * values and publish again.
 */

/** Mapping from a hashtag (without `#`, case-insensitive) to the name shown. */
export interface NombreTag {
  tag: string;
  nombre: string;
}

export interface Config {
  /** DID of the notebook's account. */
  did: string;
  /** The notebook's PDS (records: posts, likes, threadgates). */
  pdsUrl: string;
  /** AppView for threads, profiles, counters and images. */
  appviewUrl: string;
  /** Interface language; without a dictionary of its own, `gl` is used. */
  lang: string;
  /** Single strings that override the dictionary's. */
  strings?: Record<string, string | Record<string, string>>;
  /** List of name tags; the first one that matches gives the name of the drawing or the reply. */
  nombres: NombreTag[];
}

export const APPVIEW_BLUESKY = "https://public.api.bsky.app";
export const APPVIEW_BLACKSKY = "https://api.blacksky.community";

/**
 * Test account (usoritual.com on Eurosky). Not the final one: change
 * `did` and `pdsUrl` when the notebook's account exists.
 */
export const config: Config = {
  did: "did:plc:t3q3ylsnsser3o74xz42sdqk",
  pdsUrl: "https://eurosky.social",
  appviewUrl: APPVIEW_BLUESKY,
  lang: "gl",
  nombres: [
    { tag: "naia", nombre: "Naia" },
    { tag: "leon", nombre: "León" },
  ],
};
