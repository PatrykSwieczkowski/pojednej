import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ getUploadUrl: vi.fn() }));
vi.mock("@/app/admin/actions", () => actions);

const png = (size = 10) => new File([new Uint8Array(size)], "kadr.png", { type: "image/png" });

function mockCanvas(blob: Blob | null) {
  const context = { drawImage: vi.fn() };
  vi.spyOn(document, "createElement").mockImplementation(
    () =>
      ({
        width: 0,
        height: 0,
        getContext: () => context,
        toBlob: (resolve: (value: Blob | null) => void) => resolve(blob),
      }) as unknown as HTMLCanvasElement,
  );
  return context;
}

beforeEach(() => {
  globalThis.createImageBitmap = vi.fn(async () => ({ width: 3840, height: 2160, close: vi.fn() })) as never;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("toWebp", () => {
  it("scales large images down and keeps the smaller WebP", async () => {
    const { toWebp } = await import("./upload");
    const webp = new Blob([new Uint8Array(4)], { type: "image/webp" });
    const context = mockCanvas(webp);
    expect(await toWebp(png(100))).toBe(webp);
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1920, 1080);
  });

  it("keeps the original when conversion does not help or fails", async () => {
    const { toWebp } = await import("./upload");
    const original = png(2);
    mockCanvas(new Blob([new Uint8Array(50)], { type: "image/webp" }));
    expect(await toWebp(original)).toBe(original);
    mockCanvas(null);
    expect(await toWebp(original)).toBe(original);
    vi.mocked(globalThis.createImageBitmap).mockRejectedValueOnce(new Error("broken"));
    expect(await toWebp(original)).toBe(original);
    const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
    expect(await toWebp(svg)).toBe(svg);
  });

  it("keeps the original without a canvas context", async () => {
    const { toWebp } = await import("./upload");
    vi.spyOn(document, "createElement").mockImplementation(
      () => ({ getContext: () => null }) as unknown as HTMLCanvasElement,
    );
    const original = png();
    expect(await toWebp(original)).toBe(original);
  });
});

describe("cropBottom", () => {
  it("cuts the bottom strip where publishers put their logo", async () => {
    const { cropBottom } = await import("./upload");
    const jpeg = new Blob([new Uint8Array(4)], { type: "image/jpeg" });
    const context = mockCanvas(jpeg);
    const cropped = await cropBottom(png());
    expect(cropped.name).toBe("kadr.png");
    expect(cropped.type).toBe("image/jpeg");
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 3840, 1901, 0, 0, 3840, 1901);
  });

  it("keeps the original when cropping is not possible", async () => {
    const { cropBottom } = await import("./upload");
    const original = png();
    mockCanvas(null);
    expect(await cropBottom(original)).toBe(original);
    vi.mocked(globalThis.createImageBitmap).mockRejectedValueOnce(new Error("broken"));
    expect(await cropBottom(original)).toBe(original);
    vi.restoreAllMocks();
    vi.spyOn(document, "createElement").mockImplementation(
      () => ({ getContext: () => null }) as unknown as HTMLCanvasElement,
    );
    expect(await cropBottom(original)).toBe(original);
  });
});

describe("uploadImage", () => {
  it("uploads to the Convex upload URL and returns the storage id", async () => {
    const { uploadImage } = await import("./upload");
    mockCanvas(null);
    actions.getUploadUrl.mockResolvedValue({ ok: true, data: "http://upload" });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ storageId: "s1" })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await uploadImage(png())).toBe("s1");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://upload",
      expect.objectContaining({ method: "POST", headers: { "Content-Type": "image/png" } }),
    );
    vi.unstubAllGlobals();
  });

  it("rejects wrong files and reports failures", async () => {
    const { uploadImage } = await import("./upload");
    await expect(uploadImage(new File(["x"], "a.txt", { type: "text/plain" }))).rejects.toThrow("plik graficzny");
    await expect(uploadImage(png(16 * 1024 * 1024))).rejects.toThrow("za duży");
    actions.getUploadUrl.mockResolvedValueOnce({ ok: false, error: "Sesja wygasła." });
    await expect(uploadImage(png())).rejects.toThrow("Sesja wygasła.");
    mockCanvas(null);
    actions.getUploadUrl.mockResolvedValue({ ok: true, data: "http://upload" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    await expect(uploadImage(png())).rejects.toThrow("Nie udało się wgrać");
    vi.unstubAllGlobals();
  });
});
