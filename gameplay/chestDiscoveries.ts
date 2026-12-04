import { restoreChallenge } from "./chestChallenges";
import type { Wallet } from "./levelRewards";
import { COLLECTIBLE_CARDS, isCardId } from "./collectibleCards";
import { SHOP_ITEMS, isSupply } from "./shopCatalog";

export const JOURNAL_PAGES = [
  {
    id: "xgod",
    title: "X God · The Flame Sword",
    text: "X God carries the lime spikes, crossed eyes and stitched smile. His journey through the Scratch leads to the Flame Sword."
  },
  {
    id: "killer_kai",
    title: "Killer Kai · The Cannoneer",
    text: "An Earthior schoolmate with a built-in cannon, Kai combines blue armor and engineering with the electrical force of Thunderfall."
  },
  {
    id: "zgod",
    title: "Z-God · Little Sister, Star Power",
    text: "X God’s little sister wears her pink bow and star proudly. Star Power makes her invincible, and her attacks defeat enemies in one hit."
  },
  {
    id: "killer_klause",
    title: "Killer Klause · A Light at the North Pole",
    text: "A Navy SEAL medic before Earthior fell, Klause survived the Void and reached Santa’s shattered workshop. Santa’s hat gave him its power. He helped the surviving elves and joined X God’s crew."
  },
  {
    id: "ezra",
    title: "Ezra · Hellfire Warrior",
    text: "Living flame, volcanic armor and molten cracks mark Ezra’s silhouette. The Hellfire Core and Hellfire Pillar give his fire a presence all its own."
  }
] as const;
export const BOOST_IDS = [
  "loot-magnet",
  "gold-rush",
  "quick-reload",
  "ricochet-rounds",
  "piercing-rounds",
  "chain-lightning"
] as const;
export type ChestBoostId = (typeof BOOST_IDS)[number];
export const MOD_IDS = ["ricochet-rounds", "piercing-rounds", "chain-lightning"] as const;
export const STYLE_IDS = [
  "hero-costume",
  "elf-outfits",
  "victory-pose",
  "buddy-accessory"
] as const;
export type GroundChestStyle = (typeof STYLE_IDS)[number];
export const DISCOVERIES = [
  {
    id: "hero-costume",
    name: "Star Cape",
    value: 650,
    description:
      "Permanent navy-and-gold cape for normal ground movement. Equip or remove it in your bonus collection."
  },
  {
    id: "elf-outfits",
    name: "Elf Adventure Capes",
    value: 550,
    description:
      "Permanent matching star capes for Klause’s medic and engineer during ground adventures."
  },
  {
    id: "victory-pose",
    name: "Victory Starburst",
    value: 600,
    description:
      "Permanent animated golden-star celebration for ground victories. Respects reduced motion."
  },
  {
    id: "buddy-accessory",
    name: "Buddy Star Badge",
    value: 350,
    description: "Permanent twinkling badge for your equipped workshop buddy in ground stages."
  },
  {
    id: "treasure-key",
    name: "Treasure Room Key",
    value: 450,
    description:
      "Enter an optional star-search treasure room. A key is spent on entry; your progress survives reload."
  },
  {
    id: "arena-key",
    name: "Target Arena Key",
    value: 450,
    description:
      "Enter an optional target challenge for Gold. A key is spent on entry; no campaign progress changes."
  },
  {
    id: "ricochet-rounds",
    name: "Ricochet Rounds",
    value: 550,
    description: "A stage cartridge: ordinary blaster shots bounce off two walls."
  },
  {
    id: "piercing-rounds",
    name: "Piercing Rounds",
    value: 550,
    description: "A stage cartridge: ordinary blaster shots pass through up to three enemies."
  },
  {
    id: "chain-lightning",
    name: "Chain Lightning",
    value: 650,
    description:
      "A stage cartridge: ordinary blaster hits arc for 1 damage to up to two nearby enemies."
  },
  {
    id: "loot-magnet",
    name: "Loot Magnet",
    value: 300,
    description: "Activate between levels to attract nearby gems throughout the next ground stage."
  },
  {
    id: "gold-rush",
    name: "Gold Rush",
    value: 600,
    description:
      "Activate between levels for double gem-haul Gold when you clear the next ground stage."
  },
  {
    id: "quick-reload",
    name: "Quick Reload",
    value: 400,
    description:
      "Activate between levels for 25% shorter blaster or Kai cannon firing intervals in the next ground stage."
  },
  {
    id: "collector-ticket",
    name: "Collector’s Ticket",
    value: 650,
    description:
      "Choose one uncollected character artwork. Your ticket stays saved until you choose."
  },
  {
    id: "supply-ticket",
    name: "Supply Choice Ticket",
    value: 300,
    description:
      "Choose any supply to store in your inventory. Normal campaign restrictions still apply when using it."
  },
  {
    id: "lore-journal",
    name: "Character Journal",
    value: 350,
    description: "Choose an unread character page for your permanent journal collection."
  }
] as const;
export type DiscoveryId = (typeof DISCOVERIES)[number]["id"];
export type DiscoveryAction = { id: DiscoveryId; choice: string; toggle?: boolean };
export const isDiscovery = (id: unknown): id is DiscoveryId => DISCOVERIES.some((b) => b.id === id);
export function discoveryAvailable(w: Wallet, id: DiscoveryId) {
  if (STYLE_IDS.some((s) => s === id))
    return !w.chestStyles?.[id as GroundChestStyle] && !w.discoveries?.[id];
  if ((w.discoveries?.[id] ?? 0) >= 99) return false;
  if (BOOST_IDS.some((b) => b === id) || id === "arena-key" || id === "treasure-key") return true;
  return id === "collector-ticket"
    ? COLLECTIBLE_CARDS.some((c) => !w.cards.includes(c.id))
    : id === "lore-journal"
      ? JOURNAL_PAGES.some((p) => !w.journalPages?.includes(p.id))
      : SHOP_ITEMS.some((i) => isSupply(i.id) && (w.inventory[i.id] ?? 0) < 999);
}
export function redeemDiscovery(w: Wallet, { id, choice, toggle }: DiscoveryAction): Wallet {
  if (w.crateReveal) throw Error("Collect your crate reward first.");
  if (toggle) {
    if (!STYLE_IDS.some((s) => s === id) || !w.chestStyles?.[id as GroundChestStyle])
      throw Error("Collect this style first.");
    return {
      ...w,
      enabledChestStyles: {
        ...w.enabledChestStyles,
        [id]: !w.enabledChestStyles?.[id as GroundChestStyle]
      }
    };
  }
  if (w.chestChallenge) throw Error("Finish your optional challenge first.");
  if (!isDiscovery(id) || (w.discoveries?.[id] ?? 0) < 1)
    throw Error("Collect this ticket in a chest first.");
  const next: Wallet = { ...w };
  if (STYLE_IDS.some((s) => s === id)) {
    next.chestStyles = { ...w.chestStyles, [id]: true };
    next.enabledChestStyles = { ...w.enabledChestStyles, [id]: true };
  } else if (id === "arena-key" || id === "treasure-key") {
    if (w.gold > 1e9 - 250 || (w.gems ?? 0) > 1e9 - 5)
      throw Error("Make room in your wallet before entering.");
    next.chestChallenge = {
      receipt: crypto.randomUUID(),
      kind: id,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      opened: [],
      hits: 0,
      misses: 0
    };
  } else if (BOOST_IDS.some((b) => b === id)) {
    const pending = w.pending,
      stats = pending?.campaign.stats;
    if (!stats || pending?.stage !== "shop" || stats.isVictory || stats.level === 5)
      throw Error("Activate this boost at a workshop before a ground stage.");
    if (
      (id === "quick-reload" || MOD_IDS.some((m) => m === id)) &&
      (stats.selectedCharacterId === "killer_klause" || stats.selectedCharacterId === "turkey_king")
    )
      throw Error("Save this cartridge for a hero using a blaster or Kai’s cannon.");
    if (
      (id === "quick-reload" || MOD_IDS.some((m) => m === id)) &&
      stats.equipment?.active !== "blaster" &&
      !(stats.selectedCharacterId === "killer_kai" && stats.equipment?.active === "hands")
    )
      throw Error("Equip a blaster or Kai’s built-in cannon first.");
    const active = stats.chestBoosts?.level === stats.level ? stats.chestBoosts.active : [];
    if (MOD_IDS.some((m) => m === id) && active.some((a) => MOD_IDS.some((m) => m === a)))
      throw Error("A weapon cartridge is already active for this stage. Save this one for later.");
    if (active.includes(id as ChestBoostId))
      throw Error("This boost is already active for the next stage.");
    next.pending = {
      ...pending,
      campaign: {
        ...pending.campaign,
        stats: {
          ...stats,
          chestBoosts: { level: stats.level, active: [...active, id as ChestBoostId] }
        }
      }
    };
  } else if (id === "collector-ticket") {
    if (!isCardId(choice) || w.cards.includes(choice))
      throw Error("Choose an uncollected artwork.");
    next.cards = [...w.cards, choice];
  } else if (id === "supply-ticket") {
    if (!isSupply(choice) || (w.inventory[choice] ?? 0) >= 999)
      throw Error("Choose an available supply.");
    next.inventory = { ...w.inventory, [choice]: (w.inventory[choice] ?? 0) + 1 };
  } else {
    if (!JOURNAL_PAGES.some((p) => p.id === choice) || w.journalPages?.includes(choice))
      throw Error("Choose an unread journal page.");
    next.journalPages = [...(w.journalPages ?? []), choice];
  }
  next.discoveries = { ...w.discoveries, [id]: w.discoveries![id]! - 1 };
  return next;
}
export function restoreDiscoveries(raw: Record<string, unknown>) {
  const discoveries: Partial<Record<DiscoveryId, number>> = {};
  if (raw.discoveries && typeof raw.discoveries === "object")
    for (const [id, count] of Object.entries(raw.discoveries))
      if (
        isDiscovery(id) &&
        Number.isSafeInteger(count) &&
        Number(count) > 0 &&
        Number(count) <= 99
      )
        discoveries[id] = Number(count);
  const journalPages = Array.isArray(raw.journalPages)
    ? [
        ...new Set(
          raw.journalPages.filter(
            (id): id is string => typeof id === "string" && JOURNAL_PAGES.some((p) => p.id === id)
          )
        )
      ]
    : [];
  const chestStyles: Partial<Record<GroundChestStyle, boolean>> = {},
    enabledChestStyles: Partial<Record<GroundChestStyle, boolean>> = {};
  for (const id of STYLE_IDS) {
    if ((raw.chestStyles as Record<string, unknown> | undefined)?.[id] === true) {
      chestStyles[id] = true;
      if ((raw.enabledChestStyles as Record<string, unknown> | undefined)?.[id] === true)
        enabledChestStyles[id] = true;
    }
  }
  return {
    chestStyles,
    enabledChestStyles,
    discoveries,
    journalPages,
    chestChallenge: restoreChallenge(raw.chestChallenge)
  };
}
