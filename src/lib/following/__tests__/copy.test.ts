import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ConsentForm } from "@/components/following/consent-form"
import { FollowingDisclaimer } from "@/components/following/disclaimer"
import { publicDisplayName } from "@/lib/following/auth"
import { consentTextHash } from "@/lib/following/consent"
import { crossUserSharingEnabled, followingEnabled, snaptradeSharingOnFile } from "@/lib/following/config"
import { CONSENT_VERSIONS, STRINGS } from "@/lib/following/copy"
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

    it("shows the reviewed disclaimer", () => {
        const html = renderToStaticMarkup(FollowingDisclaimer())
        expect(html).toContain("Following provides factual information only.")
        expect(html).toContain("It does not give financial product advice")
        expect(html).toContain("Past performance is not a reliable indicator of future performance.")
        expect(html).toContain("We never hold your money, place trades or manage your account.")
        expect(html).toContain("Operated by [ENTITY NAME, ABN].")
        expect(html).not.toContain("not personal advice")
        expect(html).not.toContain("general information only")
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
        expect(html).toContain("Agree and Continue")
        expect(html).toContain("I have read and agree to the tester terms above.")
        const snaptrade = renderToStaticMarkup(
            ConsentForm({
                action: () => undefined,
                body: STRINGS.snaptradeConsentBody,
                checkboxLabel: STRINGS.snaptradeCheckbox,
                version: "2026-12-08-1",
            })
        )
        expect(snaptrade).toContain('href="https://snaptrade.com/terms-and-conditions"')
        expect(snaptrade).toContain('href="https://snaptrade.com/privacy-policy"')
        expect(snaptrade).toContain("SnapTrade&#x27;s End User Terms and Conditions")
    })

    it("keeps the migration free of biographies and brokerage market values", () => {
        const sql = readFileSync("drizzle/0000_following.sql", "utf8")
        expect(sql).toContain('CHECK ("access_mode" = \'read\')')
        expect(sql.toLowerCase()).not.toMatch(/\bbio\b|commentary|market_value|order_ticket/)
    })

    it("puts the disclaimer and the opening banner on the following layout", () => {
        const layout = readFileSync("src/app/following/layout.tsx", "utf8")
        expect(layout).toContain("<FollowingDisclaimer")
        expect(layout).toContain("STRINGS.bannerShort")
    })

    it("does not render an email address as a public name", () => {
        const html = renderToStaticMarkup(
            createElement(
                "ul",
                null,
                ["sam.okonkwo@example.com", "Avery Chen"]
                    .filter((name) => publicDisplayName(name))
                    .map((name) => createElement("li", { key: name }, publicDisplayName(name)))
            )
        )
        expect(html).toContain("Avery Chen")
        expect(html).not.toContain("@")
        expect(html).not.toContain("sam.okonkwo")
    })

    it("keeps the feature off outside mock mode while placeholders remain", () => {
        expect(
            followingEnabled({
                COPY_TRADING_ENABLED: "1",
                SNAPTRADE_CLIENT_ID: "client",
                SNAPTRADE_CONSUMER_KEY: "secret",
            })
        ).toBe(false)
        expect(followingEnabled({ COPY_TRADING_ENABLED: "1", SNAPTRADE_MOCK: "1" })).toBe(true)
    })

    it("requires written SnapTrade consent before real keys can be shown to other testers", () => {
        expect(snaptradeSharingOnFile({ SNAPTRADE_MOCK: "1" })).toBe(true)
        const real = {
            SNAPTRADE_CLIENT_ID: "client",
            SNAPTRADE_CONSUMER_KEY: "secret",
        }
        expect(snaptradeSharingOnFile(real)).toBe(false)
        expect(snaptradeSharingOnFile({ ...real, SNAPTRADE_SHARING_CONSENT_ON_FILE: "1" })).toBe(true)
        expect(crossUserSharingEnabled({ COPY_TRADING_ENABLED: "1", ...real, SNAPTRADE_SHARING_CONSENT_ON_FILE: "1" })).toBe(
            false
        )
    })

    it("ties each consent version to a hash of its text", () => {
        expect(CONSENT_VERSIONS).toEqual({
            snaptrade_terms: "2026-12-08-2",
            tester: "2026-12-08-1",
            leader: "2026-12-08-2",
        })
        expect({
            snaptrade_terms: consentTextHash("snaptrade_terms"),
            tester: consentTextHash("tester"),
            leader: consentTextHash("leader"),
        }).toEqual(PINNED_CONSENT_HASHES)
    })
})

const PINNED_CONSENT_HASHES = {
    snaptrade_terms: "d8a84ac5f09ff9ff42217a0de359e64c33f2db8e13f1018e7ca9c2e35e78588e",
    tester: "5a2a7bb3f10803ddfa8b4e383a1db2e2a905642137d73f6ecc1675690447660a",
    leader: "51e06063d1074a27477685eace3f937f983025ecea67bb76e148075d9c888da4",
}
