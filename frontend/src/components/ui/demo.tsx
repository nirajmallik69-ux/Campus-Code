import { GlowCard } from "@/components/ui/spotlight-card";

export function Default() {
  return (
    <div className="w-full py-12 px-4 flex flex-col md:flex-row items-center justify-center gap-8 custom-cursor">
      <GlowCard glowColor="blue" />
      <GlowCard glowColor="purple" />
      <GlowCard glowColor="orange" />
    </div>
  );
}

export default Default;
