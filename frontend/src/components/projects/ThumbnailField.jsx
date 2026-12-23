"use client";

import { useRef, useState } from "react";
import TiltIcon from "@/components/ui/TiltIcon";
import { Spinner } from "@/components/ui/Loader";
import { API_URL } from "@/lib/config";

export function compressImageFileToDataUrl(file, maxWidth = 1200, quality = 0.84) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      return reject(new Error("Please select a valid image file (PNG, JPG, WebP, or GIF)."));
    }
    if (file.size > 8 * 1024 * 1024) {
      return reject(new Error("Image is too large. Please pick an image under 8 MB."));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unable to process this image."));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ThumbnailField({ value = "", onChange, label = "Project Thumbnail Image" }) {
  const fileRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadNote, setUploadNote] = useState("");

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setUploadNote("");
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("folder", "projects");

      const uploadRes = await fetch(`${API_URL}/upload/image`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const uploadPayload = await uploadRes.json().catch(() => null);

      if (uploadRes.ok && uploadPayload?.data?.url) {
        onChange(uploadPayload.data.url);
        setUploadNote("Uploaded to Cloudinary");
        return;
      }

      // If Cloudinary API key isn't set yet or upload fails, keep compressed image preview seamlessly
      const dataUrl = await compressImageFileToDataUrl(file);
      onChange(dataUrl);
      if (uploadRes.status === 503) {
        setUploadNote(uploadPayload?.message || "Cloudinary is not configured on backend/.env — saved locally.");
      } else if (uploadRes.status === 401) {
        setUploadNote("Preview ready (sign in to upload directly to Cloudinary)");
      } else {
        setUploadError(uploadPayload?.message || "Cloudinary upload failed — using local preview.");
        setUploadNote("Preview ready");
      }
    } catch (err) {
      try {
        const dataUrl = await compressImageFileToDataUrl(file);
        onChange(dataUrl);
        setUploadNote("Preview ready");
      } catch (innerErr) {
        setUploadError(innerErr.message || err.message || "Failed to process image.");
      }
    } finally {
      setProcessing(false);
      event.target.value = "";
    }
  }

  const isCloudinaryUrl = typeof value === "string" && value.includes("res.cloudinary.com");

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-800">{label}</p>
          <p className="text-xs text-slate-500">
            Upload a thumbnail image to <strong>Cloudinary</strong> (JPG/PNG/WebP, max 8 MB) or paste an image URL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={processing}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 text-xs font-semibold text-indigo-700 shadow-xs transition hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-60"
        >
          {processing ? (
            <>
              <Spinner size="xs" tone="indigo" /> Uploading...
            </>
          ) : (
            <>
              <TiltIcon iconName="Plus" size={14} /> Upload Image
            </>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_180px] sm:items-start">
        <div className="space-y-2">
          <input
            type="text"
            value={value.startsWith("data:image/") ? "" : value}
            onChange={(e) => {
              setUploadNote("");
              onChange(e.target.value);
            }}
            placeholder={
              value.startsWith("data:image/")
                ? "Local image selected (or paste URL to replace)"
                : "https://res.cloudinary.com/... or any image URL"
            }
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-normal outline-none focus:border-indigo-400"
          />
          {value && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-medium text-emerald-700">
                {uploadNote
                  ? `✓ ${uploadNote}`
                  : isCloudinaryUrl
                    ? "✓ Hosted on Cloudinary"
                    : value.startsWith("data:image/")
                      ? "✓ Thumbnail image ready"
                      : "✓ Thumbnail URL set"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setUploadNote("");
                  onChange("");
                }}
                className="font-semibold text-red-600 hover:underline"
              >
                Remove image
              </button>
            </div>
          )}
          {uploadError && <p className="text-xs font-medium text-red-600">{uploadError}</p>}
        </div>

        <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white">
          {value ? (
            <img src={value} alt="Thumbnail preview" className="h-full w-full object-cover" />
          ) : (
            <div className="text-center text-[11px] text-slate-400">
              <TiltIcon iconName="Sparkles" size={18} className="mx-auto mb-1 text-slate-300" />
              Thumbnail Preview
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
