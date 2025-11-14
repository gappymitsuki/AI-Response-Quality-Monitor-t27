/**
 * AI Quality Data Access Layer
 * AI品質データアクセス層
 *
 * This module provides high-level functions for:
 * - Logging AI responses with quality signals
 * - Recording user feedback
 * - Querying quality metrics and analytics
 *
 * このモジュールは以下の高レベル関数を提供します：
 * - 品質シグナル付きAI応答のログ記録
 * - ユーザーフィードバックの記録
 * - 品質メトリクスと分析のクエリ
 */

import { prisma } from "./index";
import {
  truncateForLogging,
  hashTextForLogging,
  computeQualitySignals,
} from "@gappy/core";

// ============================================================================
// Types
// 型定義
// ============================================================================

export interface CreateAiResponseLogInput {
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
  aiResponse?: string | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
  latencyMs?: number | null;
}

export interface CreateAiFeedbackInput {
  responseId: string;
  sessionKey?: string | null;
  thumb?: "UP" | "DOWN";
  ratingScore?: number | null;
  primaryReason?: string | null;
  comment?: string | null;
}

export interface AiQualitySummaryQuery {
  from: Date;
  to: Date;
  surface?: string;
  requestType?: string;
  experimentKey?: string;
}

export interface AiQualitySummary {
  totals: {
    responses: number;
    withThumb: number;
    thumbsUp: number;
    thumbsDown: number;
  };
  avgRelevance: number;
  avgHallucinationRisk: number;
  issueRates: {
    lowRelevance: number; // %
    maybeHallucination: number; // %
    languageMismatch: number; // %
  };
  byVariant?: {
    variantKey: string;
    responses: number;
    thumbsUpRate: number;
    avgRelevance: number;
    avgHallucinationRisk: number;
  }[];
}

// ============================================================================
// Response Logging
// 応答ログ記録
// ============================================================================

/**
 * Create an AI response log entry with quality signals
 * 品質シグナル付きのAI応答ログエントリを作成
 *
 * This function:
 * 1. Truncates and hashes content for privacy
 * 2. Computes quality signals automatically
 * 3. Inserts the log into the database
 *
 * この関数は：
 * 1. プライバシーのためにコンテンツを切り詰めてハッシュ化
 * 2. 品質シグナルを自動計算
 * 3. ログをデータベースに挿入
 */
export async function createAiResponseLog(
  input: CreateAiResponseLogInput
) {
  // Truncate content for storage (max lengths)
  // 保存用にコンテンツを切り詰め（最大長）
  const truncatedQuestion = truncateForLogging(input.userQuestion, 500);
  const truncatedResponse = truncateForLogging(input.aiResponse, 2000);

  // Generate privacy hashes
  // プライバシーハッシュを生成
  const questionHash = hashTextForLogging(input.userQuestion);
  const responseHash = hashTextForLogging(input.aiResponse);

  // Compute quality signals
  // 品質シグナルを計算
  const qualitySignals = computeQualitySignals({
    locale: input.locale,
    userQuestion: input.userQuestion,
    aiResponse: input.aiResponse,
  });

  // Insert into database
  // データベースに挿入
  const log = await prisma.aiResponseLog.create({
    data: {
      sessionKey: input.sessionKey,
      userId: input.userId,
      surface: input.surface,
      requestType: input.requestType,
      locale: input.locale,
      partnerId: input.partnerId,
      modelName: input.modelName,
      promptVersion: input.promptVersion,
      experimentKey: input.experimentKey,
      variantKey: input.variantKey,
      userQuestion: truncatedQuestion,
      aiResponse: truncatedResponse,
      userQuestionHash: questionHash,
      aiResponseHash: responseHash,
      promptTokens: input.promptTokens,
      completionTokens: input.completionTokens,
      latencyMs: input.latencyMs,
      relevanceScore: qualitySignals.relevanceScore,
      genericnessScore: qualitySignals.genericnessScore,
      hallucinationRiskScore: qualitySignals.hallucinationRiskScore,
      languageMismatch: qualitySignals.languageMismatch,
      flags: qualitySignals.flags,
    },
  });

  return log;
}

// ============================================================================
// Feedback Recording
// フィードバック記録
// ============================================================================

/**
 * Create a feedback event and update the parent response log
 * フィードバックイベントを作成し、親応答ログを更新
 *
 * This function:
 * 1. Inserts a new feedback event
 * 2. Updates the response log with latest feedback data
 *
 * この関数は：
 * 1. 新しいフィードバックイベントを挿入
 * 2. 最新のフィードバックデータで応答ログを更新
 */
