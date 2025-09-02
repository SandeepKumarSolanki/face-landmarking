const { contextBridge, ipcRenderer, clipboard } = require("electron");

window.addEventListener("DOMContentLoaded", () => {
  console.log("✅ Preload loaded");
});

contextBridge.exposeInMainWorld("electronAPI", {
  ping: () => ipcRenderer.invoke("ping"),
  clipboardWriteText: (text) => clipboard.writeText(text),
  clipboardReadText: () => clipboard.readText(),
});
