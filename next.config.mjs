/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // Pictures are plain <img>; without this /_next/image stays open for anybody to spend.
  images: { unoptimized: true },
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // The cup used to live at these addresses, and team invitations carry them. Browsers still
  // remember that the first one led to the second, so the cup must not move back to either.
  redirects: async () =>
    ["/champions-league", "/root-cup"].map((source) => ({ source, destination: "/champions", permanent: false })),
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Another site cannot show ours in a frame and have a member click through it.
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        {
          key: "Content-Security-Policy",
          value: "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'",
        },
      ],
    },
    // Google may read the data a page draws itself from, but does not list it as a page.
    { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    // Pictures and sounds are asked for once a week, not on every page. A file replaced under
    // the same name takes that long to reach everybody; give it a new name to show it at once.
    ...["/images/:file*", "/audio/:file*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    })),
  ],
};

export default nextConfig;
