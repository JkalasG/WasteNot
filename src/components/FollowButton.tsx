import { getTranslations } from "next-intl/server";
import { followSeller } from "@/app/buyer/actions";

/** Followers hear about every new lot of the seller. */
export async function FollowButton({ sellerId, following }: { sellerId: string; following: boolean }) {
  const t = await getTranslations("favorites");

  return (
    <form action={followSeller.bind(null, sellerId, !following)}>
      <button type="submit" aria-pressed={following} className="chip shrink-0 whitespace-nowrap aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white">
        {t(following ? "following" : "follow")}
      </button>
    </form>
  );
}
