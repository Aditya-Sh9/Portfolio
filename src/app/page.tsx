import type { Metadata } from "next";
import About from "@/components/about/About";
import WhyIBuild from "@/components/about/WhyIBuild";
import Contact from "@/components/contact/Contact";
import Experience from "@/components/experience/Experience";
import Hero from "@/components/hero/Hero";
import DenGate from "@/components/den/DenGate";
import CurrentlyBuilding from "@/components/projects/CurrentlyBuilding";
import SelectedWork from "@/components/projects/SelectedWork";
import HowIBuild from "@/components/skills/HowIBuild";
import ThreadSpider from "@/components/ui/ThreadSpider";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <ThreadSpider />
      <DenGate />
      <Hero />
      <About />
      <SelectedWork />
      <CurrentlyBuilding />
      <Experience />
      <HowIBuild />
      <WhyIBuild />
      <Contact />
    </main>
  );
}
