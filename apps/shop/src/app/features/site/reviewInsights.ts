import type { Review } from "../../lib/reviews";

export type RatingBucket = {
  star: 5 | 4 | 3 | 2 | 1;
  count: number;
  percent: number;
};

export type RatingHistogram = {
  total: number;
  average: number;
  buckets: RatingBucket[];
};

export type ReviewSort = "featured" | "newest" | "highest" | "lowest" | "helpful";

export type ReviewFilterOptions = {
  star?: number | null;
  verifiedOnly?: boolean;
  sort?: ReviewSort;
};

export type ProductQuestion = {
  id: string;
  bookId: string;
  authorName: string;
  question: string;
  answer?: string;
  answeredAt?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};

/** Computes a 5-to-1 star distribution histogram and average for approved reviews. */
export function ratingHistogram(reviews: Array<Pick<Review, "rating">> | null | undefined): RatingHistogram {
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  let total = 0;
  for (const r of reviews || []) {
    const n = Math.round(Number(r?.rating));
    if (n >= 1 && n <= 5) {
      counts[n as 1 | 2 | 3 | 4 | 5] += 1;
      sum += Number(r.rating);
      total += 1;
    }
  }
  const stars: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
  const buckets: RatingBucket[] = stars.map((star) => ({
    star,
    count: counts[star],
    percent: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
  }));
  return {
    total,
    average: total > 0 ? Math.round((sum / total) * 10) / 10 : 0,
    buckets,
  };
}

export type ReviewWithHelpful = Review & { helpfulCount?: number };

/** Filters by star rating / verified status and sorts cleanly without mutating the source list. */
export function filterAndSortReviews<T extends ReviewWithHelpful>(
  reviews: T[] | null | undefined,
  opts: ReviewFilterOptions = {},
): T[] {
  let list = [...(reviews || [])];
  if (opts.star && opts.star >= 1 && opts.star <= 5) {
    list = list.filter((r) => Math.round(Number(r.rating)) === opts.star);
  }
  if (opts.verifiedOnly) {
    list = list.filter((r) => r.verified === true);
  }
  const sort = opts.sort || "featured";
  list.sort((a, b) => {
    if (sort === "featured") {
      const feat = Number(b.featured === true) - Number(a.featured === true);
      if (feat !== 0) return feat;
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    }
    if (sort === "highest") {
      const diff = Number(b.rating || 0) - Number(a.rating || 0);
      return diff !== 0 ? diff : String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    }
    if (sort === "lowest") {
      const diff = Number(a.rating || 0) - Number(b.rating || 0);
      return diff !== 0 ? diff : String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    }
    if (sort === "helpful") {
      const diff = Number(b.helpfulCount || 0) - Number(a.helpfulCount || 0);
      return diff !== 0 ? diff : String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    }
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
  return list;
}

/** Sorts product questions: answered questions first, then newest. */
export function sortQuestions<T extends Pick<ProductQuestion, "answer" | "createdAt">>(list: T[] | null | undefined): T[] {
  return [...(list || [])].sort((a, b) => {
    const aAns = Number(Boolean(a?.answer && String(a.answer).trim()));
    const bAns = Number(Boolean(b?.answer && String(b.answer).trim()));
    if (bAns !== aAns) return bAns - aAns;
    return String(b?.createdAt || "").localeCompare(String(a?.createdAt || ""));
  });
}
