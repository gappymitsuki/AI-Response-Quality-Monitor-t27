/**
 * AI Quality Client - Client-side Helper
 * AI品質クライアント - クライアントサイドヘルパー
 *
 * Provides client-side functions to:
 * - Log AI responses
 * - Submit user feedback
 *
 * 以下を行うクライアントサイド関数を提供：
 * - AI応答のログ記録
 * - ユーザーフィードバックの送信
 */

// ============================================================================
// Types
// 型定義
// ============================================================================

export interface AiResponseLogRequest {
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

export interface AiFeedbackRequest {
  responseId: string;
  sessionKey?: string | null;
  thumb?: "UP" | "DOWN";
  ratingScore?: number | null;
  primaryReason?: string | null;
  comment?: string | null;
}

// ============================================================================
// API Base URL
// API ベースURL
// ============================================================================

/**
 * Get API base URL
 * API ベースURLを取得
 *
 * In production, this would be your domain.
 * In development, defaults to current origin.
 *
 * 本番環境では独自ドメインになります。
 * 開発環境では現在のオリジンをデフォルトとします。
 */
function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
}

// ============================================================================
// Log AI Response
// AI応答をログ記録
// ============================================================================

/**
 * Log an AI response to the quality monitor
 * AI応答を品質モニターにログ記録
 *
 * This function is fire-and-forget with best-effort delivery.
 * It will not throw errors to the caller to avoid disrupting UX.
 *
 * この関数はベストエフォート配信のファイア＆フォーゲットです。
 * UXを妨げないように、呼び出し元にエラーをスローしません。
 *
 * @param params - AI response data to log
 * @returns The response log ID if successful, null if failed
 *
 * NOTE: This should be called after displaying an AI response to the user.
 * ユーザーにAI応答を表示した後に呼び出す必要があります。
 */
export async function logAiResponse(
  params: AiResponseLogRequest
): Promise<string | null> {
  try {
    const url = `${getApiBaseUrl()}/api/ai-quality/response`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      console.error(
        "Failed to log AI response:",
        response.status,
        await response.text()
      );
      return null;
    }

    const data = await response.json();
    return data.id || null;
  } catch (error) {
    console.error("Error logging AI response:", error);
    return null;
  }
}

// ============================================================================
// Send Feedback
// フィードバックを送信
// ============================================================================

/**
 * Send user feedback for an AI response
 * AI応答に対するユーザーフィードバックを送信
 *
 * This function is fire-and-forget with best-effort delivery.
 * It will not throw errors to the caller to avoid disrupting UX.
 *
 * この関数はベストエフォート配信のファイア＆フォーゲットです。
 * UXを妨げないように、呼び出し元にエラーをスローしません。
 *
 * @param params - Feedback data
 * @returns True if successful, false if failed
 *
 * NOTE: The feedback UI should be lightweight for the user.
 * ユーザー負担を減らすため、ワンクリック＋簡単な理由選択程度にする
 */
export async function sendAiFeedback(
  params: AiFeedbackRequest
): Promise<boolean> {
  try {
    const url = `${getApiBaseUrl()}/api/ai-quality/feedback`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      console.error(
        "Failed to send feedback:",
        response.status,
        await response.text()
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error sending feedback:", error);
    return false;
  }
}

// ============================================================================
// React Hook (Optional)
// Reactフック（オプション）
// ============================================================================

/**
 * React hook for AI quality instrumentation
 * AI品質計装用のReactフック
 *
 * Usage example:
 * 使用例：
 *
 * ```tsx
 * const { logResponse, sendFeedback, responseId } = useAiQuality();
 *
 * // After AI response is displayed:
 * useEffect(() => {
 *   if (aiResponse) {
 *     logResponse({
 *       surface: "chat_entry",
 *       requestType: "GAPTIME_RECOMMEND",
 *       aiResponse: aiResponse,
 *       // ... other fields
 *     });
 *   }
 * }, [aiResponse]);
 *
 * // When user clicks thumbs up:
 * <button onClick={() => sendFeedback({ thumb: "UP" })}>
 *   👍
 * </button>
 * ```
 */
export function useAiQuality() {
  // This would be implemented with React hooks (useState, useCallback, etc.)
  // For now, this is a placeholder to show the intended API
  // これはReactフック（useState、useCallbackなど）で実装されます
  // 今のところ、意図されたAPIを示すプレースホルダーです

  // In a real implementation:
  // 実際の実装では：
  // const [responseId, setResponseId] = useState<string | null>(null);
  //
  // const logResponse = useCallback(async (params) => {
  //   const id = await logAiResponse(params);
  //   setResponseId(id);
  // }, []);
  //
  // const sendFeedback = useCallback(async (params) => {
  //   if (!responseId) return;
  //   await sendAiFeedback({ ...params, responseId });
  // }, [responseId]);
  //
  // return { logResponse, sendFeedback, responseId };

  return {
    logResponse: logAiResponse,
    sendFeedback: (params: Omit<AiFeedbackRequest, "responseId">) =>
      sendAiFeedback(params as AiFeedbackRequest),
    responseId: null,
  };
}

// ============================================================================
// Feedback Reason Options
// フィードバック理由オプション
// ============================================================================

/**
 * Predefined feedback reasons for UI dropdowns
 * UIドロップダウン用の事前定義されたフィードバック理由
 */
export const FEEDBACK_REASONS = [
  { value: "NOT_RELEVANT", label: "Not relevant to my question" },
  { value: "WRONG_INFO", label: "Incorrect information" },
  { value: "HALLUCINATION", label: "Seems made up or fabricated" },
  { value: "BAD_LANGUAGE", label: "Language or translation issue" },
  { value: "TOO_GENERIC", label: "Too generic or vague" },
  { value: "TOO_SLOW", label: "Response was too slow" },
  { value: "INAPPROPRIATE", label: "Inappropriate content" },
  { value: "OTHER", label: "Other reason" },
] as const;

/**
 * Japanese translations for feedback reasons
 * フィードバック理由の日本語翻訳
 */
export const FEEDBACK_REASONS_JA = [
  { value: "NOT_RELEVANT", label: "質問に関連していない" },
  { value: "WRONG_INFO", label: "情報が間違っている" },
  { value: "HALLUCINATION", label: "作り話のようだ" },
  { value: "BAD_LANGUAGE", label: "言語や翻訳の問題" },
  { value: "TOO_GENERIC", label: "一般的すぎる・曖昧" },
  { value: "TOO_SLOW", label: "応答が遅すぎた" },
  { value: "INAPPROPRIATE", label: "不適切な内容" },
  { value: "OTHER", label: "その他" },
] as const;
