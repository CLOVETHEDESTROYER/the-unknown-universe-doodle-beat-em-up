import React from "react";
import type { ChestChallenge as Run, ChallengeAction } from "../gameplay/chestChallenges";
import { arenaTarget, treasureStars, challengeComplete } from "../gameplay/chestChallenges";
export default function ChestChallenge({
  run,
  onAction
}: {
  run: Run;
  onAction: (a: ChallengeAction) => boolean;
}) {
  const done = challengeComplete(run),
    treasure = run.kind === "treasure-key",
    stars = treasureStars(run);
  return (
    <section className="chest-challenge" aria-label="Optional chest challenge">
      <h2>{treasure ? "Starlight Treasure Room" : "Target Arena"}</h2>
      <p>
        {treasure
          ? "Find three stars in six picks. Each star earns 75 Gold; find all three for five extra gems."
          : "Hit twelve glowing targets before three misses to earn 250 Gold. A missed run still earns 25 Gold."}{" "}
        Your progress is saved after every choice.
      </p>
      <p aria-live="polite">
        {treasure
          ? `${run.opened.filter((i) => stars.includes(i)).length}/3 stars · ${run.opened.length}/6 picks`
          : `${run.hits}/12 hits · ${run.misses}/3 misses`}
      </p>
      <div className="chest-challenge-tiles">
        {Array.from({ length: 9 }, (_, index) => {
          const opened = run.opened.includes(index),
            target = !treasure && arenaTarget(run) % 9 === index;
          return (
            <button
              type="button"
              key={index}
              disabled={done || opened}
              aria-label={
                treasure
                  ? `Treasure tile ${index + 1}${opened ? (stars.includes(index) ? ": star" : ": empty") : ""}`
                  : target
                    ? "Glowing target"
                    : `Empty arena tile ${index + 1}`
              }
              onClick={() => onAction({ receipt: run.receipt, kind: "tile", index })}
            >
              {treasure ? (opened ? (stars.includes(index) ? "★" : "·") : "?") : target ? "✦" : "·"}
            </button>
          );
        })}
      </div>
      {done && (
        <button
          className="workshop-primary"
          type="button"
          onClick={() => onAction({ receipt: run.receipt, kind: "claim" })}
        >
          Collect challenge reward
        </button>
      )}
    </section>
  );
}
