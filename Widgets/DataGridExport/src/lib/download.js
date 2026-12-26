// Browser download of a byte array.

export function downloadBytes(bytes, fileName, mimeType, env = globalThis) {
    const blob = new env.Blob([bytes], { type: mimeType });
    const url = env.URL.createObjectURL(blob);
    const doc = env.document;
    const a = doc.createElement("a");
    a.href = url;
    a.download = fileName;
    a.style.display = "none";
    doc.body.appendChild(a);
    a.click();
    // Clean up later: the browser needs the link for a moment to start the download.
    const timer = setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        env.URL.revokeObjectURL(url);
    }, 10000);
    if (timer && typeof timer.unref === "function") timer.unref();
}
