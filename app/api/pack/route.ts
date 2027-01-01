import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { buildPackFiles } from "@/lib/synthetic/packgen";
import type { IndustryId } from "@/lib/domain";
import { INDUSTRIES } from "@/lib/industries";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { industryId?: IndustryId; companyName?: string };
    const industryId = body.industryId ?? "food";
    if (!INDUSTRIES[industryId]) {
      return NextResponse.json({ error: "Unknown industry" }, { status: 400 });
    }
    const files = await buildPackFiles(industryId, body.companyName?.trim() || undefined);

    const zip = new JSZip();
    for (const f of files) {
      const dir = f.folder ? `${f.folder}/` : "";
      if (typeof f.bytes === "string") {
        zip.file(`${dir}${f.name}`, f.bytes);
      } else {
        zip.file(`${dir}${f.name}`, f.bytes as Uint8Array);
      }
    }
    const buf = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
    return new NextResponse(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="LoopAlpha-document-pack-${industryId}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Pack generation failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pack generation failed" },
      { status: 500 }
    );
  }
}
