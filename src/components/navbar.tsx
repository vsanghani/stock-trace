"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X, ChevronDown, FlaskConical, User } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth, UserButton } from "@clerk/nextjs"
import { MarketClock } from "@/components/market-clock"
import { ThemeToggle } from "@/components/theme-toggle"
import { SITE_NAME } from "@/lib/site"

const EXPERIMENTS = [
    { href: "/senlogic", label: "senLogic", description: "Sentiment Analysis" },
    { href: "/stress-test", label: "Stress Test", description: "Portfolio Scenarios" },
    { href: "/correlation", label: "Correlation", description: "Heatmap Analysis" },
    { href: "/whisper-alerts", label: "Whisper Alerts", description: "Smart Notifications" },
    { href: "/backtest", label: "Backtest", description: "SMA crossover proof of concept" },
]

/** Links that require a session — hidden from visitors, who would only be bounced to sign-in. */
export const APP_LINKS = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/blog", label: "Blog" },
    { href: "/playbook", label: "Playbook" },
    { href: "/pnl-calculator", label: "PnL Calculator" },
    { href: "/options", label: "Options" },
    { href: "/valuation", label: "Valuation" },
    { href: "/tools/options-calculator", label: "Calculator" },
]

/** Same public header on every signed-out page. Hash targets stay on `/`. */
const LANDING_LINKS = [
    { href: "#features", label: "Features" },
    { href: "#how-it-works", label: "How it works" },
    { href: "#preview", label: "Preview" },
    { href: "#faq", label: "FAQ" },
    { href: "/tools/options-calculator", label: "Calculator" },
    { href: "/about", label: "About" },
    { href: "/blog", label: "Blog" },
    { href: "/playbook", label: "Playbook" },
] as const

export function publicNavLinks(pathname: string) {
    return LANDING_LINKS.map((link) =>
        link.href.startsWith("#") && pathname !== "/"
            ? { href: `/${link.href}`, label: link.label }
            : { href: link.href, label: link.label }
    )
}

function NavItem({
    href,
    label,
    className,
    onClick,
}: {
    href: string
    label: string
    className: string
    onClick?: () => void
}) {
    if (href.startsWith("#")) {
        return (
            <a href={href} className={className} onClick={onClick}>
                {label}
            </a>
        )
    }

    return (
        <Link href={href} className={className} onClick={onClick}>
            {label}
        </Link>
    )
}

function AccountMenu() {
    const [open, setOpen] = React.useState(false)
    const rootRef = React.useRef<HTMLDivElement>(null)
    const buttonRef = React.useRef<HTMLButtonElement>(null)
    const menuId = React.useId()

    const close = React.useCallback((restoreFocus: boolean) => {
        setOpen(false)
        if (restoreFocus) buttonRef.current?.focus()
    }, [])

    React.useEffect(() => {
        if (!open) return

        const firstItem = document.getElementById(menuId)?.querySelector<HTMLElement>('[role="menuitem"]')
        firstItem?.focus()

        function onPointerDown(event: MouseEvent) {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
                setOpen(false)
            }
        }
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                event.preventDefault()
                close(true)
            }
        }
        document.addEventListener("mousedown", onPointerDown)
        document.addEventListener("keydown", onKeyDown)
        return () => {
            document.removeEventListener("mousedown", onPointerDown)
            document.removeEventListener("keydown", onKeyDown)
        }
    }, [open, menuId, close])

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                aria-label="Account"
                aria-expanded={open}
                aria-haspopup="menu"
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/60 text-foreground hover:bg-secondary/50 transition-colors"
            >
                <User className="h-5 w-5" aria-hidden="true" />
            </button>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-border bg-background/95 p-1.5 shadow-lg backdrop-blur-md"
                >
                    <Link
                        role="menuitem"
                        href="/sign-in"
                        onClick={() => close(false)}
                        className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary/60 focus:bg-secondary/60 focus:outline-none"
                    >
                        Log in
                    </Link>
                    <Link
                        role="menuitem"
                        href="/sign-up"
                        onClick={() => close(false)}
                        className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary/60 focus:bg-secondary/60 focus:outline-none"
                    >
                        Sign up
                    </Link>
                </div>
            )}
        </div>
    )
}

