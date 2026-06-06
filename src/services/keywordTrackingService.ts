import rankTracker from "./rankTrackerService";

interface KeywordTrackingResult {
  data?: {
    totalResultsScanned: number;
    position: number;
    title: string;
    snippet: string;
    page: number;
    competitors: { url: string; domain: string; title: string; snippet: string; position?: number; page?: number }[];
  };
  success: boolean;
  error?: string;
}

interface TrackingProps {
    userId?: string;
    keyword: string;
    url: string;
    domain: string;
    status?: string;
}

export interface KeywordTracking extends TrackingProps {
    keyword: string;
    domain: string;
    currentPosition?: number | null;
    currentPage?: number | null;
    competitors?: { url: string; domain: string; title: string; snippet: string; position?: number; page?: number }[];
    lastChecked?: Date | null;
    status?: "pending" | "checking" | "in_progress" | "completed" | "failed";
    positionChange?: number | null;
    bestPosition?: number | null;
    save: () => Promise<any>;
    rankHistory?: { date: Date; position?: number | null; page?: number | null; title: string; snippet: string }[];
}

const keywordTracker = async (tracking: {
  keyword: string;
  domain: string;
  currentPosition?: number | null;
  currentPage?: number | null;
  competitors?: { url: string; domain: string; title: string; snippet: string; position?: number; page?: number }[];
  lastChecked?: Date | null;
  status?: "pending" | "checking" | "in_progress" | "completed" | "failed";
  positionChange?: number | null;
  bestPosition?: number | null;
  save: () => Promise<any>;
  rankHistory?: { date: Date; position?: number | null; page?: number | null; title: string; snippet: string }[];
}) => {
  try {
    let result: KeywordTrackingResult | undefined;
    // Try upto 2 times for reliability
    for (let attempt = 1; attempt <= 2; attempt++) {
      result = await rankTracker(tracking.keyword as string, tracking.domain as string);
      if (result?.success === undefined) return { success: false, error: "Rank tracker did not return a valid response" };
      if (result.success && (result.data?.totalResultsScanned as number) > 0)
        break;
      if (attempt < 2)
        await new Promise((r) => setTimeout(r, result?.success ? 3000 : 5000));
    }
    if (result?.success) {
        const prev = tracking.currentPosition;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        tracking.currentPosition = result?.data?.position;
        tracking.currentPage = result?.data?.page;
        tracking.competitors = result?.data?.competitors;
        tracking.lastChecked = new Date();
        tracking.status = "completed";

        // Update stats
        tracking.positionChange = prev && result?.data?.position ? prev - result?.data?.position : 0;
        if (result?.data?.position && (!tracking.bestPosition || result.data.position < tracking.bestPosition)) {
            tracking.bestPosition = result.data.position;
        }

        // Update history
        const historyEntry = {
            date: today,
            position: result?.data?.position as number,
            page: result?.data?.page as number,
            title: result?.data?.title as string,
            snippet: result?.data?.snippet as string
        }
        const idx = tracking.rankHistory?.findIndex((h) => h.date.toDateString() === today.toDateString());
        if (idx !== undefined && idx >= 0 && tracking.rankHistory) tracking.rankHistory[idx] = historyEntry;
        else tracking.rankHistory?.push(historyEntry);
    } else {
        tracking.status = "failed";
    }
    await tracking.save();
    return result;
  } catch (error) {
    console.error("Keyword Tracking Error:", error);
    tracking.status = "failed";
    await tracking.save().catch(() => {});
    return {
        success: false,
        error: error instanceof Error ? error.message : String(error)
    }
  }
};

export default keywordTracker;