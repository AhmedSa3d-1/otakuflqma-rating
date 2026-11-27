import { domToJpeg, domToPng } from 'modern-screenshot';

export interface ExportOptions {
  element: HTMLElement;
  format: 'png' | 'jpg';
  width: number;
  height: number;
  fileName: string;
  transparentBg?: boolean;
  backgroundColor?: string;
  jpgQuality?: number; // 50..100
}

export function downloadDataUrl(dataUrl: string, fileNameWithExt: string): void {
  const safeName =
    fileNameWithExt.replace(/[\\/:*?"<>|]/g, '-').trim() ||
    'otakuflqma-asset';
  const link = document.createElement('a');
  link.download = safeName;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const PROXY_ALLOWED_HOSTS = new Set([
  's4.anilist.co',
  's3.anilist.co',
  'cdn.myanimelist.net',
  'img1.ak.crunchyroll.com',
  'media.kitsu.app',
  'media.kitsu.io',
  'i.ytimg.com',
  'm.media-amazon.com',
  'ia.media-imdb.com',
]);

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode image blob'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function fetchProxiedImageDataUrl(rawUrl: string): Promise<string | false> {
  if (
    !rawUrl ||
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('blob:') ||
    rawUrl.startsWith('/')
  ) {
    return false;
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin === window.location.origin) {
      return false;
    }
    if (
      parsed.protocol !== 'https:' ||
      !PROXY_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      return false;
    }

    const res = await fetch(
      `/api/media/proxy?url=${encodeURIComponent(parsed.toString())}`
    );
    if (!res.ok) {
      return false;
    }
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  } catch {
    return false;
  }
}

export async function exportArtboardToImage(
  options: ExportOptions
): Promise<string> {
  const {
    element,
    format,
    width,
    height,
    fileName,
    transparentBg = false,
    backgroundColor = '#101318',
    jpgQuality = 95,
  } = options;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const clampedQuality = Math.max(0.5, Math.min(1, jpgQuality / 100));

  const commonConfig = {
    width,
    height,
    scale: 1,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
    backgroundColor:
      format === 'png' && transparentBg ? 'transparent' : backgroundColor,
    quality: format === 'jpg' ? clampedQuality : 1,
    fetchFn: fetchProxiedImageDataUrl,
    filter: (node: Node) => {
      if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
        return false;
      }
      return true;
    },
  };

  const dataUrl =
    format === 'png'
      ? await domToPng(element, commonConfig)
      : await domToJpeg(element, commonConfig);

  const safeName =
    fileName.replace(/[\\/:*?"<>|]/g, '-').trim() || 'otakuflqma-rating';

  downloadDataUrl(dataUrl, `${safeName}.${format}`);

  return dataUrl;
}
