import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/playwrite-vn/index.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  metadataBase: new URL("https://untaught-pied.vercel.app"),
  title: { default: "Untaught", template: "%s | Untaught" },
  description: "Shows parents whether tutoring worked, by comparing the skills a class has been taught with the ones it hasn't reached yet.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const theme = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Nav />
        <main id="main">{children}</main>
        <footer className="foot">
          <p>Live classes are stored for up to 60 days, or until the teacher deletes them. Uploaded score files stay in your browser.</p>
          <a href="https://github.com/demonjd2026-afk/untaught">Source code</a>
        </footer>
      </body>
    </html>
  );
}
