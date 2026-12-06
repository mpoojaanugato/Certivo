import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth";
import { OrgProvider } from "@/lib/org";
import { StandardProvider } from "@/lib/standard";
import "./globals.css";

export const metadata = {
  title: "Certivo — ISO Management Systems",
  description: "ISO 37001 anti-bribery and ISO 9001 quality management",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <OrgProvider>
            <StandardProvider>{children}</StandardProvider>
          </OrgProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
