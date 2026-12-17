import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MedRAG - Medical GenAI Assistant",
  description: "Retrieval-augmented medical Q&A powered by Groq LLMs",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
