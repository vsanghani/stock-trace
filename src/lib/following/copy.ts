/**
 * Every user-facing sentence in Following.
 * Pages interpolate these strings. `docs/following-copy.md` lists the same text for legal review.
 * Dynamic values use {name}, {symbol}, {weight}, {asAt}, {date}, {version}, {floor}, {broker}.
 *
 * Consent versions sit beside the consent bodies. Bump the matching version whenever that body changes.
 */
export const CONSENT_VERSIONS = {
    snaptrade_terms: "2026-12-08-2",
    tester: "2026-12-08-1",
    leader: "2026-12-08-2",
} as const

export type ConsentKind = keyof typeof CONSENT_VERSIONS

export const STRINGS = {
    featureName: "Following",
    navLabel: "Following",
    disclaimerLabel: "Important information",
    disclaimer:
        "Following provides factual information only. It does not give financial product advice, and it does not recommend any investment or any person. Plutox is not licensed to give financial product advice and is not a broker. We never hold your money, place trades or manage your account. Portfolio information comes from other people's linked brokerage accounts, covers only the accounts they linked, is shown at least 24 hours after it was captured, and may be incomplete or out of date. Before you make any investment decision, think about your own objectives, financial situation and needs, read the relevant disclosure documents (such as a Product Disclosure Statement) and consider talking to a licensed financial adviser. Past performance is not a reliable indicator of future performance.",
    /** TODO(legal review): entity decision pending. The placeholder stays until the owner supplies the entity. */
    legalEntity: "Operated by [ENTITY NAME, ABN].",
    bannerShort: "Factual information only. Not advice, and not a recommendation to buy, sell or hold anything.",
    overviewTitle: "Following",
    overviewIntro:
        "Following shows factual, delayed information about the holdings in brokerage accounts that people have chosen to link and share with followers. It is not advice and not a recommendation.",
    overviewDetail:
        "Weights are percentage weights only, calculated by Plutox. Quantities are broker-sourced and cover only the account(s) the person linked. Prices used for weights are Plutox prices, not brokerage prices. Every figure shows an as at time and appears only once a snapshot is at least 24 hours old.",
    overviewNoTrades: "Following does not place trades or hold funds.",
    overviewInvite: "Access is limited to invited testers. There is no public sign-up.",
    signedInAs: "Signed in as {name}",
    directoryLink: "Directory",
    alertsLink: "Alerts",
    signInLink: "Sign in",
    signOut: "Sign out",
    backToDirectory: "Back to directory",
    directoryTitle: "Directory",
    directoryIntro:
        "People who agreed to show broker-sourced holdings to followers, listed A to Z by name. The order is alphabetical only. Plutox does not rate, rank or endorse anyone.",
    directoryEmpty: "No one has agreed to show holdings yet.",
    joined: "Joined {date}",
    profileMissing: "That person is not in the directory.",
    holdingsTitle: "Holdings",
    holdingsHidden: "Holdings and position changes are shown only to people who follow this person.",
    holdingsEmpty: "No included holdings in the latest published snapshot.",
    noSnapshot: "No published snapshot yet.",
    asAt: "As at {asAt}",
    delayNote: "Shown only once the snapshot is at least 24 hours old.",
    sourceNote:
        "Quantities are broker-sourced from the account(s) this person linked, which may not be all of their accounts. Weights use Plutox prices.",
    symbolHeading: "Symbol",
    weightHeading: "Weight",
    changesTitle: "Position changes",
    changesEmpty: "No position changes in the published snapshots.",
    method:
        "Weights use broker-sourced quantities multiplied by Plutox prices for listed equities and ETFs. The percentage is that amount divided by the total for included holdings in the same snapshot. Dollar amounts are not shown. A position is left out when it is not an equity or ETF, when Plutox has no price, when its currency is not USD, or when its average daily dollar volume is below the floor. A split that changes quantity and price together is not shown as a new or closed position. Figures appear only once the snapshot is at least 24 hours old.",
    floor: "Inclusion floor: average daily dollar volume of at least {floor} USD.",
    agreedFact: "This person agreed to show broker-sourced holdings to followers.",
    follow: "Follow",
    followNote:
        "Following {name} shows you changes to their reported holdings here. The information is at least 24 hours old and is not a recommendation to buy, sell or hold anything.",
    unfollow: "Unfollow",
    followingState: "You follow {name}.",
    unfollowedState: "You unfollowed {name}.",
    cannotFollowSelf: "You cannot follow yourself.",
    alertsTitle: "Alerts",
    alertsIntro:
        "Facts from daily snapshots, each at least 24 hours old. This page loads them when you open it. Nothing is pushed or emailed. Information only, not a recommendation to buy, sell or hold anything.",
    alertsEmpty: "No alerts yet.",
    alertOpen: "{name} opened a position in {symbol}, now {weight} weight, as at {asAt}.",
    alertClose: "{name} closed a position in {symbol} (previously {weight} weight), as at {asAt}.",
    signInTitle: "Sign in",
    signInIntro: "Following is limited to invited testers. There is no public sign-up.",
    signInNone: "No invited testers are configured.",
    continueAs: "Continue as {name}",
    agreeAndContinue: "Agree and Continue",
    checkboxHint: "Tick the checkbox, then choose Agree and Continue.",
    snaptradeConsentTitle: "Brokerage access",
    snaptradeConsentBody:
        "Following uses SnapTrade, a third-party service run by Passiv Inc., to sign you in and to read your brokerage account. By continuing you agree to SnapTrade's End User Terms and Conditions (https://snaptrade.com/terms-and-conditions) and you acknowledge its Privacy Policy (https://snaptrade.com/privacy-policy). Access is read-only: Following can see your account and its position quantities but cannot place, change or cancel orders. Prices used for weights come from Plutox, not from your brokerage. Following never sees your brokerage login details. Following does not place trades or hold funds. Your sign-in details and linked-account data are processed by SnapTrade (Passiv Inc.) in Canada, and SnapTrade's privacy policy says personal information may also be stored or processed in the United States. Plutox stores Following records with Neon Postgres on AWS ap-southeast-2 (Sydney). The application is hosted on Vercel, which may process information outside Australia, including in the United States.",
    snaptradeCheckbox: "I have read and agree to SnapTrade's End User Terms and Conditions and the brokerage access terms above.",
    testerConsentTitle: "Tester consent",
    testerConsentBody:
        "These terms apply to your invited access to the Following preview, a closed test run by [ENTITY NAME, ABN] (Plutox) for a small group of invited testers. Following provides factual information only. It is not financial product advice, it is not a recommendation to buy, sell or hold anything, and it does not take your objectives, financial situation or needs into account. Plutox is not licensed to give financial product advice. Information about other testers comes from their linked brokerage accounts, is shown at least 24 hours after it was captured, and may be incomplete or out of date. Past performance is not a reliable indicator of future performance. Any decision you make is your own, made in your own brokerage account. Following does not place trades or hold funds. You must be 18 or older. Keep what you see in Following to yourself: do not share, post or pass on other testers' holdings or changes. Do not use Following to trade against or take advantage of other testers. Plutox may end your access at any time. Questions or requests: [CONTACT EMAIL].",
    testerCheckbox: "I have read and agree to the tester terms above.",
    leaderConsentTitle: "Show holdings",
    leaderConsentBody:
        "I consent to Plutox publishing information from my linked brokerage account(s) to the other invited testers. My display name, which I choose, is listed in the directory for all invited testers. My holdings, shown as percentage weights of my linked portfolio, and dated changes when I open or close a position, are shown only to testers who follow me, and only once each snapshot is at least 24 hours old. Plutox does not show dollar balances, account numbers or my email address. I understand that: (1) Plutox receives my account data through SnapTrade (Passiv Inc.) in Canada and stores it with Neon Postgres on AWS ap-southeast-2 (Sydney). SnapTrade's privacy policy says personal information may also be stored or processed in the United States. The application is hosted on Vercel, which may process information outside Australia, including in the United States; (2) information other testers have already seen cannot be recalled; (3) I am not giving advice, I will not post or pass on commentary or recommendations about any investment, and I will not say or imply that Plutox endorses me; (4) Plutox does not pay me and I am not acting for Plutox; (5) I am 18 or older, and I will tell Plutox if I hold or act under an Australian financial services licence, if I am paid to promote any financial product or brokerage, or if I work for Plutox; (6) I will not trade in order to take advantage of people who follow me. I can stop showing my information and delete my brokerage data on the Following data page, or I can ask at [CONTACT EMAIL]. Disconnecting a brokerage stops Following from reading the account, but already published holdings stay visible until I delete the brokerage data or Plutox actions a request. Plutox will stop showing the information within 2 business days of a request and delete my brokerage data within 30 days, except where it must keep records by law.",
    leaderCheckbox: "I consent to the publication described above and I agree to the terms above.",
    termsVersion: "Terms version {version}",
    youAgreed: "You agreed to show holdings to followers (version {version}).",
    agreeToShow: "Agree to show holdings to followers",
    linkBrokerage: "Link a brokerage",
    linkHelp: "The link is read-only. Following does not place trades.",
    brokerLinked: "Brokerage linked: {broker}.",
    brokerMissing: "No brokerage is linked.",
    brokerAttention: "The brokerage link needs attention.",
    brokerSaved:
        "The brokerage is linked. Your holdings are shown to people who follow you only after a daily snapshot is at least 24 hours old, and only if you have agreed to show them.",
    chooseNameTitle: "Choose a display name",
    chooseNameBody: "Choose the name other testers will see. An email address is not a display name and is not shown.",
    chooseNameLabel: "Display name",
    chooseNameSubmit: "Save display name",
    chooseNameInvalid: "Enter a display name that is not an email address.",
    sharingOff: "Sharing holdings with other testers is not enabled.",
    disconnectBrokerage: "Disconnect brokerage",
    disconnectDone: "The brokerage is disconnected. Following will stop reading it.",
    deleteData: "Delete brokerage data",
    deletionNotice:
        "You can disconnect your brokerage on this page. That stops Following from reading the account. Already published holdings stay visible to people who follow you until you delete your brokerage data, or until you ask at [CONTACT EMAIL]. Deleting brokerage data removes your holdings and position changes from Following and withdraws your agreement to show them. After a request, Plutox will stop showing the information within 2 business days and delete the brokerage data within 30 days, except where it must keep records by law.",
    deleteDone: "Your brokerage data has been deleted from Following.",
    brokerCancelled: "The brokerage link was not completed.",
    brokerFailed: "The brokerage link did not complete.",
    needBrokerTerms: "Link a brokerage after you agree to the brokerage terms.",
    inviteDenied: "This preview is limited to invited testers.",
    capReached: "This preview is limited to 5 testers.",
    emailUnverified: "The SnapTrade email is not confirmed, so sign-in stopped.",
    emailInUse: "That email is already linked to a different sign-in.",
    signInCancelled: "SnapTrade sign-in was cancelled.",
    signInFailed: "SnapTrade sign-in did not complete.",
    signInExpired: "Sign-in expired. Start again.",
    snaptradeNotConfigured: "SnapTrade sign-in is not configured on this server.",
    storageMissing: "Following storage is not configured.",
    storageTemporary: "This server is running with temporary storage. It resets when the process stops.",
    tablesMissing: "Following tables are not in the database yet.",
} as const

export type StringKey = keyof typeof STRINGS

export function fill(template: string, values: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "")
}
