/**
 * AI Quality - Response Logging API
 * AI品質 - 応答ログ記録API
 *
 * POST endpoint to log AI responses with metadata and quality signals
 * AI応答をメタデータと品質シグナルと共にログ記録するPOSTエンドポイント
 */

import { NextRequest, NextResponse } from "next/server";
import { createAiResponseLog } from "@gappy/db/aiQuality";

// ============================================================================
// Request Types
// リクエストタイプ
// ============================================================================

interface AiResponseLogRequest {
  sessionKey?: string | null;
  userId?: string | null;
  surface: string;
  requestType: string;
  locale?: string | null;
  partnerId?: string | null;
  modelName?: string | null;
  promptVersion?: string | null;
  experimentKey?: string | null;
  variantKey?: string | null;
  userQuestion?: string | null;
  aiResponse: string; // required
  promptTokens?: number | null;
  completionTokens?: number | null;
  latencyMs?: number | null;
}

// ============================================================================
// POST Handler
// POSTハンドラ
// ============================================================================

/**
 * Log an AI response
 * AI応答をログ記録
 *
 * This endpoint:
 * 1. Validates the request body
 * 2. Truncates and hashes content for privacy
 * 3. Computes quality signals automatically
 * 4. Stores the log in the database
 * 5. Returns the response log ID
 *
 * このエンドポイントは：
 * 1. リクエストボディを検証
 * 2. プライバシーのためにコンテンツを切り詰めてハッシュ化
 * 3. 品質シグナルを自動計算
 * 4. ログをデータベースに保存
 * 5. 応答ログIDを返す
 */
export async function POST(request: NextRequest) {
  try {
    const body: AiResponseLogRequest = await request.json();

    // Validate required fields
    // 必須フィールドを検証
    if (!body.surface || typeof body.surface !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid field: surface" },
        { status: 400 }
      );
    }

    if (!body.requestType || typeof body.requestType !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid field: requestType" },
        { status: 400 }
      );
    }

    if (!body.aiResponse || typeof body.aiResponse !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid field: aiResponse" },
        { status: 400 }
      );
    }

    // Create the log entry
    // ログエントリを作成
    const log = await createAiResponseLog({
      sessionKey: body.sessionKey,
      userId: body.userId,
      surface: body.surface,
      requestType: body.requestType,
      locale: body.locale,
      partnerId: body.partnerId,
      modelName: body.modelName,
      promptVersion: body.promptVersion,
      experimentKey: body.experimentKey,
      variantKey: body.variantKey,
      userQuestion: body.userQuestion,
      aiResponse: body.aiResponse,
      promptTokens: body.promptTokens,
      completionTokens: body.completionTokens,
      latencyMs: body.latencyMs,
    });

    return NextResponse.json(
      {
        id: log.id,
        success: true,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error logging AI response:", error);

    return NextResponse.json(
      {
        error: "Failed to log AI response",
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
