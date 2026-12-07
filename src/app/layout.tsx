import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { ClerkProviderThemed } from "@/components/clerk-provider-themed"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GridBackground } from "@/components/grid-background"
import { followingEnabled } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"
import { rootMetadata } from "@/lib/site"

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
})

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
})

export const metadata: Metadata = rootMetadata()

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background text-foreground transition-colors duration-300`}
            >
                <a href="#content" className="skip-link">
                    Skip to content
                </a>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                >
                    <ClerkProviderThemed>
                        <GridBackground />
                        <div className="relative flex min-h-screen flex-col">
                            <Navbar
                                followingLink={
                                    followingEnabled() ? { href: "/following", label: STRINGS.navLabel } : null
                                }
                            />
                            <main id="content" className="flex-1 pt-16 relative overflow-hidden">{children}</main>
                            <Footer />
                        </div>
                    </ClerkProviderThemed>
                </ThemeProvider>
            </body>
        </html>
    )
}
