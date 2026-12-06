import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ConsentForm } from "@/components/following/consent-form"
import { FollowingDisclaimer } from "@/components/following/disclaimer"
import { STRINGS } from "@/lib/following/copy"
import { FIXTURE_PEOPLE } from "@/lib/following/fixtures"

const BANNED = /\b(copy|mirror|leaderboard|verified|recommended|affiliate|referral|payment|tips?|fees?|win rate|phase 2|order ticket|ranking)\b|\b(top|best|return)\b/i

describe("following text", () => {
    it("lists every product sentence for review", () => {
        const doc = readFileSync("docs/following-copy.md", "utf8")
        for (const [key, value] of Object.entries(STRINGS)) {
            expect(doc, key).toContain(`\`${key}\``)
            expect(doc, key).toContain(value)
            expect(value, key).not.toMatch(BANNED)
        }
        for (const person of FIXTURE_PEOPLE) {
            expect(doc).toContain(person.displayName)
        }
        expect(doc).toContain("Example Broker")
        expect(doc).not.toMatch(BANNED)
    })

    it("shows the legal placeholders", () => {
        const html = renderToStaticMarkup(FollowingDisclaimer())
        expect(html).toContain("TODO(legal review)")
        expect(html).toContain("general information only")
        expect(html).toContain("not personal advice")
        expect(html).toContain("Past performance is not indicative")
        expect(html).toContain("does not place trades or hold funds")
        expect(html).toContain("TODO(legal review): [Legal entity name]")
        expect(html).not.toMatch(/vertex/i)
    })

    it("renders an unticked checkbox and a separate agree button", () => {
        const html = renderToStaticMarkup(
            ConsentForm({
                action: () => undefined,
                body: STRINGS.testerConsentBody,
                checkboxLabel: STRINGS.testerCheckbox,
                version: "2026-12-06",
            })
        )
        expect(html).toContain('type="checkbox"')
        expect(html).not.toContain("checked")
        expect(html).toContain("Agree and continue")
        expect(html).toContain("I agree to the tester terms above.")
    })

    it("keeps the migration free of biographies and brokerage market values", () => {
        const sql = readFileSync("drizzle/0000_following.sql", "utf8")
        expect(sql).toContain('CHECK ("access_mode" = \'read\')')
        expect(sql.toLowerCase()).not.toMatch(/\bbio\b|commentary|market_value|order_ticket/)
    })

    it("puts the disclaimer on the following layout", () => {
        const layout = readFileSync("src/app/following/layout.tsx", "utf8")
        expect(layout).toContain("<FollowingDisclaimer")
    })
})
