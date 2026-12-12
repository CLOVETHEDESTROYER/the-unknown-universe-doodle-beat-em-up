import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { COLLECTIBLE_CARDS } from './gameplay/collectibleCards';

/**
 * Assets loaded directly without mobileImagePath/loadGameImage (index.html or legacy GameEngine.tsx)
 * that must stay in dist/ even when a /performance-v1/ WebP copy also exists.
 */
const DIRECT_ASSET_KEEP = new Set([
  'cards/xgod-card.png',
  'doodles/dinio_orb.png',
  'doodles/dinio_shot.png',
  'doodles/shadow_oval.png',
  'doodles/teleportation_c_orb.png',
  'gold_pickup.png',
  'heart_sprite.png',
  'ink_shield_power.png',
  'xgod_sword_reward_fit.png'
]);

const SUPERSEDED_DIST_DIRS = [
  'mobile-v1',
  'characters/turkey-king-v1',
  'characters/turkey-king-v2'
];

function removePathStats(target: string): { files: number; bytes: number } {
  if (!fs.existsSync(target)) return { files: 0, bytes: 0 };
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) {
    fs.rmSync(target, { force: true });
    return { files: 1, bytes: stat.size };
  }
  let files = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const sub = removePathStats(path.join(target, entry.name));
    files += sub.files;
    bytes += sub.bytes;
  }
  fs.rmSync(target, { recursive: true, force: true });
  return { files, bytes };
}

