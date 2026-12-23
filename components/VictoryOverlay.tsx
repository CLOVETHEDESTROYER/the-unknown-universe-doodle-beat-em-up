import React, { useEffect, useRef, useState } from "react";
import { FINAL_LEVEL } from "../campaign";
import { CHARACTER_CONFIGS } from "../characters";
import type { ArcadeRank } from "../gameplay/stageRanks";
import type { CharacterId, DifficultyMode, GameStats } from "../types";
import "./VictoryOverlay.css";

interface VictoryOverlayProps {
  stats: GameStats;
  useLegacyBrawler: boolean;
  selectedCharacterId?: CharacterId;
  difficulty?: DifficultyMode;
  gold?: number;
  bestRanks?: Partial<Record<number, ArcadeRank>>;
  onOpenWorkshop?: () => void;
  onOpenFighter?: () => void;
  onPlayAgain: () => void;
}

const DECORATIVE_STARS = [
  { left: "6%", top: "10%" },
  { left: "16%", top: "78%" },
  { left: "26%", top: "18%" },
  { left: "78%", top: "12%" },
  { left: "91%", top: "30%" },
  { left: "86%", top: "82%" },
  { left: "11%", top: "48%" },
  { left: "93%", top: "62%" }
];

function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1050);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  stats,
  useLegacyBrawler,
  selectedCharacterId,
  difficulty = "NORMAL",
  gold,
  bestRanks,
  onOpenWorkshop,
  onOpenFighter,
  onPlayAgain
}) => {
  const dialogRef = useRef<HTMLElement>(null);
  const heroId: CharacterId = selectedCharacterId ?? stats.selectedCharacterId ?? "xgod";
  const hero = CHARACTER_CONFIGS[heroId] ?? CHARACTER_CONFIGS.xgod;
  const totalChapters = useLegacyBrawler ? 4 : FINAL_LEVEL;
  const shownScore = useCountUp(stats.score);
  const shownMonsters = useCountUp(stats.monstersDefeated);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const relics = [
    {
      earned: stats.hasFlameSword,
      label: stats.hasFlameSword ? "Flame Sword Awakened" : "Flame Sword Lost In Battle"
    },
    {
      earned: stats.shieldUnlocked,
      label: stats.shieldUnlocked ? "Ink Shield Unlocked" : "Ink Shield Never Claimed"
    },
    {
      earned: stats.dinioUnlocked,
      label: stats.dinioUnlocked ? "Dinio Joined The Squad" : "Dinio Never Hatched"
    },
    {
      earned: stats.doghostUnlocked,
      label: stats.doghostUnlocked ? "Doghost Floated In" : "Doghost Never Appeared"
    },
    {
      earned: stats.teleportationCUnlocked,
      label: stats.teleportationCUnlocked
        ? "Teleportation C Emerged From The Void"
        : "Teleportation C Stayed Hidden"
    }
  ];
  const earnedCount = relics.filter((r) => r.earned).length;

  return (
    <section
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
      className="victory-backdrop pointer-events-auto"
    >
      <div className="victory-stars" aria-hidden="true">
        {DECORATIVE_STARS.map((pos, i) => (
          <span key={i} className="victory-star" style={{ left: pos.left, top: pos.top }}>
            {i % 2 === 0 ? "✦" : "★"}
          </span>
        ))}
      </div>

      <article className="victory-notebook">
        <div className="victory-holes" aria-hidden="true">
          <span className="victory-hole" />
          <span className="victory-hole" />
          <span className="victory-hole" />
        </div>

        <header className="victory-header">
          <div className="victory-top-row">
            <span className="victory-chapter-stamp">
              FINAL CHAPTER · {totalChapters}/{totalChapters} CLEARED
            </span>
            <span className="victory-end-seal" aria-label="The End — Campaign Champion">
              <em>★ FIN ★</em>
              <strong>THE END</strong>
            </span>
          </div>

          <h2 id="victory-heading" className="victory-title">
            Universe Saved
          </h2>
          <p className="victory-epilogue">
            You cleared all {totalChapters} chapters and survived the most dangerous planet in
            the Unknown Universe. Earthior is safe—and a brand-new map awaits.
          </p>
        </header>

        <div className="victory-spread">
          <div className="victory-polaroid-wrap">
            <span className="victory-tape victory-tape-left" aria-hidden="true" />
            <span className="victory-tape victory-tape-right" aria-hidden="true" />
            <figure className="victory-polaroid" style={{ margin: 0 }}>
              <img
                src="/cutscenes/level6-v1/l6-06-what-remains.webp"
                alt="X-God and friends sketching a new map at sunset after saving the universe"
                className="victory-polaroid-art"
              />
              <figcaption className="victory-polaroid-caption">
                &ldquo;No more meteors—time to sketch the next adventure.&rdquo;
              </figcaption>
            </figure>

            <div className="victory-hero-badge">
              <img src={hero.cardImage} alt={hero.name} className="victory-hero-thumb" />
              <div className="victory-hero-meta">
                <strong>{hero.name}</strong>
                <span>{hero.subtitle}</span>
              </div>
              <span className="victory-diff-pill">{difficulty}</span>
            </div>
          </div>

          <div className="victory-stats-col">
            <div className="victory-sticky-grid">
              <div className="victory-sticky victory-sticky-score">
                <span className="victory-sticky-label">FINAL SCORE</span>
                <strong>{shownScore.toLocaleString()}</strong>
                <small>
                  {typeof gold === "number" ? `${gold.toLocaleString()} Gold Banked` : `${stats.score} Points`}
                </small>
              </div>
              <div className="victory-sticky victory-sticky-combat">
                <span className="victory-sticky-label">MONSTERS BANISHED</span>
                <strong>{shownMonsters.toLocaleString()}</strong>
                <small>{stats.souls.toLocaleString()} Souls Collected</small>
              </div>
            </div>

            <div className="victory-log">
              <h3 className="victory-log-heading">
                Sketchbook Relics &amp; Squad
                <span>
                  {earnedCount}/{relics.length} found
                </span>
              </h3>
              <ul className="victory-checklist">
                {relics.map((item) => (
                  <li
                    key={item.label}
                    className={item.earned ? "victory-item-earned" : "victory-item-missed"}
                  >
                    <span className="victory-check" aria-hidden="true">
                      {item.earned ? "✓" : "○"}
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            {!useLegacyBrawler && bestRanks && Object.keys(bestRanks).length > 0 && (
              <div className="mt-2 rounded-xl border-2 border-slate-800/30 bg-amber-50/90 px-3 py-2 text-slate-900">
                <p className="mb-1 text-xs font-black tracking-wider text-slate-700 uppercase">
                  Campaign Chapter Ranks · Replay Map Unlocked!
                </p>
                <div className="grid grid-cols-6 gap-1 text-center text-xs font-bold">
                  {[1, 2, 3, 4, 5, 6].map((lv) => (
                    <div key={lv} className="rounded-lg border border-slate-300 bg-white px-1 py-0.5">
                      <span className="block text-[10px] text-slate-500">L{lv}</span>
                      <span className="text-sm font-black text-violet-800">{bestRanks[lv] ?? "—"}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="victory-footer">
          <p className="victory-signoff">
            ✦ Thanks for playing The Unknown Universe! ✦
          </p>
          <div className="victory-actions flex flex-wrap justify-center gap-2">
            {onOpenWorkshop && (
              <button
                type="button"
                onClick={onOpenWorkshop}
                className="rounded-full border-2 border-slate-900 bg-amber-300 px-5 py-2 text-lg font-bold text-slate-950 shadow hover:bg-amber-200"
              >
                Kai&apos;s Workshop →
              </button>
            )}
            {onOpenFighter && (
              <button
                type="button"
                onClick={onOpenFighter}
                className="rounded-full border-2 border-slate-900 bg-orange-500 px-5 py-2 text-lg font-bold text-white shadow hover:bg-orange-400"
              >
                Rematch in VS Fighter →
              </button>
            )}
            <button type="button" onClick={onPlayAgain} className="victory-btn-primary">
              Play Again
            </button>
          </div>
        </footer>
      </article>
    </section>
  );
};

export default VictoryOverlay;