export async function createAiFeedbackEvent(
  input: CreateAiFeedbackInput
) {
  // Determine feedback type
  // フィードバックタイプを決定
  let feedbackType = "COMMENT";
  if (input.thumb) feedbackType = "THUMB";
  else if (input.ratingScore !== null && input.ratingScore !== undefined)
    feedbackType = "RATING";
  else if (input.primaryReason) feedbackType = "TAG";

  // Create feedback event
  // フィードバックイベントを作成
  const feedback = await prisma.aiFeedbackEvent.create({
    data: {
      responseId: input.responseId,
      sessionKey: input.sessionKey,
      feedbackType,
      thumb: input.thumb,
      ratingScore: input.ratingScore,
      primaryReason: input.primaryReason,
      comment: truncateForLogging(input.comment, 500),
    },
  });

  // Update parent response log with latest feedback
  // 最新のフィードバックで親応答ログを更新
  await prisma.aiResponseLog.update({
    where: { id: input.responseId },
    data: {
      latestThumb: input.thumb ?? undefined,
      latestRatingScore: input.ratingScore ?? undefined,
      latestPrimaryReason: input.primaryReason ?? undefined,
    },
  });

  return feedback;
}

// ============================================================================
// Analytics Queries
// 分析クエリ
// ============================================================================

/**
 * Fetch AI quality summary for a given time period and filters
 * 指定された期間とフィルターのAI品質サマリーを取得
 *
 * Computes:
 * - Total response counts and feedback metrics
 * - Average quality scores
 * - Issue rates (low relevance, hallucination risk, etc.)
 * - Optional breakdown by experiment variant
 *
 * 計算内容：
 * - 総応答数とフィードバックメトリクス
 * - 平均品質スコア
 * - 問題発生率（低関連度、ハルシネーションリスクなど）
 * - オプションで実験バリアントごとの内訳
 */
export async function fetchAiQualitySummary(
  query: AiQualitySummaryQuery
): Promise<AiQualitySummary> {
  // Build where clause
  // where句を構築
  const where: any = {
    createdAt: {
      gte: query.from,
      lte: query.to,
    },
  };

  if (query.surface) {
    where.surface = query.surface;
  }

  if (query.requestType) {
    where.requestType = query.requestType;
  }

  if (query.experimentKey) {
    where.experimentKey = query.experimentKey;
  }

  // Fetch all matching logs
  // マッチするすべてのログを取得
  const logs = await prisma.aiResponseLog.findMany({
    where,
    select: {
      id: true,
      latestThumb: true,
      relevanceScore: true,
      hallucinationRiskScore: true,
      languageMismatch: true,
      flags: true,
      variantKey: true,
    },
  });

  // Compute totals
  // 合計を計算
  const totals = {
    responses: logs.length,
    withThumb: logs.filter((l) => l.latestThumb).length,
    thumbsUp: logs.filter((l) => l.latestThumb === "UP").length,
    thumbsDown: logs.filter((l) => l.latestThumb === "DOWN").length,
  };

  // Compute average scores
  // 平均スコアを計算
  const relevanceScores = logs
    .filter((l) => l.relevanceScore !== null)
    .map((l) => l.relevanceScore!);
  const hallucinationScores = logs
    .filter((l) => l.hallucinationRiskScore !== null)
    .map((l) => l.hallucinationRiskScore!);

  const avgRelevance =
    relevanceScores.length > 0
      ? relevanceScores.reduce((a, b) => a + b, 0) / relevanceScores.length
      : 0;

  const avgHallucinationRisk =
    hallucinationScores.length > 0
      ? hallucinationScores.reduce((a, b) => a + b, 0) /
        hallucinationScores.length
      : 0;

  // Compute issue rates
  // 問題発生率を計算
  const lowRelevanceCount = logs.filter((l) => {
    const flags = l.flags as any;
    return Array.isArray(flags) && flags.includes("LOW_RELEVANCE");
  }).length;

  const maybeHallucinationCount = logs.filter((l) => {
    const flags = l.flags as any;
    return Array.isArray(flags) && flags.includes("MAYBE_HALLUCINATION");
  }).length;

  const languageMismatchCount = logs.filter(
    (l) => l.languageMismatch === true
  ).length;

  const issueRates = {
    lowRelevance:
      totals.responses > 0 ? (lowRelevanceCount / totals.responses) * 100 : 0,
    maybeHallucination:
      totals.responses > 0
        ? (maybeHallucinationCount / totals.responses) * 100
        : 0,
    languageMismatch:
      totals.responses > 0
        ? (languageMismatchCount / totals.responses) * 100
        : 0,
  };

  // Compute per-variant metrics if experiment key is specified
  // 実験キーが指定されている場合、バリアントごとのメトリクスを計算
  let byVariant: AiQualitySummary["byVariant"] = undefined;

  if (query.experimentKey) {
    const variantGroups = new Map<string, typeof logs>();

    logs.forEach((log) => {
      if (!log.variantKey) return;
      if (!variantGroups.has(log.variantKey)) {
        variantGroups.set(log.variantKey, []);
      }
      variantGroups.get(log.variantKey)!.push(log);
    });

    byVariant = Array.from(variantGroups.entries()).map(
      ([variantKey, variantLogs]) => {
        const variantThumbsUp = variantLogs.filter(
          (l) => l.latestThumb === "UP"
        ).length;
        const variantWithThumb = variantLogs.filter((l) => l.latestThumb).length;

        const variantRelevanceScores = variantLogs
          .filter((l) => l.relevanceScore !== null)
          .map((l) => l.relevanceScore!);

        const variantHallucinationScores = variantLogs
          .filter((l) => l.hallucinationRiskScore !== null)
          .map((l) => l.hallucinationRiskScore!);

        return {
          variantKey,
          responses: variantLogs.length,
          thumbsUpRate:
            variantWithThumb > 0
              ? (variantThumbsUp / variantWithThumb) * 100
              : 0,
          avgRelevance:
            variantRelevanceScores.length > 0
              ? variantRelevanceScores.reduce((a, b) => a + b, 0) /
                variantRelevanceScores.length
              : 0,
          avgHallucinationRisk:
            variantHallucinationScores.length > 0
              ? variantHallucinationScores.reduce((a, b) => a + b, 0) /
                variantHallucinationScores.length
              : 0,
        };
      }
    );
  }

  return {
    totals,
    avgRelevance,
    avgHallucinationRisk,
    issueRates,
    byVariant,
  };
}

