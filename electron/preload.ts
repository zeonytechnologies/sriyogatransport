import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getLastBackup: () => ipcRenderer.invoke('backup:get-last'),
  saveBackup: (payload: {
    tables: Record<string, Record<string, unknown>[]>;
    expectedCounts: Record<string, number>;
  }) => ipcRenderer.invoke('backup:save', payload),
  pickAndReadBackup: () => ipcRenderer.invoke('backup:pick-and-read'),
  printA5: () => ipcRenderer.invoke('print:a5'),
  saveBytes: (payload: {
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
    bytes: number[];
  }) => ipcRenderer.invoke('file:save-bytes', payload),
});
