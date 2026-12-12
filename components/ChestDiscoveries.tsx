import React, { useState } from "react";
import type { Wallet } from "../gameplay/levelRewards";
import {
  DISCOVERIES,
  JOURNAL_PAGES,
  BOOST_IDS,
  STYLE_IDS,
  HOLIDAY_GIFT_IDS,
  type DiscoveryAction,
  type DiscoveryId
} from "../gameplay/chestDiscoveries";
import { COLLECTIBLE_CARDS, isHolidayCard } from "../gameplay/collectibleCards";
import { SHOP_ITEMS, isSupply } from "../gameplay/shopCatalog";
export default function ChestDiscoveries({
  wallet,
  onRedeem
}: {
  wallet: Wallet;
  onRedeem: (action: DiscoveryAction) => boolean;
}) {
  const [choices, setChoices] = useState<Partial<Record<DiscoveryId, string>>>({});
  const stats = wallet.pending?.campaign.stats;
  const active = stats?.chestBoosts?.level === stats?.level ? stats?.chestBoosts?.active : [];
  return (
    <section aria-label="Chest bonuses">
      <h2>Chest bonuses</h2>
      {Boolean(active?.length) && (
        <p role="status">
          Ready for your next stage:{" "}
          {active!.map((id) => DISCOVERIES.find((d) => d.id === id)!.name).join(", ")}.
        </p>
      )}
      <div className="chest-discovery-grid">
        {STYLE_IDS.filter((id) => wallet.chestStyles?.[id]).map((id) => (
          <article key={id}>
            <img src={`/workshop/bonuses-v1/${id}.webp`} width="96" height="96" alt="" />
            <h3>{DISCOVERIES.find((d) => d.id === id)!.name}</h3>
            <button
              type="button"
              aria-pressed={Boolean(wallet.enabledChestStyles?.[id])}
              onClick={() => onRedeem({ id, choice: "", toggle: true })}
            >
              {wallet.enabledChestStyles?.[id] ? "Remove" : "Equip"}{" "}
              {DISCOVERIES.find((d) => d.id === id)!.name}
            </button>
          </article>
        ))}
      </div>
      <div className="chest-discovery-grid">
        {DISCOVERIES.filter((b) => (wallet.discoveries?.[b.id] ?? 0) > 0).map((b) => {
          const boost =
            BOOST_IDS.some((id) => id === b.id) ||
            b.id === "treasure-key" ||
            b.id === "arena-key" ||
            b.id === "holiday-chronicle" ||
            HOLIDAY_GIFT_IDS.some((g) => g === b.id) ||
            STYLE_IDS.some((s) => s === b.id);
          const options = boost
            ? [
                {
                  id: "activate",
                  name: STYLE_IDS.some((s) => s === b.id)
                    ? "Add to permanent collection"
                    : b.id === "holiday-chronicle"
                      ? "Add North Pole dispatch to journal"
                      : HOLIDAY_GIFT_IDS.some((g) => g === b.id)
                        ? "Unwrap holiday gift"
                        : b.id.endsWith("-key")
                          ? "Enter optional challenge"
                          : "Activate for next ground stage"
                }
              ]
            : b.id === "collector-ticket"
              ? COLLECTIBLE_CARDS.filter((c) => !isHolidayCard(c.id) && !wallet.cards.includes(c.id))
              : b.id === "supply-ticket"
                ? SHOP_ITEMS.filter((c) => isSupply(c.id) && (wallet.inventory[c.id] ?? 0) < 999)
                : JOURNAL_PAGES.filter(
                    (c) => !("holidayOnly" in c && c.holidayOnly) && !wallet.journalPages?.includes(c.id)
                  ).map((c) => ({
                    ...c,
                    name: c.title
                  }));
          const selected = options.find((c) => c.id === choices[b.id])?.id ?? options[0]?.id ?? "";
          return (
            <article key={b.id}>
              <img src={`/workshop/bonuses-v1/${b.id}.webp`} width="96" height="96" alt="" />
              <h3>
                {b.name} × {wallet.discoveries?.[b.id]}
              </h3>
              <p>{b.description}</p>
              <label>
                Choose reward
                <select
                  aria-label={`${b.name} reward`}
                  value={selected}
                  onChange={(e) => setChoices({ ...choices, [b.id]: e.target.value })}
                >
                  {options.map((o) => (
                    <option value={o.id} key={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!selected}
                onClick={() => onRedeem({ id: b.id, choice: selected })}
              >
                Redeem {b.name}
              </button>
              {!selected && (
                <p>Everything in this collection is already yours. Your ticket stays saved.</p>
              )}
            </article>
          );
        })}
      </div>
      {!DISCOVERIES.some((b) => (wallet.discoveries?.[b.id] ?? 0) > 0) && (
        <p>
          Boosts, accessories, keys, choice tickets and journal pages found in chests appear here.
        </p>
      )}
      {JOURNAL_PAGES.filter((p) => wallet.journalPages?.includes(p.id)).map((p) => (
        <details key={p.id}>
          <summary>{p.title}</summary>
          <p>{p.text}</p>
        </details>
      ))}
    </section>
  );
}
