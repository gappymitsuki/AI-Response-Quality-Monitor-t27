/**
 * AI Quality Monitor - Core Logic
 * AI品質モニタリング - コアロジック
 *
 * This module provides heuristic-based quality scoring for AI responses.
 * No external LLM calls are made; all evaluations are deterministic.
 *
 * このモジュールはAI応答のヒューリスティックベースの品質スコアリングを提供します。
 * 外部LLM呼び出しは一切行わず、すべての評価は決定論的です。
 */

import { createHash } from "crypto";

// ============================================================================
// Types and Constants
// 型定義と定数
// ============================================================================

export type AiSurface =
  | "chat_entry"
  | "quiz_result"
  | "partner_widget"
  | "b2b_console";

export type AiRequestType =
  | "GAPTIME_RECOMMEND"
  | "QNA"
  | "TRAVEL_STYLE_EXPLAIN"
  | "B2B_METRICS_EXPLAIN"
  | "OTHER";

export interface AiQualityInput {
  locale?: string | null;
  userQuestion?: string | null;
  aiResponse?: string | null;
}

export interface AiQualitySignals {
  relevanceScore: number; // 0–1: overlap between question and answer
  genericnessScore: number; // 0–1: higher = more generic
  hallucinationRiskScore: number; // 0–1: higher = more suspected risk
  languageMismatch: boolean; // locale vs content language mismatch
  flags: string[]; // e.g. ["LOW_RELEVANCE", "MAYBE_HALLUCINATION"]
}

// Common generic phrases that indicate a vague response
// 汎用的な曖昧フレーズのリスト
const GENERIC_PHRASES = [
  "it depends",
  "there are many",
  "various options",
  "you can try",
  "consider",
  "might be",
  "could be",
  "depends on",
  "many things",
  "several ways",
  "いろいろあります",
  "様々な",
  "色々な",
  "場合によります",
  "かもしれません",
];

// ============================================================================
// Utility Functions
// ユーティリティ関数
// ============================================================================

/**
 * Truncate text for logging purposes
 * ログ記録用にテキストを切り詰める
 *
 * @param text - The text to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated text with "…" suffix if needed, or null if no text
 */
export function truncateForLogging(
  text: string | null | undefined,
  maxLength: number
): string | null {
  if (!text || text.trim() === "") {
    return null;
  }

  const trimmed = text.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return trimmed.substring(0, maxLength) + "…";
}

/**
 * Create a stable hash of text for privacy-preserving storage
 * プライバシー保護のためのテキストの安定したハッシュを生成
 *
 * Uses SHA-256 for deterministic hashing
 * SHA-256を使用して決定論的なハッシュを生成
 *
 * @param text - The text to hash
 * @returns Hex-encoded hash or null if no text
 */
export function hashTextForLogging(
  text: string | null | undefined
): string | null {
  if (!text || text.trim() === "") {
    return null;
  }

  return createHash("sha256").update(text.trim()).digest("hex");
}

/**
 * Tokenize text into lowercase words for analysis
 * テキストを小文字単語にトークン化して分析用に処理
 *
 * Simple whitespace and punctuation-based tokenization.
 * Works for both English and Japanese (with some limitations).
 *
 * 単純な空白と句読点ベースのトークン化。
 * 英語と日本語の両方で動作（一部制限あり）。
 */
