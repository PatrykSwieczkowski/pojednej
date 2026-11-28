import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOGO_DOT } from "@/lib/site";
import { Logo } from "./Logo";

describe("Logo", () => {
  it("renders the wordmark with an accent dot", () => {
    const { container } = render(<Logo className="text-3xl" />);
    const logo = container.firstElementChild!;
    expect(logo).toHaveTextContent("pojednej.");
    expect(logo).toHaveClass("text-3xl", "font-extrabold", "tracking-[-0.05em]", "font-mock");
    expect(screen.getByText(".")).toHaveStyle({ color: LOGO_DOT });
  });

  it("has a short version for tight spaces", () => {
    const { container } = render(<Logo short />);
    expect(container.firstElementChild).toHaveTextContent(/^p\.$/);
  });
});
