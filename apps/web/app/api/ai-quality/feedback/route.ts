/**
 * AI Quality - Feedback API
 * AI品質 - フィードバックAPI
 *
 * POST endpoint to record user feedback on AI responses
 * AI応答に対するユーザーフィードバックを記録するPOSTエンドポイント
 */

import { NextRequest, NextResponse } from "next/server";
import { createAiFeedbackEvent } from "@gappy/db/aiQuality";

// ============================================================================
// Request Types
// リクエストタイプ
// ============================================================================

interface AiFeedbackRequest {
  responseId: string; // required - the AI response log ID
  sessionKey?: string | null;
  thumb?: "UP" | "DOWN";
  ratingScore?: number | null; // 1–5
  primaryReason?: string | null; // e.g., "NOT_RELEVANT", "HALLUCINATION", etc.
  comment?: string | null;
}

// Valid primary reasons for negative feedback
// ネガティブフィードバックの有効な主な理由
const VALID_REASONS = [
  "NOT_RELEVANT",
  "HALLUCINATION",
  "WRONG_INFO",
  "BAD_LANGUAGE",
  "TOO_GENERIC",
  "TOO_SLOW",
  "INAPPROPRIATE",
  "OTHER",
];

// ============================================================================
// POST Handler
// POSTハンドラ
// ============================================================================

/**
 * Record user feedback for an AI response
 * AI応答に対するユーザーフィードバックを記録
 *
 * This endpoint:
 * 1. Validates the request body
 * 2. Ensures at least one feedback signal is provided
 * 3. Creates a feedback event
 * 4. Updates the parent response log with latest feedback
 *
 * このエンドポイントは：
 * 1. リクエストボディを検証
 * 2. 少なくとも1つのフィードバックシグナルが提供されていることを確認
 * 3. フィードバックイベントを作成
 * 4. 最新のフィードバックで親応答ログを更新
 */
export async function POST(request: NextRequest) {
  try {
    const body: AiFeedbackRequest = await request.json();

    // Validate required field: responseId
    // 必須フィールドを検証：responseId
    if (!body.responseId || typeof body.responseId !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid field: responseId" },
        { status: 400 }
      );
    }

    // Ensure at least one feedback signal is provided
    // 少なくとも1つのフィードバックシグナルが提供されていることを確認
    if (
      !body.thumb &&
      body.ratingScore === null &&
      body.ratingScore === undefined &&
      !body.primaryReason &&
      !body.comment
    ) {
      return NextResponse.json(
        {
          error:
            "At least one feedback signal is required (thumb, ratingScore, primaryReason, or comment)",
        },
        { status: 400 }
      );
    }

    // Validate thumb value
    // thumb値を検証
    if (body.thumb && !["UP", "DOWN"].includes(body.thumb)) {
      return NextResponse.json(
        { error: "Invalid thumb value. Must be 'UP' or 'DOWN'" },
        { status: 400 }
      );
    }

    // Validate rating score
    // 評価スコアを検証
    if (
      body.ratingScore !== null &&
      body.ratingScore !== undefined &&
      (body.ratingScore < 1 || body.ratingScore > 5)
    ) {
      return NextResponse.json(
        { error: "Invalid ratingScore. Must be between 1 and 5" },
        { status: 400 }
      );
    }

    // Validate primary reason
    // 主な理由を検証
    if (
      body.primaryReason &&
      !VALID_REASONS.includes(body.primaryReason)
    ) {
      return NextResponse.json(
        {
          error: `Invalid primaryReason. Must be one of: ${VALID_REASONS.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Create the feedback event
    // フィードバックイベントを作成
    const feedback = await createAiFeedbackEvent({
      responseId: body.responseId,
      sessionKey: body.sessionKey,
      thumb: body.thumb,
      ratingScore: body.ratingScore,
      primaryReason: body.primaryReason,
      comment: body.comment,
    });

    return NextResponse.json(
      {
        id: feedback.id,
        success: true,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error recording AI feedback:", error);

    // Handle case where response log doesn't exist
    // 応答ログが存在しない場合を処理
    if (
      error instanceof Error &&
      error.message.includes("Foreign key constraint")
    ) {
      return NextResponse.json(
        { error: "Response log not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to record feedback",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// CORS and OPTIONS Handler (if needed)
// CORSとOPTIONSハンドラ（必要な場合）
// ============================================================================

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
