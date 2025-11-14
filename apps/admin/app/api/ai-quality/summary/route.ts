/**
 * Admin API - AI Quality Summary
 * 管理API - AI品質サマリー
 *
 * GET endpoint to fetch quality metrics and analytics
 * 品質メトリクスと分析を取得するGETエンドポイント
 */

import { NextRequest, NextResponse } from "next/server";
import {
  fetchAiQualitySummary,
  type AiQualitySummaryQuery,
} from "@gappy/db/aiQuality";

// ============================================================================
// GET Handler
// GETハンドラ
// ============================================================================

/**
 * Fetch AI quality summary
 * AI品質サマリーを取得
 *
 * Query parameters:
 * クエリパラメータ：
 * - from: ISO date string (required) - 開始日（必須）
 * - to: ISO date string (required) - 終了日（必須）
 * - surface: Filter by surface (optional) - サーフェスでフィルター（オプション）
 * - requestType: Filter by request type (optional) - リクエストタイプでフィルター（オプション）
 * - experimentKey: Filter by experiment (optional) - 実験でフィルター（オプション）
 *
 * Response includes:
 * レスポンスに含まれるもの：
 * - Total response counts and feedback metrics
 * - Average quality scores
 * - Issue rates (low relevance, hallucination risk, etc.)
 * - Optional breakdown by experiment variant
 *
 * Example:
 * GET /api/ai-quality/summary?from=2025-01-01&to=2025-01-31&surface=chat_entry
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
    const requestType = searchParams.get("requestType") || undefined;
    const experimentKey = searchParams.get("experimentKey") || undefined;

    // Build query
    // クエリを構築
    const query: AiQualitySummaryQuery = {
      from,
      to,
      surface,
      requestType,
      experimentKey,
    };

    // Fetch summary
    // サマリーを取得
    const summary = await fetchAiQualitySummary(query);

    // Build response
    // レスポンスを構築
    const response = {
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
      },
      surface,
      requestType,
      experimentKey,
      summary,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Error fetching AI quality summary:", error);

    return NextResponse.json(
      {
        error: "Failed to fetch quality summary",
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