function tokenize(text: string): string[] {
  if (!text) return [];

  // Remove punctuation and split on whitespace
  // 句読点を削除し、空白で分割
  return text
    .toLowerCase()
    .replace(/[.,!?;:()[\]{}"""'']/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

/**
 * Count unique words in text
 * テキスト内のユニーク単語数をカウント
 */
function countUniqueWords(text: string): number {
  const tokens = tokenize(text);
  return new Set(tokens).size;
}

/**
 * Detect if text is primarily in a specific language
 * テキストが特定の言語であるかを検出
 *
 * Simple heuristic based on character ranges:
 * - Japanese: Has Hiragana, Katakana, or Kanji (U+3000-U+9FFF, U+FF00-U+FFEF)
 * - English/Latin: Mostly ASCII characters (U+0000-U+007F)
 *
 * 文字範囲に基づく単純なヒューリスティック：
 * - 日本語：ひらがな、カタカナ、漢字を含む
 * - 英語/ラテン文字：主にASCII文字
 */
function detectLanguage(text: string): "ja" | "en" | "other" {
  if (!text) return "other";

  const jaChars = text.match(/[\u3000-\u9FFF\uFF00-\uFFEF]/g) || [];
  const asciiChars = text.match(/[\u0000-\u007F]/g) || [];
  const total = text.length;

  const jaRatio = jaChars.length / total;
  const asciiRatio = asciiChars.length / total;

  if (jaRatio > 0.3) return "ja";
  if (asciiRatio > 0.8) return "en";
  return "other";
}

// ============================================================================
// Quality Signal Computation
// 品質シグナル計算
// ============================================================================

/**
 * Compute relevance score between question and answer
 * 質問と回答の関連度スコアを計算
 *
 * Uses token overlap as a simple relevance proxy:
 * - High overlap = answer likely addresses the question
 * - Low overlap = answer may be off-topic
 *
 * トークンの重複を関連度の単純なプロキシとして使用：
 * - 高い重複 = 回答が質問に対応している可能性が高い
 * - 低い重複 = 回答がトピック外れの可能性
 *
 * @returns Score from 0 to 1 (1 = perfect overlap)
 */
function computeRelevanceScore(
  question: string | null | undefined,
  answer: string | null | undefined
): number {
  if (!question || !answer) return 0;

  const questionTokens = new Set(tokenize(question));
  const answerTokens = new Set(tokenize(answer));

  if (questionTokens.size === 0) return 0;

  // Count how many question tokens appear in the answer
  // 質問トークンのうち回答に出現するものをカウント
  let overlap = 0;
  questionTokens.forEach((token) => {
    if (answerTokens.has(token)) {
      overlap++;
    }
  });

  const score = overlap / Math.max(1, questionTokens.size);
  return Math.min(1, Math.max(0, score));
}

/**
 * Compute genericness score
 * 汎用性スコアを計算
 *
 * Higher score means more generic/vague response:
 * - Contains many generic phrases
 * - Low unique word count relative to length
 * - Very short but non-specific
 *
 * 高いスコアは汎用的/曖昧な応答を意味：
 * - 多くの汎用フレーズを含む
 * - 長さに対してユニーク単語数が少ない
 * - 非常に短いが具体性がない
 *
 * @returns Score from 0 to 1 (1 = very generic)
 */
function computeGenericnessScore(
  answer: string | null | undefined
): number {
  if (!answer) return 1; // No answer = maximum genericness

  const lowerAnswer = answer.toLowerCase();

  // Count generic phrases
  // 汎用フレーズをカウント
  let genericPhraseCount = 0;
  GENERIC_PHRASES.forEach((phrase) => {
    if (lowerAnswer.includes(phrase)) {
      genericPhraseCount++;
    }
  });

  // Compute unique word ratio
  // ユニーク単語比率を計算
  const tokens = tokenize(answer);
  const uniqueWords = countUniqueWords(answer);
  const uniqueRatio = tokens.length > 0 ? uniqueWords / tokens.length : 0;

  // Short answers with low unique ratio are generic
  // 短い回答でユニーク比率が低い場合は汎用的
  const lengthPenalty = tokens.length < 20 ? 0.3 : 0;

  // Combine signals
  // シグナルを統合
  const genericPhraseFactor = Math.min(0.5, genericPhraseCount * 0.15);
  const uniqueWordFactor = Math.max(0, 0.5 - uniqueRatio);

  const score = genericPhraseFactor + uniqueWordFactor + lengthPenalty;
  return Math.min(1, Math.max(0, score));
}

/**
 * Compute hallucination risk score (heuristic)
 * ハルシネーションリスクスコアを計算（ヒューリスティック）
 *
 * WARNING: This is a rough approximation and cannot truly detect hallucinations.
 * 注意：これは大まかな近似であり、真のハルシネーションを検出することはできません。
 *
 * Risk factors:
 * - Low relevance to question + long answer = higher risk
 * - Many numeric values not in question = potential fabrication
 * - Many proper nouns not in question = potential fake names/places
 *
 * リスク要因：
 * - 質問との関連度が低く回答が長い = 高リスク
 * - 質問にない数値が多い = 捏造の可能性
 * - 質問にない固有名詞が多い = 偽名/場所の可能性
 *
 * @returns Score from 0 to 1 (1 = high risk)
 */
function computeHallucinationRiskScore(
  question: string | null | undefined,
  answer: string | null | undefined,
  relevanceScore: number
): number {
  if (!answer) return 0;
  if (!question) return 0.3; // Slight risk without context

  const answerTokens = tokenize(answer);
  const questionLower = question.toLowerCase();
  const answerLower = answer.toLowerCase();

  // Factor 1: Low relevance + long answer
  // 要因1：低関連度 + 長い回答
  const lengthFactor =
    relevanceScore < 0.3 && answerTokens.length > 50 ? 0.4 : 0;

  // Factor 2: Numbers in answer not in question
  // 要因2：質問にない数値が回答に含まれる
  const numberMatches = answer.match(/\d+/g) || [];
  let unmatchedNumbers = 0;
  numberMatches.forEach((num) => {
    if (!questionLower.includes(num)) {
      unmatchedNumbers++;
    }
  });
  const numberFactor = Math.min(0.3, unmatchedNumbers * 0.1);

  // Factor 3: Capitalized words (potential proper nouns) not in question
  // 要因3：質問にない大文字単語（固有名詞の可能性）
  const capitalizedWords = answer.match(/\b[A-Z][a-z]+/g) || [];
  let unmatchedProperNouns = 0;
  capitalizedWords.forEach((word) => {
    if (!questionLower.includes(word.toLowerCase())) {
      unmatchedProperNouns++;
    }
  });
  const properNounFactor = Math.min(0.3, unmatchedProperNouns * 0.05);

  const score = lengthFactor + numberFactor + properNounFactor;
  return Math.min(1, Math.max(0, score));
}

/**
 * Detect language mismatch between locale and content
 * ロケールとコンテンツの言語不一致を検出
 *
 * Returns true if expected locale doesn't match detected language.
 * For example: locale is "ja" but content is mostly English.
 *
 * 期待されるロケールと検出された言語が一致しない場合trueを返す。
 * 例：ロケールが"ja"だがコンテンツが主に英語。
 */
function detectLanguageMismatch(
  locale: string | null | undefined,
  answer: string | null | undefined
): boolean {
  if (!locale || !answer) return false;

  const detectedLang = detectLanguage(answer);

  // Check for common mismatches
  // 一般的な不一致をチェック
  if (locale === "ja" && detectedLang === "en") return true;
  if (locale === "en" && detectedLang === "ja") return true;
  if (locale === "zh" && detectedLang === "en") return true;

  return false;
}

/**
 * Main function: Compute all quality signals for an AI response
 * メイン関数：AI応答のすべての品質シグナルを計算
 *
 * This is the primary entry point for quality evaluation.
 * All scores are deterministic and based on text heuristics.
 *
 * これは品質評価の主要エントリーポイントです。
 * すべてのスコアは決定論的でテキストヒューリスティックに基づきます。
 */
export function computeQualitySignals(
  input: AiQualityInput
): AiQualitySignals {
  const { locale, userQuestion, aiResponse } = input;

  // Compute individual scores
  // 個別スコアを計算
  const relevanceScore = computeRelevanceScore(userQuestion, aiResponse);
  const genericnessScore = computeGenericnessScore(aiResponse);
  const hallucinationRiskScore = computeHallucinationRiskScore(
    userQuestion,
    aiResponse,
    relevanceScore
  );
  const languageMismatch = detectLanguageMismatch(locale, aiResponse);

  // Generate flags based on thresholds
  // 閾値に基づいてフラグを生成
  const flags: string[] = [];
  if (relevanceScore < 0.3) {
    flags.push("LOW_RELEVANCE");
  }
  if (genericnessScore > 0.7) {
    flags.push("VERY_GENERIC");
  }
  if (hallucinationRiskScore > 0.7) {
    flags.push("MAYBE_HALLUCINATION");
  }
  if (languageMismatch) {
    flags.push("LANGUAGE_MISMATCH");
  }

  return {
    relevanceScore,
    genericnessScore,
    hallucinationRiskScore,
    languageMismatch,
    flags,
  };
}
