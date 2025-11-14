/**
 * AI Response Quality Monitor Dashboard
 * AI応答品質モニタリングダッシュボード
 *
 * Main admin dashboard for monitoring AI response quality, user satisfaction,
 * hallucination detection, and A/B experiment performance.
 *
 * AI応答品質、ユーザー満足度、ハルシネーション検出、A/B実験パフォーマンスを
 * モニタリングするメイン管理ダッシュボード。
 */

"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
  Badge,
  Button,
  Select,
} from "@gappy/ui";

// ============================================================================
// Types
// 型定義
// ============================================================================

interface QualitySummary {
  totals: {
    responses: number;
    withThumb: number;
    thumbsUp: number;
    thumbsDown: number;
  };
  avgRelevance: number;
  avgHallucinationRisk: number;
  issueRates: {
    lowRelevance: number;
    maybeHallucination: number;
    languageMismatch: number;
  };
  byVariant?: Array<{
    variantKey: string;
    responses: number;
    thumbsUpRate: number;
    avgRelevance: number;
    avgHallucinationRisk: number;
  }>;
}

interface WorstResponse {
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

// ============================================================================
// Utility Functions
// ユーティリティ関数
// ============================================================================

/**
 * Format percentage for display
 * 表示用にパーセンテージをフォーマット
 */
function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/**
 * Format score (0-1) for display
 * 表示用にスコア（0-1）をフォーマット
 */
function formatScore(value: number): string {
  return value.toFixed(3);
}

/**
 * Truncate text for display
 * 表示用にテキストを切り詰め
 */
function truncateText(text: string | null | undefined, maxLength: number): string {
  if (!text) return "—";
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + "…";
}

/**
 * Get date range (last N days)
 * 日付範囲を取得（過去N日間）
 */
function getDateRange(days: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);

  return {
    from: from.toISOString(),
    to: to.toISOString(),
  };
}

// ============================================================================
// Main Dashboard Component
// メインダッシュボードコンポーネント
// ============================================================================

