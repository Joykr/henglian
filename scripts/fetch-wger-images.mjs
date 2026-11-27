import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const map = {
  "bw-pushup-knee": 1551,
  "bw-pushup-wide": 1551,
  "bw-pushup-diamond": 1551,
  "bw-pike": 1551,
  "bw-reverse-lunge": 999,
  "bw-glute-bridge": 265,
  "bw-single-bridge": 265,
  "bw-calf": 622,
  "bw-plank": 458,
  "bw-side-plank": 458,
  "db-floor-press": 1084,
  "db-shoulder-press": 1968,
  "db-overhead-ext": 1519,
  "db-hammer": 1567,
  "db-pullover": 161,
  "db-goblet": 203,
  "db-single-rdl": 1652,
};

const meta = {};

for (const [exerciseId, wgerId] of Object.entries(map)) {
  const response = await fetch(`https://wger.de/api/v2/exerciseinfo/${wgerId}/`);
  if (!response.ok) throw new Error(`wger ${wgerId}: HTTP ${response.status}`);
  const data = await response.json();
  const image = data.images?.find((item) => item.is_main) ?? data.images?.[0];
  if (!image) throw new Error(`wger ${wgerId}: 没有图片`);

  const english = data.translations?.find((item) => item.language === 2)?.name ?? "Unknown";
  const imageResponse = await fetch(image.image);
  if (!imageResponse.ok) throw new Error(`image ${wgerId}: HTTP ${imageResponse.status}`);
  const tmp = path.join("/tmp", `wger-${exerciseId}.img`);
  writeFileSync(tmp, Buffer.from(await imageResponse.arrayBuffer()));
  const out = path.join(root, "public", "exercises", exerciseId, "still.png");
  execFileSync("sips", ["-s", "format", "png", tmp, "--out", out], { stdio: "ignore" });

  meta[exerciseId] = {
    wgerId,
    english,
    author: image.license_author || "wger.de",
    source: `https://wger.de/api/v2/exerciseinfo/${wgerId}/`,
    imageUrl: image.image,
  };
  console.log(`${exerciseId}\t${wgerId}\t${english}\t${meta[exerciseId].author}`);
}

writeFileSync(path.join(root, "scripts", "wger-image-meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
