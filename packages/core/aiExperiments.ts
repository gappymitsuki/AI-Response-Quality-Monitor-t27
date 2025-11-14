/**
 * AI Experiments - A/B Testing Variant Assignment
 * AI実験 - A/Bテストバリアント割り当て
 *
 * This module handles deterministic assignment of users to experiment variants.
 * Assignment is stable per session when sessionKey is available.
 *
 * このモジュールはユーザーを実験バリアントに決定論的に割り当てます。
 * sessionKeyが利用可能な場合、セッションごとに安定した割り当てになります。
 */

import { createHash } from "crypto";

// ============================================================================
// Types
// 型定義
// ============================================================================

export interface ExperimentContext {
  sessionKey?: string | null;
}

export type VariantKey = "A" | "B";

export interface ExperimentConfig {
  key: string; // Experiment identifier
  variantAKey: VariantKey;
  variantBKey: VariantKey;
  trafficSplitA: number; // 0–1, proportion assigned to variant A
  trafficSplitB: number; // 0–1, proportion assigned to variant B
}

// ============================================================================
// Variant Assignment
// バリアント割り当て
// ============================================================================

/**
 * Generate a stable hash value (0–1) from a string
 * 文字列から安定したハッシュ値（0–1）を生成
 *
 * Uses SHA-256 and converts first 8 bytes to a float in range [0, 1).
 * This ensures consistent assignment for the same input.
 *
 * SHA-256を使用し、最初の8バイトを[0, 1)の範囲のfloatに変換。
 * これにより同じ入力に対して一貫した割り当てが保証されます。
 */
function hashToFloat(input: string): number {
  const hash = createHash("sha256").update(input).digest();

  // Use first 8 bytes as a 64-bit integer
  // 最初の8バイトを64ビット整数として使用
  let value = 0;
  for (let i = 0; i < 8; i++) {
    value = value * 256 + hash[i];
  }

  // Normalize to [0, 1)
  // [0, 1)に正規化
  return (value % 1000000) / 1000000;
}

/**
 * Assign a variant based on experiment config and context
 * 実験設定とコンテキストに基づいてバリアントを割り当てる
 *
 * Assignment strategy:
 * 割り当て戦略：
 *
 * 1. If sessionKey exists, use deterministic hash-based assignment
 *    sessionKeyが存在する場合、決定論的ハッシュベースの割り当てを使用
 *    - Same session always gets same variant
 *    - 同じセッションは常に同じバリアントを取得
 *
 * 2. If no sessionKey, use random assignment
 *    sessionKeyがない場合、ランダム割り当てを使用
 *    - Non-deterministic but respects traffic split
 *    - 非決定論的だがトラフィック分割を尊重
 *
 * Traffic split logic:
 * トラフィック分割ロジック：
 *
 * - Generate a value in [0, 1)
 * - If value < trafficSplitA, assign to variant A
 * - Otherwise assign to variant B
 *
 * Example:
 * - trafficSplitA = 0.5, trafficSplitB = 0.5 → 50/50 split
 * - trafficSplitA = 0.7, trafficSplitB = 0.3 → 70/30 split
 *
 * @param experiment - The experiment configuration
 * @param ctx - Context containing sessionKey if available
 * @returns The assigned variant ("A" or "B")
 */
export function assignVariant(
  experiment: ExperimentConfig,
  ctx: ExperimentContext
): VariantKey {
  let assignmentValue: number;

  if (ctx.sessionKey) {
    // Deterministic assignment based on session
    // セッションに基づく決定論的割り当て
    const hashInput = `${experiment.key}:${ctx.sessionKey}`;
    assignmentValue = hashToFloat(hashInput);
  } else {
    // Random assignment
    // ランダム割り当て
    assignmentValue = Math.random();
  }

  // Assign based on traffic split
  // トラフィック分割に基づいて割り当て
  if (assignmentValue < experiment.trafficSplitA) {
    return experiment.variantAKey;
  } else {
    return experiment.variantBKey;
  }
}

/**
 * Validate experiment configuration
 * 実験設定を検証
 *
 * Ensures that traffic splits are valid (sum ~= 1.0)
 * トラフィック分割が有効であることを確認（合計が約1.0）
 */
export function validateExperimentConfig(
  experiment: ExperimentConfig
): boolean {
  const sum = experiment.trafficSplitA + experiment.trafficSplitB;

  // Allow small floating point error
  // 小さな浮動小数点誤差を許容
  if (Math.abs(sum - 1.0) > 0.01) {
    console.warn(
      `Experiment ${experiment.key}: traffic splits sum to ${sum}, expected ~1.0`
    );
    return false;
  }

  if (
    experiment.trafficSplitA < 0 ||
    experiment.trafficSplitA > 1 ||
    experiment.trafficSplitB < 0 ||
    experiment.trafficSplitB > 1
  ) {
    console.warn(
      `Experiment ${experiment.key}: traffic splits must be in range [0, 1]`
    );
    return false;
  }

  return true;
}

/**
 * Example usage:
 * 使用例：
 *
 * ```typescript
 * const experiment = {
 *   key: "chat_entry_prompt_v1_vs_v2",
 *   variantAKey: "A" as const,
 *   variantBKey: "B" as const,
 *   trafficSplitA: 0.5,
 *   trafficSplitB: 0.5,
 * };
 *
 * const variant = assignVariant(experiment, { sessionKey: "user123" });
 * console.log(`Assigned to variant: ${variant}`);
 * ```
 */
