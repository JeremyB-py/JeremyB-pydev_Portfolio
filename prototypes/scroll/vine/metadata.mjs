const origin = "https://jeremyb.dev";
const image = origin + "/og-vine.png?v=2";
const alt =
  "Jeremy Brown, full-stack engineer. A seafoam ferrofluid passionflower surrounds a two-tone green star with curved spikes.";
export const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export function metadata(slug, title, summary) {
  const url = slug ? origin + "/projects/" + slug + "/" : origin + "/";
  const heading = slug
    ? escape(title) + " · Jeremy Brown"
    : "Jeremy Brown · Full-stack engineer";
  const description = escape(
    summary ??
      "Explore six software projects through the problems I solved building them, from a real estate platform to an Android game.",
  );
  return `<title>${heading}</title>
<link rel="canonical" href="${url}">
<link rel="icon" type="image/svg+xml" href="${slug ? "../../" : ""}favicon.svg?v=2">
<meta name="description" content="${description}">
<meta property="og:type" content="${slug ? "article" : "website"}">
<meta property="og:site_name" content="Jeremy Brown">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${heading}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${heading}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">`;
}