/**
 * Fetch worst performing responses for human review
 * 人間によるレビュー用に最低パフォーマンスの応答を取得
 *
 * Sorted by:
 * 1. Thumbs down first
 * 2. High hallucination risk
 * 3. Low relevance
 * 4. Recent first
 *
 * ソート順：
 * 1. 親指ダウンが最優先
 * 2. 高いハルシネーションリスク
 * 3. 低い関連度
 * 4. 最新優先
 */
export async function fetchWorstResponses(params: {
  from: Date;
  to: Date;
  surface?: string;
  limit?: number;
}) {
  const where: any = {
    createdAt: {
      gte: params.from,
      lte: params.to,
    },
  };

  if (params.surface) {
    where.surface = params.surface;
  }

  const limit = params.limit ?? 50;

  // Fetch responses with potential issues
  // 潜在的な問題のある応答を取得
  const responses = await prisma.aiResponseLog.findMany({
    where: {
      ...where,
      OR: [
        { latestThumb: "DOWN" },
        { hallucinationRiskScore: { gte: 0.5 } },
        { relevanceScore: { lte: 0.4 } },
        { languageMismatch: true },
      ],
    },
    orderBy: [
      { latestThumb: "desc" }, // "DOWN" comes before "UP"
      { hallucinationRiskScore: "desc" },
      { relevanceScore: "asc" },
      { createdAt: "desc" },
    ],
    take: limit,
    select: {
      id: true,
      createdAt: true,
      surface: true,
      requestType: true,
      locale: true,
      modelName: true,
      promptVersion: true,
      experimentKey: true,
      variantKey: true,
      userQuestion: true,
      aiResponse: true,
      relevanceScore: true,
      hallucinationRiskScore: true,
      latestThumb: true,
      latestRatingScore: true,
      latestPrimaryReason: true,
    },
  });

  return responses;
}

/**
 * Fetch experiment configurations
 * 実験設定を取得
 */
export async function fetchExperiments(params?: { isActive?: boolean }) {
  const where: any = {};

  if (params?.isActive !== undefined) {
    where.isActive = params.isActive;
  }

  return await prisma.aiExperimentConfig.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Create a new experiment configuration
 * 新しい実験設定を作成
 */
export async function createExperiment(data: {
  key: string;
  surface: string;
  description: string;
  variantAKey: string;
  variantBKey: string;
  variantALabel: string;
  variantBLabel: string;
  trafficSplitA: number;
  trafficSplitB: number;
}) {
  return await prisma.aiExperimentConfig.create({
    data,
  });
}
