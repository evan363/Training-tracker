export { auth as proxy } from "@/auth";

export const config = {
  // Everything except auth endpoints, the sign-in page, static assets, and PWA files.
  matcher: [
    "/((?!api/auth|signin|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js).*)",
  ],
};
