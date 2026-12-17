import HeroSection from "@/components/sections/HeroSection";
import CompanyIntroduction from "@/components/sections/CompanyIntroduction";
import CapabilitiesSection from "@/components/sections/CapabilitiesSection";
import CategoriesSection from "@/components/sections/CategoriesSection";

export default function Home() {
  return (
    <main>
      <HeroSection />
      <CompanyIntroduction />
      <CapabilitiesSection />
      <CategoriesSection />
    </main>
  );
}
