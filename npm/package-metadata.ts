/** Public addresses shared by published packages across npm, crates.io, and pub.dev. */
export const REPOSITORY_URL = "https://github.com/kjmin-dev/xds";
export const DOCS_SITE = "https://xds.studiocyf.app";
export const PREVIEW_SITE = "https://preview.xds.studiocyf.app/design";
export const SOCIAL_IMAGE = `${DOCS_SITE}/og-image.png`;

/** What every npm package of xds says about where it comes from. */
export const PACKAGE_METADATA = {
  license: "MIT",
  bugs: `${REPOSITORY_URL}/issues`,
  repository: { type: "git", url: `git+${REPOSITORY_URL}.git` },
};
