import { getCaptureSession } from '../shared/capture-db.js';

const galleryEl = document.getElementById('gallery');
const titleEl = document.getElementById('page-title');
const urlEl = document.getElementById('page-url');
const statusEl = document.getElementById('status-banner');

const objectUrls = [];

function showMessage(text) {
  const box = document.createElement('div');
  box.className = 'status';
  box.textContent = text;
  galleryEl.replaceChildren(box);
}

function sanitizeFilename(name) {
  return (name || 'screenshot')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'screenshot';
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const captureId = params.get('id');

  if (!captureId) {
    showMessage('No capture session ID provided.');
    return;
  }

  try {
    const session = await getCaptureSession(captureId);
    if (!session || !session.blobs?.length) {
      showMessage('This screenshot session is no longer available.');
      return;
    }

    titleEl.textContent = session.pageTitle || 'Captured Screenshot';
    urlEl.textContent = session.pageUrl || '';

    const ext = session.format === 'jpeg' ? 'jpg' : 'png';
    const baseName = sanitizeFilename(session.pageTitle);
    const fragment = document.createDocumentFragment();

    session.blobs.forEach((blob, idx) => {
      const objectUrl = URL.createObjectURL(blob);
      objectUrls.push(objectUrl);

      const partNum = String(idx + 1).padStart(2, '0');
      const filename = session.blobs.length > 1
        ? `${baseName}-${partNum}.${ext}`
        : `${baseName}.${ext}`;

      const figure = document.createElement('figure');

      const img = document.createElement('img');
      img.src = objectUrl;
      img.alt = `Captured page screenshot part ${idx + 1}`;

      const caption = document.createElement('figcaption');
      const label = document.createElement('span');
      const kb = Math.round(blob.size / 1024);
      label.textContent = `${filename} (${kb} KB)`;

      const actions = document.createElement('div');
      actions.className = 'actions';

      const downloadLink = document.createElement('a');
      downloadLink.className = 'btn';
      downloadLink.href = objectUrl;
      downloadLink.download = filename;
      downloadLink.textContent = 'Download';
      actions.appendChild(downloadLink);

      if (blob.type === 'image/png' && navigator.clipboard?.write) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn secondary';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
            statusEl.textContent = `Copied ${filename} to clipboard.`;
          } catch (err) {
            console.error('Failed to copy image:', err);
            statusEl.textContent = 'Could not copy image to clipboard.';
          }
        });
        actions.appendChild(copyBtn);
      }

      caption.append(label, actions);
      figure.append(img, caption);
      fragment.appendChild(figure);
    });

    galleryEl.replaceChildren(fragment);
  } catch (err) {
    console.error('Failed to load screenshot session:', err);
    showMessage('Failed to load screenshot session.');
  }
}

window.addEventListener('pagehide', () => {
  for (const url of objectUrls) {
    URL.revokeObjectURL(url);
  }
});

init();
