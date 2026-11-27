export const siteConfig = {
  name: "PackVote",
  title: "PackVote — Group Trips, Finally Decided Together",
  description:
    "PackVote brings your group's destination ideas, preferences, and ranked-choice votes into one calm planning space — powered by AI suggestions everyone can actually agree on.",
  url: "https://packvote.app",
  nav: [
    { label: "Features", href: "/#features" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "Voting", href: "/#voting" },
  ],
  footer: {
    product: [
      { label: "Features", href: "/#features" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Ranked-choice voting", href: "/#voting" },
      { label: "AI recommendations", href: "/#ai" },
    ],
    explore: [
      { label: "Workspace", href: "/dashboard" },
      { label: "Join a trip", href: "/join" },
      { label: "Create account", href: "/signup" },
    ],
  },
} as const;