function pruneRedundantDistAssets(): Plugin {
  let outDir = 'dist';
  return {
    name: 'prune-redundant-dist-assets',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle(error) {
      if (error) return;
      let removedFiles = 0;
      let removedBytes = 0;
      const track = (target: string) => {
        const res = removePathStats(target);
        removedFiles += res.files;
        removedBytes += res.bytes;
      };

      // 1. Remove build-input/superseded directories (100% replaced by performance-v1 or newer versions).
      for (const relDir of SUPERSEDED_DIST_DIRS) {
        track(path.join(outDir, relDir));
      }

      // 2. Remove raw cutscene PNGs when their WebP delivery copy exists (story/campaignStory.ts loads .webp).
      const cutscenesDir = path.join(outDir, 'cutscenes');
      if (fs.existsSync(cutscenesDir)) {
        const walk = (dir: string) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith('.png') && fs.existsSync(full.replace(/\.png$/, '.webp'))) {
              track(full);
            }
          }
        };
        walk(cutscenesDir);
      }

      // 3. Remove raw PNGs superseded by /performance-v1/*.webp unless directly loaded outside mobileImagePath.
      const manifestPath = path.resolve(__dirname, 'gameplay/performanceAssetManifest.json');
      if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
          images?: Record<string, string>;
        };
        for (const [rel, mapped] of Object.entries(manifest.images ?? {})) {
          if (rel.startsWith('mobile-v1/') || DIRECT_ASSET_KEEP.has(rel) || /\/reward\.png$/.test(rel)) {
            continue;
          }
          const deliveryFile = path.join(outDir, mapped.replace(/^\//, ''));
          if (fs.existsSync(deliveryFile)) {
            track(path.join(outDir, rel));
          }
        }
      }

      // 4. Remove internal review-only HTML pages from production output.
      track(path.join(outDir, 'seasonal/christmas-v1/review.html'));

      // The expanded prologue deliberately reuses four original panels. Check
      // every published chapter after pruning so shared artwork cannot vanish.
      const storyImages: string[] = [];
      for (const chapter of ['prologue-v2', 'level1-v1', 'level2-v1', 'level3-v1', 'level4-v1', 'level5-v1', 'level6-v1']) {
        const scenes = JSON.parse(fs.readFileSync(
          path.resolve(__dirname, 'public/cutscenes', chapter, 'scenes.json'), 'utf8'
        )) as { image: string }[];
        storyImages.push(...scenes.map(scene => scene.image.replace(/\.png$/, '.webp')));
      }
      const christmas = JSON.parse(fs.readFileSync(
        path.resolve(__dirname, 'public/seasonal/christmas-v1/story/manifest.json'), 'utf8'
      )) as { panels: { image: string }[] };
      storyImages.push(...christmas.panels.map(panel => '/seasonal/christmas-v1/' + panel.image));
      const missing = storyImages.filter(image => !fs.existsSync(path.join(outDir, image.replace(/^\//, ''))));
      if (missing.length) throw new Error('Missing published story artwork: ' + missing.join(', '));

      const missingCards = COLLECTIBLE_CARDS.flatMap(card => [card.id + '.webp', card.id + '-poster.webp'])
        .filter(file => !fs.existsSync(path.join(outDir, 'workshop/crates-v2/cards', file)));
      if (missingCards.length) throw new Error('Missing collectible artwork: ' + missingCards.join(', '));

      const requiredHolidayAssets = [
        'workshop/crates-v2/christmas.webp',
        'workshop/crates-v2/christmas-poster.webp',
        'buddies/v2/frosty-flurry.webp',
        'buddies/v2/frosty-flurry-poster.webp',
        'workshop/kai-v1/peppermint-ink-poster.webp',
        'workshop/kai-v1/sleighbell-trail-poster.webp',
        'workshop/kai-v1/aurora-burst-poster.webp',
        'workshop/kai-v1/santa-cap-poster.webp',
        'workshop/kai-v1/frost-visors-poster.webp',
        'workshop/kai-v1/jingle-boots-poster.webp',
        'workshop/kai-v1/blizzard-burst-poster.webp',
        'workshop/kai-v1/north-star-beam-poster.webp',
        'workshop/kai-v1/snowball-rounds-poster.webp',
        'workshop/kai-v1/ornament-grenades-poster.webp',
        'workshop/kai-v1/icicle-shatter-poster.webp',
        'workshop/kai-v1/snowglobe-barrier-poster.webp',
        'workshop/bonuses-v1/festive-cape.webp',
        'workshop/bonuses-v1/reindeer-crown.webp',
        'workshop/bonuses-v1/snowfall-celebration.webp',
        'workshop/bonuses-v1/holiday-chronicle.webp',
        'workshop/bonuses-v1/yuletide-stocking.webp',
        'workshop/bonuses-v1/north-pole-care-pack.webp',
      ];
      const missingHoliday = requiredHolidayAssets.filter(rel => !fs.existsSync(path.join(outDir, rel)));
      if (missingHoliday.length) throw new Error('Missing Christmas Crate assets: ' + missingHoliday.join(', '));

      const motion = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'gameplay/heroMotion.generated.json'), 'utf8')) as {assets:Record<string,{url:string}>};
      for (const asset of Object.values(motion.assets)) {
        const atlasPath = path.join(outDir, asset.url.replace(/^\//, ''));
        if (!fs.existsSync(atlasPath)) throw new Error('Missing published motion atlas: ' + asset.url);
        const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8')) as {textures:{image:string}[]};
        for (const page of atlas.textures) {
          if (!fs.existsSync(path.join(path.dirname(atlasPath), page.image))) throw new Error('Missing published motion page: ' + page.image);
        }
      }

      if (removedFiles > 0) {
        console.log(
          `[prune-redundant-dist-assets] Pruned ${removedFiles} redundant files (${(removedBytes / 1048576).toFixed(1)} MB) from ${path.basename(outDir)}/`
        );
      }
    }
  };
}

export default defineConfig(() => {
  return {
    server: {
      port: 3000,
      host: "0.0.0.0"
    },
    plugins: [react(), pruneRedundantDistAssets()],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) {
              return undefined;
            }

            if (id.includes("react")) {
              return "react-vendor";
            }

            if (id.includes("phaser")) {
              return "phaser-vendor";
            }

            if (id.includes("three")) {
              return "three-vendor";
            }

            return "vendor";
          }
        }
      }
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
        phaser: path.resolve(__dirname, "node_modules/phaser/dist/phaser-arcade-physics.js")
      }
    }
  };
});
