import { useEffect, useState } from "react";

export default function ReportPhoto({ file, existingUrl, disabled, onChange }: {
  file: File | null; existingUrl: string | null; disabled: boolean; onChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="report-photo">
    <label>Item photo (optional)
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={(event) => {
        const selected = event.target.files?.[0];
        event.target.value = "";
        if (!selected) return;
        if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 3 * 1024 * 1024 || selected.size === 0) {
          setError("Choose a JPEG, PNG or WebP image up to 3 MB."); return;
        }
        setError(""); onChange(selected);
      }} />
      <small>JPEG, PNG or WebP, up to 3 MB. Photos are publicly accessible by URL; avoid personal information.</small>
    </label>
    {error && <p role="alert">{error}</p>}
    {(preview || existingUrl) && <img src={preview || existingUrl!} alt="Report photo preview" style={{ maxWidth: "100%", maxHeight: 180, objectFit: "contain" }} />}
    {file && <button type="button" className="secondary-button" disabled={disabled} onClick={() => { onChange(null); setError(""); }}>Cancel selected photo</button>}
  </div>;
}
