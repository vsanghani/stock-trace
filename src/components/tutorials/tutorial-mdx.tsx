import Link from "next/link"
import type { ComponentProps } from "react"

type AnchorProps = ComponentProps<"a">

export function TutorialAnchor({ href, children, className }: AnchorProps) {
    if (typeof href === "string" && href.startsWith("/")) {
        return (
            <Link href={href} className={className}>
                {children}
            </Link>
        )
    }

    const external = typeof href === "string" && /^https?:/i.test(href)
    return (
        <a
            href={href}
            className={className}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
            {children}
        </a>
    )
}

export const tutorialMdxComponents = {
    a: TutorialAnchor,
}
