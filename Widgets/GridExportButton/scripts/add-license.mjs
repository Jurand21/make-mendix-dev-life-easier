// Puts LICENSE into the released .mpk. pluggable-widgets-tools does this too, but its file search
// finds nothing on Windows, because it uses a path with backslashes as a glob pattern.
import { copyFileSync, readFileSync } from "node:fs";
import { zip } from "zip-a-folder";

const { version, widgetName, packagePath } = JSON.parse(readFileSync("package.json", "utf8"));
copyFileSync("LICENSE", "dist/tmp/widgets/LICENSE");
await zip("dist/tmp/widgets", `dist/${version}/${packagePath}.${widgetName}.mpk`);
