import type { Metadata } from "next";

import { AiSection } from "@/components/landing/ai-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { PreferencesSection } from "@/components/landing/preferences-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { VotingSection } from "@/components/landing/voting-section";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Group Trips, Finally Decided Together",
  description: siteConfig.description,
};

export default function LandingPage() {
  return (
    <>
      <Hero />
      <ProblemSection />
      <HowItWorks />
      <AiSection />
      <PreferencesSection />
      <VotingSection />
      <FeaturesSection />
      <FinalCta />
    </>
  );
}
