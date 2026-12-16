const base = require("@mendix/pluggable-widgets-tools/configs/eslint.ts.base.json");

module.exports = {
    ...base,
    // The export library is plain tested JavaScript (see libtests), outside the TypeScript project.
    ignorePatterns: ["src/lib/**/*.js", "libtests/**"]
};
