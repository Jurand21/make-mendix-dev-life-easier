// One package, two widgets. pluggable-widgets-tools builds only the widget named in package.json ("widgetName").
// The tools call this file with the configs of that widget (`configDefaultConfig`). We add the same configs for the
// second widget, RelatedListLoader, to the same output folder and the same .mpk.
import { existsSync } from "node:fs";

const SECOND = "RelatedListLoader";
const FIRST = "RelatedList";

function renameFile(file) {
    // .../RelatedList.mjs -> .../RelatedListLoader.mjs, .../RelatedList.editorPreview.js -> ...Loader.editorPreview.js
    return file.replace(new RegExp(`([\\\\/])${FIRST}(\\.)`), `$1${SECOND}$2`);
}

function renameInput(input) {
    return input.replace(
        new RegExp(`([\\\\/])${FIRST}(\\.[jt]sx?|\\.editorConfig\\.[jt]s|\\.editorPreview\\.[jt]sx?)$`),
        `$1${SECOND}$2`
    );
}

/** Plugins of the second widget: no second clean-up, no second typings run, no second copy of the xml files. */
function secondPlugins(plugins) {
    let skippedCopyCommand = false;
    return plugins.filter(plugin => {
        if (!plugin) {
            return false;
        }
        if (plugin.name === "widget-typing" || plugin.name === "clear" || plugin.name === "force-close") {
            return false;
        }
        if (plugin.name === "command" && !skippedCopyCommand) {
            skippedCopyCommand = true;
            return false; // the first command plugin copies src/**/*.xml
        }
        return true;
    });
}

export default args => {
    const defaults = args.configDefaultConfig.filter(Boolean);
    const extras = [];
    for (const config of defaults) {
        const entry = typeof config.input === "string" ? config.input : "";
        const loaderEntry = renameInput(entry);
        if (loaderEntry === entry || !existsSync(loaderEntry)) {
            continue;
        }
        const isConfig = /editorConfig/.test(entry);
        const copy = {
            ...config,
            input: loaderEntry,
            output: { ...config.output, file: renameFile(config.output.file) },
            plugins: secondPlugins(config.plugins)
        };
        // The editorConfig build of the first widget stops the process when it ends. Keep it last.
        extras.push({ copy, isConfig });
    }
    const configs = defaults.filter(c => !/editorConfig/.test(String(c.input)));
    const editorConfigs = defaults.filter(c => /editorConfig/.test(String(c.input)));
    return [
        ...configs,
        ...extras.filter(e => !e.isConfig).map(e => e.copy),
        ...extras.filter(e => e.isConfig).map(e => e.copy),
        ...editorConfigs
    ];
};
