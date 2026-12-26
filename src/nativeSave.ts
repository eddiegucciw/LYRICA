import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Android WebView ignores <a download> for blob URLs, so save to the app cache
// and open the share sheet instead.
const CHUNK = 768 * 1024;

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function shareBlob(url: string, path: string) {
  const blob = await (await fetch(url)).blob();
  const directory = Directory.Cache;

  await Filesystem.writeFile({ path, directory, data: '' });
  for (let i = 0; i < blob.size; i += CHUNK) {
    const data = await toBase64(blob.slice(i, i + CHUNK));
    await Filesystem.appendFile({ path, directory, data });
  }

  const { uri } = await Filesystem.getUri({ path, directory });
  await Share.share({ title: path, files: [uri] });
}

export function installNativeSave() {
  if (!Capacitor.isNativePlatform()) return;

  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    if (!this.download || !this.href.startsWith('blob:')) return click.call(this);

    shareBlob(this.href, this.download).catch(e => {
      // Closing the share sheet rejects too; that is not a failure.
      if (!/cancel/i.test(String(e?.message))) alert('Could not save the video: ' + e?.message);
    });
  };
}
