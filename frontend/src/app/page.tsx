
import HeroSection from "@/components/sections/HeroSection";
import CompanyIntroduction from "@/components/sections/CompanyIntroduction";
import CapabilitiesSection from "@/components/sections/CapabilitiesSection";
import CategoriesSection from "@/components/sections/CategoriesSection";
import WhyChooseSection from "@/components/sections/WhyChooseSection";
import WorkflowSection from "@/components/sections/WorkflowSection";
import ManufacturingNetworkSection from "@/components/sections/ManufacturingNetworkSection";
import FeaturedProductsSection from "@/components/sections/FeaturedProductsSection";
import CustomSourcingSection from "@/components/sections/CustomSourcingSection";
import ContactSection from "@/components/sections/ContactSection";

export default function Home() {
  return (
    <main>
      <HeroSection />
      <CompanyIntroduction />
      <CapabilitiesSection />
      <CategoriesSection />
      <WhyChooseSection />
      <WorkflowSection />
      <ManufacturingNetworkSection />
      <FeaturedProductsSection />
      <CustomSourcingSection />
      <ContactSection />
    </main>
  );
}
