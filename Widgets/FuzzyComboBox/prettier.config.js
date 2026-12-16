const base = require("@mendix/pluggable-widgets-tools/configs/prettier.base.json");

module.exports = {
    ...base,
    plugins: [require.resolve("@prettier/plugin-xml")],
    overrides: [
        {
            // Studio Pro shows every line break inside <description> and <caption>, so the widget XML must never
            // wrap text. A very large print width keeps every element on one line.
            files: "*.xml",
            options: { printWidth: 10000 }
        }
    ]
};