function NavbarContent({
    isSignedIn,
    followingLink,
}: {
    isSignedIn: boolean
    followingLink: { href: string; label: string } | null
}) {
    const [isOpen, setIsOpen] = React.useState(false)
    const [experimentsOpen, setExperimentsOpen] = React.useState(false)
    const [mobileExperimentsOpen, setMobileExperimentsOpen] = React.useState(false)
    const [liveFollowingLink, setLiveFollowingLink] = React.useState(followingLink)
    const experimentsRef = React.useRef<HTMLDivElement>(null)

    React.useEffect(() => {
        let cancelled = false
        fetch("/api/following/nav")
            .then((response) => (response.ok ? response.json() : null))
            .then((body: { link?: { href: string; label: string } | null } | null) => {
                if (cancelled || !body) return
                setLiveFollowingLink(body.link ?? null)
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [])

    // Close dropdown when clicking outside
    React.useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (experimentsRef.current && !experimentsRef.current.contains(event.target as Node)) {
                setExperimentsOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    const pathname = usePathname()
    const links = isSignedIn ? APP_LINKS : publicNavLinks(pathname)
    const navLinks = liveFollowingLink ? [...links, liveFollowingLink] : links
    const linkClass = "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"

    return (
        <nav aria-label="Primary" className="fixed top-0 left-0 right-0 z-40">
            {/* Blur stays on the bar only. A backdrop-filter on the nav would
                become the containing block for the fixed mobile menu and trap it
                in the 4rem bar, where the links cannot be tapped. */}
            <div className="relative z-50 flex h-16 items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur-md">
            <Link href={isSignedIn ? "/dashboard" : "/"} className="z-50">
                <div className="font-bold text-xl tracking-tighter px-3 py-1 rounded-lg border border-transparent hover:border-border/50 transition-colors">
                    {SITE_NAME}
                </div>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-2 lg:gap-3 xl:gap-4">
                {navLinks.map((link) => (
                    <NavItem
                        key={link.href}
                        href={link.href}
                        label={link.label}
                        className={linkClass}
                    />
                ))}

                {/* xperiments Dropdown */}
                {isSignedIn && (
                    <div ref={experimentsRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setExperimentsOpen(!experimentsOpen)}
                            aria-expanded={experimentsOpen}
                            aria-haspopup="true"
                            className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-lg hover:bg-secondary/50"
                        >
                            <FlaskConical className="w-4 h-4" />
                            xperiments
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${experimentsOpen ? 'rotate-180' : ''}`} />
                        </button>

                        <AnimatePresence>
                            {experimentsOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: -8, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                                    transition={{ duration: 0.15 }}
                                    className="absolute top-full right-0 mt-2 w-56 py-2 rounded-xl glass-strong"
                                >
                                    {/* Glass shimmer overlay */}
                                    <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-white/10 via-transparent to-white/5 pointer-events-none" />

                                    {EXPERIMENTS.map((item) => (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={() => setExperimentsOpen(false)}
                                            className="relative flex flex-col px-4 py-2.5 hover:bg-foreground/5 transition-colors"
                                        >
                                            <span className="text-sm font-semibold text-foreground">
                                                {item.label}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {item.description}
                                            </span>
                                        </Link>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}

                <div className="h-4 w-px bg-border/50" />
                {isSignedIn && <MarketClock />}
                <ThemeToggle />

                {isSignedIn ? <UserButton /> : <AccountMenu />}
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center gap-2 z-50">
                {isSignedIn ? <UserButton /> : <AccountMenu />}
                <button
                    type="button"
                    onClick={() => setIsOpen(!isOpen)}
                    aria-expanded={isOpen}
                    aria-controls="mobile-menu"
                    aria-label={isOpen ? "Close menu" : "Open menu"}
                    className="p-2 hover:bg-secondary/50 rounded-full transition-colors"
                >
                    {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>
            </div>

            {/* Mobile Menu Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        id="mobile-menu"
                        className="fixed inset-0 top-0 left-0 right-0 bottom-0 bg-background z-40 flex flex-col pt-24 px-6 pb-8 md:hidden overflow-y-auto"
                    >
                        <div className="flex flex-col space-y-4">
                            {navLinks.map((link) => (
                                <NavItem
                                    key={link.href}
                                    href={link.href}
                                    label={link.label}
                                    onClick={() => setIsOpen(false)}
                                    className="text-2xl font-bold tracking-tight hover:text-primary transition-colors"
                                />
                            ))}

                            {/* Mobile xperiments Section */}
                            {isSignedIn && (
                                <div className="pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setMobileExperimentsOpen(!mobileExperimentsOpen)}
                                        aria-expanded={mobileExperimentsOpen}
                                        className="flex items-center gap-2 text-2xl font-bold tracking-tight text-primary"
                                    >
                                        <FlaskConical className="w-6 h-6" />
                                        xperiments
                                        <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${mobileExperimentsOpen ? 'rotate-180' : ''}`} />
                                    </button>

                                    <AnimatePresence>
                                        {mobileExperimentsOpen && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="overflow-hidden mt-3 ml-4 pl-4 border-l-2 border-primary/30 space-y-3"
                                            >
                                                {EXPERIMENTS.map((item) => (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        onClick={() => setIsOpen(false)}
                                                        className="block"
                                                    >
                                                        <span className="text-xl font-semibold hover:text-primary transition-colors">
                                                            {item.label}
                                                        </span>
                                                        <span className="block text-sm text-muted-foreground">
                                                            {item.description}
                                                        </span>
                                                    </Link>
                                                ))}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            )}
                        </div>

                        <div className="mt-8">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-sm font-medium text-muted-foreground">Theme</span>
                                <ThemeToggle />
                            </div>
                        </div>

                        <div className="mt-auto pb-8 flex justify-center">
                            <MarketClock />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    )
}

function NavbarWithClerk({ followingLink }: { followingLink: { href: string; label: string } | null }) {
    const { isSignedIn } = useAuth()
    return <NavbarContent isSignedIn={Boolean(isSignedIn)} followingLink={followingLink} />
}

export function Navbar({ followingLink = null }: { followingLink?: { href: string; label: string } | null }) {
    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()) {
        return <NavbarContent isSignedIn={false} followingLink={followingLink} />
    }
    return <NavbarWithClerk followingLink={followingLink} />
}
