import { NextResponse } from "next/server";
import { appendAudit, readDbAsync, writeDbAsync } from "@/lib/server/db";
import { callBiometricEnrollExtract } from "@/lib/server/biometric";
import { encryptEmbedding } from "@/lib/server/crypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const personId = String(body.personId || "").trim();
    const personType = body.personType === "member" ? "member" : "staff";
    const images = Array.isArray(body.images) ? (body.images as string[]) : [];

    if (!personId || images.length === 0) {
      return NextResponse.json(
        { error: "personId and at least one base64 image frame are required." },
        { status: 400 }
      );
    }

    const { db } = await readDbAsync();
    const person =
      personType === "staff"
        ? db.staff.find((s) => s.id === personId)
        : db.members.find((m) => m.id === personId);

    if (!person) {
      return NextResponse.json({ error: `${personType} not found.` }, { status: 404 });
    }

    const extracted = await callBiometricEnrollExtract(db.biometricConfig!, images);
    const accepted = (extracted.samples || []).filter(
      (s: { accepted?: boolean; embedding?: number[] }) => s.accepted && Array.isArray(s.embedding)
    );

    if (accepted.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "No acceptable face frames extracted. Check lighting and look straight at the camera.",
          details: extracted,
        },
        { status: 422 }
      );
    }

    const embeddings = accepted.map((s: { embedding: number[] }) =>
      encryptEmbedding(s.embedding)
    );

    db.biometricTemplates = db.biometricTemplates.filter(
      (t) => !(t.personId === personId && t.personType === personType)
    );
    db.biometricTemplates.push({
      personId,
      personType,
      name: person.name,
      embeddings,
      modelName: extracted.model_name || "arcface",
      enrolledAt: new Date().toISOString(),
    });

    if (personType === "member") {
      db.members = db.members.map((m) =>
        m.id === personId ? { ...m, faceRegistered: true, biometricConsent: true } : m
      );
    }

    appendAudit(
      db,
      "Admin",
      "Biometric Enrolled",
      "Biometrics",
      `Enrolled ${embeddings.length} face template(s) for ${personType} ${person.name} (${extracted.model_name || "arcface"})`
    );
    await writeDbAsync(db);

    return NextResponse.json({
      ok: true,
      acceptedCount: embeddings.length,
      modelName: extracted.model_name,
      engineMode: extracted.engine_mode,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Biometric enrollment failed. Ensure biometric-service is running on port 8010.",
      },
      { status: 503 }
    );
  }
}