export default function AiQualityDashboard() {
  // State
  const [dateRange, setDateRange] = useState<number>(7); // last 7 days
  const [surface, setSurface] = useState<string>("all");
  const [requestType, setRequestType] = useState<string>("all");
  const [experimentKey, setExperimentKey] = useState<string>("");

  const [summary, setSummary] = useState<QualitySummary | null>(null);
  const [worstResponses, setWorstResponses] = useState<WorstResponse[]>([]);
  const [selectedResponse, setSelectedResponse] = useState<WorstResponse | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch data when filters change
  // フィルターが変更されたときにデータを取得
  useEffect(() => {
    fetchData();
  }, [dateRange, surface, requestType, experimentKey]);

  /**
   * Fetch quality summary and worst responses
   * 品質サマリーと最低応答を取得
   */
  async function fetchData() {
    setLoading(true);
    setError(null);

    try {
      const { from, to } = getDateRange(dateRange);

      // Build query params
      // クエリパラメータを構築
      const summaryParams = new URLSearchParams({
        from,
        to,
      });

      const worstParams = new URLSearchParams({
        from,
        to,
        limit: "50",
      });

      if (surface !== "all") {
        summaryParams.append("surface", surface);
        worstParams.append("surface", surface);
      }

      if (requestType !== "all") {
        summaryParams.append("requestType", requestType);
      }

      if (experimentKey) {
        summaryParams.append("experimentKey", experimentKey);
      }

      // Fetch summary
      // サマリーを取得
      const summaryResponse = await fetch(
        `/api/ai-quality/summary?${summaryParams}`
      );

      if (!summaryResponse.ok) {
        throw new Error("Failed to fetch summary");
      }

      const summaryData = await summaryResponse.json();
      setSummary(summaryData.summary);

      // Fetch worst responses
      // 最低応答を取得
      const worstResponse = await fetch(
        `/api/ai-quality/worst?${worstParams}`
      );

      if (!worstResponse.ok) {
        throw new Error("Failed to fetch worst responses");
      }

      const worstData = await worstResponse.json();
      setWorstResponses(worstData.items);
    } catch (err) {
      console.error("Error fetching data:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // Render: Loading and Error States
  // レンダリング：ローディングとエラー状態
  // ============================================================================

  if (loading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8"></div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <Card>
          <div className="text-red-600">
            <h2 className="text-lg font-semibold mb-2">Error</h2>
            <p>{error}</p>
            <Button onClick={fetchData} className="mt-4">
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  // ============================================================================
  // Render: Main Dashboard
  // レンダリング：メインダッシュボード
  // ============================================================================

  const thumbsUpRate =
    summary.totals.withThumb > 0
      ? (summary.totals.thumbsUp / summary.totals.withThumb) * 100
      : 0;

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          AI Response Quality Monitor
        </h1>
        <p className="text-gray-600">
          Track satisfaction, hallucination risk, and variant performance
          <br />
          AI応答の満足度・誤りリスク・バリアント比較をモニタリングするダッシュボード
        </p>
      </div>

      {/* Filters */}
      <Card className="mb-8">
        <div className="grid grid-cols-4 gap-4">
          <Select
            label="Date Range"
            value={dateRange.toString()}
            onChange={(e) => setDateRange(Number(e.target.value))}
            options={[
              { value: "1", label: "Last 24 hours" },
              { value: "7", label: "Last 7 days" },
              { value: "14", label: "Last 14 days" },
              { value: "30", label: "Last 30 days" },
              { value: "90", label: "Last 90 days" },
            ]}
          />

          <Select
            label="Surface"
            value={surface}
            onChange={(e) => setSurface(e.target.value)}
            options={[
              { value: "all", label: "All Surfaces" },
              { value: "chat_entry", label: "Chat Entry" },
              { value: "quiz_result", label: "Quiz Result" },
              { value: "partner_widget", label: "Partner Widget" },
              { value: "b2b_console", label: "B2B Console" },
            ]}
          />

          <Select
            label="Request Type"
            value={requestType}
            onChange={(e) => setRequestType(e.target.value)}
            options={[
              { value: "all", label: "All Types" },
              { value: "GAPTIME_RECOMMEND", label: "Gap-time Recommend" },
              { value: "QNA", label: "Q&A" },
              { value: "TRAVEL_STYLE_EXPLAIN", label: "Travel Style" },
              { value: "B2B_METRICS_EXPLAIN", label: "B2B Metrics" },
            ]}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Experiment Key
            </label>
            <input
              type="text"
              value={experimentKey}
              onChange={(e) => setExperimentKey(e.target.value)}
              placeholder="e.g., chat_v1_vs_v2"
              className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>
        </div>
      </Card>

      {/* Overview Cards */}
      <div className="grid grid-cols-4 gap-6 mb-8">
        <Card>
          <div className="text-gray-500 text-sm mb-1">Total AI Responses</div>
          <div className="text-3xl font-bold text-gray-900">
            {summary.totals.responses.toLocaleString()}
          </div>
          <div className="text-gray-400 text-xs mt-1">
            {summary.totals.withThumb} with feedback
          </div>
        </Card>

        <Card>
          <div className="text-gray-500 text-sm mb-1">Thumbs Up Rate</div>
          <div className="text-3xl font-bold text-green-600">
            {formatPercent(thumbsUpRate)}
          </div>
          <div className="text-gray-400 text-xs mt-1">
            {summary.totals.thumbsUp} up / {summary.totals.thumbsDown} down
          </div>
        </Card>

        <Card>
          <div className="text-gray-500 text-sm mb-1">Avg Relevance Score</div>
          <div className="text-3xl font-bold text-blue-600">
            {formatScore(summary.avgRelevance)}
          </div>
          <div className="text-gray-400 text-xs mt-1">0 = low, 1 = high</div>
        </Card>

        <Card>
          <div className="text-gray-500 text-sm mb-1">
            Suspected Hallucination Rate
          </div>
          <div className="text-3xl font-bold text-red-600">
            {formatPercent(summary.issueRates.maybeHallucination)}
          </div>
          <div className="text-gray-400 text-xs mt-1">
            Heuristic detection
          </div>
        </Card>
      </div>

      {/* Variant Comparison (if experiment selected) */}
      {summary.byVariant && summary.byVariant.length > 0 && (
        <Card className="mb-8" title="Variant Comparison">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Variant</TableHeader>
                <TableHeader>Responses</TableHeader>
                <TableHeader>Thumbs Up Rate</TableHeader>
                <TableHeader>Avg Relevance</TableHeader>
                <TableHeader>Hallucination Risk</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {summary.byVariant.map((variant) => (
                <TableRow key={variant.variantKey}>
                  <TableCell>
                    <Badge variant="info">{variant.variantKey}</Badge>
                  </TableCell>
                  <TableCell>{variant.responses}</TableCell>
                  <TableCell>
                    <span className="font-semibold text-green-600">
                      {formatPercent(variant.thumbsUpRate)}
                    </span>
                  </TableCell>
                  <TableCell>{formatScore(variant.avgRelevance)}</TableCell>
                  <TableCell>
                    <span
                      className={
                        variant.avgHallucinationRisk > 0.5
                          ? "text-red-600 font-semibold"
                          : "text-gray-600"
                      }
                    >
                      {formatScore(variant.avgHallucinationRisk)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Issue Breakdown */}
      <Card className="mb-8" title="Issue Breakdown">
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Issue Type</TableHeader>
              <TableHeader>Rate</TableHeader>
              <TableHeader>Description</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>
                <Badge variant="warning">Low Relevance</Badge>
              </TableCell>
              <TableCell className="font-semibold">
                {formatPercent(summary.issueRates.lowRelevance)}
              </TableCell>
              <TableCell className="text-gray-600">
                Answer has low overlap with question
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <Badge variant="error">Maybe Hallucination</Badge>
              </TableCell>
              <TableCell className="font-semibold">
                {formatPercent(summary.issueRates.maybeHallucination)}
              </TableCell>
              <TableCell className="text-gray-600">
                Suspected fabricated or incorrect information
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>
                <Badge variant="warning">Language Mismatch</Badge>
              </TableCell>
              <TableCell className="font-semibold">
                {formatPercent(summary.issueRates.languageMismatch)}
              </TableCell>
              <TableCell className="text-gray-600">
                Response language doesn't match locale
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>

      {/* Worst Responses List */}
      <Card title="Worst Responses (For Human Review)">
        <div className="text-sm text-gray-600 mb-4">
          Sorted by: thumbs down → high hallucination risk → low relevance →
          recent
        </div>

        {worstResponses.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            No problematic responses found in this period. Great job! 🎉
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Date</TableHeader>
                <TableHeader>Surface</TableHeader>
                <TableHeader>Question</TableHeader>
                <TableHeader>Response</TableHeader>
                <TableHeader>Relevance</TableHeader>
                <TableHeader>Risk</TableHeader>
                <TableHeader>Feedback</TableHeader>
                <TableHeader>Actions</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {worstResponses.map((response) => (
                <TableRow key={response.id}>
                  <TableCell className="text-gray-500">
                    {new Date(response.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Badge>{response.surface}</Badge>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <div className="text-gray-700">
                      {truncateText(response.userQuestion, 60)}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <div className="text-gray-700">
                      {truncateText(response.aiResponse, 80)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={
                        (response.relevanceScore ?? 0) < 0.3
                          ? "text-red-600 font-semibold"
                          : "text-gray-600"
                      }
                    >
                      {response.relevanceScore
                        ? formatScore(response.relevanceScore)
                        : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={
                        (response.hallucinationRiskScore ?? 0) > 0.7
                          ? "text-red-600 font-semibold"
                          : "text-gray-600"
                      }
                    >
                      {response.hallucinationRiskScore
                        ? formatScore(response.hallucinationRiskScore)
                        : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    {response.latestThumb === "DOWN" && (
                      <Badge variant="error">👎 DOWN</Badge>
                    )}
                    {response.latestThumb === "UP" && (
                      <Badge variant="success">👍 UP</Badge>
                    )}
                    {response.latestPrimaryReason && (
                      <div className="text-xs text-gray-500 mt-1">
                        {response.latestPrimaryReason}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedResponse(response)}
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Detail Modal (Simple) */}
      {selectedResponse && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedResponse(null)}
        >
          <div
            className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold text-gray-900">
                Response Details
              </h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedResponse(null)}
              >
                Close
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-sm font-medium text-gray-500">
                  Response ID
                </div>
                <div className="text-sm font-mono text-gray-700">
                  {selectedResponse.id}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">
                  Metadata
                </div>
                <div className="text-sm text-gray-700 space-y-1">
                  <div>Surface: {selectedResponse.surface}</div>
                  <div>Request Type: {selectedResponse.requestType}</div>
                  <div>Locale: {selectedResponse.locale || "—"}</div>
                  <div>Model: {selectedResponse.modelName || "—"}</div>
                  <div>
                    Prompt Version: {selectedResponse.promptVersion || "—"}
                  </div>
                  {selectedResponse.experimentKey && (
                    <>
                      <div>Experiment: {selectedResponse.experimentKey}</div>
                      <div>Variant: {selectedResponse.variantKey}</div>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500 mb-2">
                  User Question
                </div>
                <div className="bg-gray-50 p-4 rounded border border-gray-200 text-sm">
                  {selectedResponse.userQuestion || "—"}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500 mb-2">
                  AI Response
                </div>
                <div className="bg-gray-50 p-4 rounded border border-gray-200 text-sm">
                  {selectedResponse.aiResponse || "—"}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="text-sm font-medium text-gray-500">
                    Relevance Score
                  </div>
                  <div className="text-lg font-semibold text-gray-900">
                    {selectedResponse.relevanceScore
                      ? formatScore(selectedResponse.relevanceScore)
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-500">
                    Hallucination Risk
                  </div>
                  <div className="text-lg font-semibold text-gray-900">
                    {selectedResponse.hallucinationRiskScore
                      ? formatScore(selectedResponse.hallucinationRiskScore)
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-500">
                    User Feedback
                  </div>
                  <div className="text-lg font-semibold text-gray-900">
                    {selectedResponse.latestThumb || "—"}
                  </div>
                </div>
              </div>

              {selectedResponse.latestPrimaryReason && (
                <div>
                  <div className="text-sm font-medium text-gray-500">
                    Feedback Reason
                  </div>
                  <Badge variant="warning" className="mt-1">
                    {selectedResponse.latestPrimaryReason}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
