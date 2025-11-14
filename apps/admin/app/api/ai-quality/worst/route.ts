/**
 * Admin API - Worst AI Responses
 * 管理API - 最低品質のAI応答
 *
 * GET endpoint to fetch worst performing responses for human review
 * 人間によるレビュー用に最低パフォーマンスの応答を取得するGETエンドポイント
 */

import { NextRequest, NextResponse } from "next/server";
import { fetchWorstResponses } from "@gappy/db/aiQuality";

// ============================================================================
// Response Types
// レスポンスタイプ
// ============================================================================

interface WorstAiResponse {
  id: string;
  createdAt: string;
  surface: string;
  requestType: string;
  locale?: string | null;
  modelName?: string | null;
  promptVersion?: string | null;
  experimentKey?: string | null;
  variantKey?: string | null;
  userQuestion?: string | null;
  aiResponse?: string | null;
  relevanceScore?: number | null;
  hallucinationRiskScore?: number | null;
  latestThumb?: string | null;
  latestRatingScore?: number | null;
  latestPrimaryReason?: string | null;
}

interface WorstResponsesApiResponse {
  items: WorstAiResponse[];
}

// ============================================================================
// GET Handler
// GETハンドラ
// ============================================================================

/**
 * Fetch worst performing AI responses
 * 最低パフォーマンスのAI応答を取得
 *
 * Query parameters:
 * クエリパラメータ：
 * - from: ISO date string (required) - 開始日（必須）
 * - to: ISO date string (required) - 終了日（必須）
 * - surface: Filter by surface (optional) - サーフェスでフィルター（オプション）
 * - limit: Max number of results (optional, default 50) - 結果の最大数（オプション、デフォルト50）
 *
 * Responses are sorted by:
 * 応答は以下でソート：
 * 1. Thumbs down first
 * 2. High hallucination risk
 * 3. Low relevance
 * 4. Recent first
 *
 * Example:
 * GET /api/ai-quality/worst?from=2025-01-01&to=2025-01-31&limit=20
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Parse required parameters
    // 必須パラメータを解析
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");

    if (!fromParam || !toParam) {
      return NextResponse.json(
        { error: "Missing required parameters: from and to" },
        { status: 400 }
      );
    }

    const from = new Date(fromParam);
    const to = new Date(toParam);

    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return NextResponse.json(
        { error: "Invalid date format for from or to" },
        { status: 400 }
      );
    }

    // Parse optional parameters
    // オプショナルパラメータを解析
    const surface = searchParams.get("surface") || undefined;
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : 50;

    if (isNaN(limit) || limit < 1 || limit > 500) {
      return NextResponse.json(
        { error: "Invalid limit. Must be between 1 and 500" },
        { status: 400 }
      );
    }

    // Fetch worst responses
    // 最低応答を取得
    const responses = await fetchWorstResponses({
      from,
      to,
      surface,
      limit,
    });

    // Format response items
    // レスポンスアイテムをフォーマット
    const items: WorstAiResponse[] = responses.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      surface: r.surface,
      requestType: r.requestType,
      locale: r.locale,
      modelName: r.modelName,
      promptVersion: r.promptVersion,
      experimentKey: r.experimentKey,
      variantKey: r.variantKey,
      userQuestion: r.userQuestion,
      aiResponse: r.aiResponse,
      relevanceScore: r.relevanceScore,
      hallucinationRiskScore: r.hallucinationRiskScore,
      latestThumb: r.latestThumb,
      latestRatingScore: r.latestRatingScore,
      latestPrimaryReason: r.latestPrimaryReason,
    }));

    const response: WorstResponsesApiResponse = {
      items,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Error fetching worst responses:", error);

    return NextResponse.json(
      {
        error: "Failed to fetch worst responses",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// CORS and OPTIONS Handler
// CORSとOPTIONSハンドラ
// ============================================================================

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
