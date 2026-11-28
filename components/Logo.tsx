import { Bricolage_Grotesque } from "next/font/google";
import { LOGO_DOT } from "@/lib/site";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  weight: "800",
  display: "swap",
});

type LogoProps = {
  className?: string;
  short?: boolean;
};

export function Logo({ className = "", short = false }: LogoProps) {
  return (
    <span className={`${bricolage.className} inline-block leading-none font-extrabold tracking-[-0.05em] ${className}`}>
      {short ? "p" : "pojednej"}
      <span style={{ color: LOGO_DOT }}>.</span>
    </span>
  );
}
