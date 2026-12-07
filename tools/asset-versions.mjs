// Dodaje ?v=<otisak sadržaja> na poveznice za CSS/JS u svim .html stranicama.
// vercel.json te datoteke sprema u preglednik na dulje vrijeme, pa nova verzija
// mora imati novu adresu, inače posjetitelji vide staru.
//
// Pokreni nakon svake izmjene style.css, proizvodi.css, script.js ili proizvodi.js:
//   npm run versions
// (npm run pages ga pokreće sam na kraju.)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = ["style.css", "proizvodi.css", "script.js", "proizvodi.js"];

export function assetVersions() {
    return Object.fromEntries(
        ASSETS.map((file) => {
            // CRLF → LF da otisak ne ovisi o tome kako je Git izvukao datoteku
            const text = readFileSync(join(ROOT, file), "utf8").replace(/\r\n/g, "\n");
            return [file, createHash("sha256").update(text).digest("hex").slice(0, 10)];
        }),
    );
}

export function stampVersions(html, versions = assetVersions()) {
    for (const [file, version] of Object.entries(versions)) {
        const pattern = new RegExp(`(["'])/${file.replace(".", "\\.")}(?:\\?v=[\\w-]*)?\\1`, "g");
        html = html.replace(pattern, `$1/${file}?v=${version}$1`);
    }
    return html;
}

export function stampAllPages() {
    const versions = assetVersions();
    const changed = [];
    for (const name of readdirSync(ROOT).filter((f) => f.endsWith(".html"))) {
        const path = join(ROOT, name);
        const before = readFileSync(path, "utf8");
        const after = stampVersions(before, versions);
        if (after !== before) {
            writeFileSync(path, after);
            changed.push(name);
        }
    }
    return { versions, changed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { versions, changed } = stampAllPages();
    for (const [file, version] of Object.entries(versions)) console.log(`${file}?v=${version}`);
    console.log(changed.length ? `Ažurirano: ${changed.join(", ")}` : "Sve stranice već imaju točne verzije.");
}
