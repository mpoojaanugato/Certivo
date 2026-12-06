import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth";
import { OrgProvider } from "@/lib/org";
import "./globals.css";

export const metadata = {
  title: "Certivo — ISO 37001:2025 ABMS",
  description: "Anti-bribery management system",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <OrgProvider>{children}</OrgProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
