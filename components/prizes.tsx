import type { PrizesConfig } from "@/lib/types";

export function Prizes({ prizes }: { prizes: PrizesConfig }) {
  if (!prizes.enabled) return null;
  return (
    <section className="card prizes" aria-labelledby="prizes-title">
      <h2 id="prizes-title">{prizes.title}</h2>
      {prizes.description ? <p>{prizes.description}</p> : null}
      <ul>
        {prizes.tiers.map((tier) => (
          <li key={`${tier.rank}-${tier.reward}`}>
            <span>Rank {tier.rank}</span>
            <b>{tier.reward}</b>
          </li>
        ))}
      </ul>
      {prizes.terms ? <p className="terms">{prizes.terms}</p> : null}
    </section>
  );
}
