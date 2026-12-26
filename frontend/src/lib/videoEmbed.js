// Converts YouTube, Vimeo, Google Drive, or direct video URLs into a safe playable source.

export function parseVideoSource(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return { type: "none", src: "" };

  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  if (ytMatch) {
    return {
      type: "iframe",
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d{5,})/);
  if (vimeoMatch) {
    return {
      type: "iframe",
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}?title=0&byline=0&portrait=0`,
    };
  }

  // Google Drive preview
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) {
    return {
      type: "iframe",
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
    };
  }

  // Direct HTML5 video (.mp4, .webm, .ogg, Cloudinary video URL)
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url) || /res\.cloudinary\.com\/.+\/video\//i.test(url)) {
    return { type: "video", src: url };
  }

  // Fallback safe HTTPS iframe
  if (/^https:\/\//i.test(url)) {
    return { type: "iframe", src: url };
  }

  return { type: "none", src: "" };
}

export function formatDurationMinutes(minutes) {
  const total = Math.max(0, Math.round(Number(minutes || 0)));
  if (total < 60) return `${total}m`;
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}
