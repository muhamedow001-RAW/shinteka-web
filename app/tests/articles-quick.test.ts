import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ requireAdmin: async () => undefined }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({ redirect: () => undefined }));

const art = (slug: string, status: string, ok: boolean) => ({
  slug, section: "voprosy", title: slug, description: "", h1: `Вопрос ${slug}`, blocks: [], keywords: [], relatedLinks: [],
  status, checks: [{ id: "x", ok, note: "" }], author: "agent", createdAt: "2026-12-07T10:00:00Z", publishedAt: null, reviewNote: "",
});

describe("публикация статьи из списка одним кликом", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "shinteka-content-"));
    writeFileSync(path.join(dir, "articles.json"), JSON.stringify([art("good", "draft", true), art("bad", "draft", false)]));
    writeFileSync(path.join(dir, "agent-settings.json"), JSON.stringify({ autopublish: false, trialRequired: 5, approvedCount: 0 }));
    process.env.SHINTEKA_CONTENT_DIR = dir;
    vi.resetModules();
  });
  afterEach(() => {
    delete process.env.SHINTEKA_CONTENT_DIR;
    rmSync(dir, { recursive: true, force: true });
  });

  it("черновик со всеми пройденными проверками — публикуется; с непройденными — нет", async () => {
    const { approveQuick } = await import("@/app/admin/stati/actions");
    expect((await approveQuick("good")).ok).toBe(true);
    const r = await approveQuick("bad");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("непройденные проверки");
    const list = JSON.parse(readFileSync(path.join(dir, "articles.json"), "utf8")) as { slug: string; status: string }[];
    expect(list.find((a) => a.slug === "good")?.status).toBe("published");
    expect(list.find((a) => a.slug === "bad")?.status).toBe("draft");
  });

  it("чужой адрес статьи — отказ", async () => {
    const { approveQuick } = await import("@/app/admin/stati/actions");
    expect((await approveQuick("../../etc")).ok).toBe(false);
  });
});
