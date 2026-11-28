import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/script", () => ({
  default: ({ id, src, children }: { id: string; src?: string; children?: string }) => (
    <div data-testid={id} data-src={src}>
      {children}
    </div>
  ),
}));

async function load(client: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", client);
  return (await import("./AdScript")).AdScript;
}

afterEach(() => vi.unstubAllEnvs());

describe("AdScript", () => {
  it("loads nothing until an ad client is configured", async () => {
    const AdScript = await load("");
    const { container } = render(<AdScript />);
    expect(container).toBeEmptyDOMElement();
  });

  it("loads the ad script with the configured client", async () => {
    const AdScript = await load("ca-pub-123");
    const { getByTestId } = render(<AdScript />);
    expect(getByTestId("adsense").dataset.src).toContain("client=ca-pub-123");
    expect(getByTestId("adsense-init")).toHaveTextContent("adBreak");
  });
});
